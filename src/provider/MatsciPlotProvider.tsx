import { createContext, useContext, useMemo } from 'react';
import { clsx } from 'clsx';
import { EN_MESSAGES } from '../i18n/locales/en';
import { mergeMessages, resolveMessages } from '../i18n/registry';
import { DEFAULT_THEME } from '../theme/presets';
import { resolveTheme, themeToCssVariables } from '../theme/resolveTheme';
import type {
  MatsciPlotContextValue,
  MatsciPlotLocalOverrides,
  MatsciPlotProviderProps,
} from './types';

const DEFAULT_CONTEXT: MatsciPlotContextValue = {
  locale: 'en',
  theme: DEFAULT_THEME,
  messages: EN_MESSAGES,
  plotly: null,
};

const MatsciPlotContext = createContext<MatsciPlotContextValue>(DEFAULT_CONTEXT);

export function MatsciPlotProvider({
  locale,
  theme,
  messages,
  plotly,
  className,
  children,
}: MatsciPlotProviderProps) {
  const parent = useContext(MatsciPlotContext);
  const resolvedLocale = locale ?? parent.locale;
  const resolvedTheme = useMemo(() => resolveTheme(theme, parent.theme), [theme, parent.theme]);
  const resolvedMessages = useMemo(() => {
    const base = locale !== undefined ? resolveMessages(locale) : parent.messages;
    return messages ? mergeMessages(base, messages) : base;
  }, [locale, messages, parent.messages]);
  const resolvedPlotly = plotly !== undefined ? plotly : parent.plotly;

  const contextValue = useMemo<MatsciPlotContextValue>(
    () => ({
      locale: resolvedLocale,
      theme: resolvedTheme,
      messages: resolvedMessages,
      plotly: resolvedPlotly,
    }),
    [resolvedLocale, resolvedTheme, resolvedMessages, resolvedPlotly],
  );

  const customCssVars = useMemo(
    () => (theme ? themeToCssVariables(resolvedTheme) : undefined),
    [theme, resolvedTheme],
  );

  return (
    <MatsciPlotContext.Provider value={contextValue}>
      <div className={clsx('mpk-theme', className)} style={customCssVars}>
        {children}
      </div>
    </MatsciPlotContext.Provider>
  );
}

export function useMatsciPlot(overrides?: MatsciPlotLocalOverrides): MatsciPlotContextValue {
  const ctx = useContext(MatsciPlotContext);
  const localeOverride = overrides?.locale;
  const themeOverride = overrides?.theme;
  const textsOverride = overrides?.texts;
  const plotlyOverride = overrides?.plotly;

  return useMemo(() => {
    if (
      localeOverride === undefined &&
      themeOverride === undefined &&
      textsOverride === undefined &&
      plotlyOverride === undefined
    ) {
      return ctx;
    }
    const locale = localeOverride ?? ctx.locale;
    const theme = themeOverride ? resolveTheme(themeOverride, ctx.theme) : ctx.theme;
    const baseMessages =
      localeOverride !== undefined ? resolveMessages(localeOverride) : ctx.messages;
    const messages = textsOverride ? mergeMessages(baseMessages, textsOverride) : baseMessages;
    const plotly = plotlyOverride !== undefined ? plotlyOverride : ctx.plotly;
    return {
      locale,
      theme,
      messages,
      plotly,
    };
  }, [ctx, localeOverride, themeOverride, textsOverride, plotlyOverride]);
}
