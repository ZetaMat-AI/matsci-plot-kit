import { createContext, useContext, useMemo } from 'react';
import { clsx } from 'clsx';
import { EN_MESSAGES } from '../i18n/locales/en';
import { mergeMessages, resolveMessages } from '../i18n/registry';
import { DEFAULT_THEME } from '../theme/presets';
import { resolveTheme, themeToCssVariables } from '../theme/resolveTheme';
import type {
  MatsciVizContextValue,
  MatsciVizLocalOverrides,
  MatsciVizProviderProps,
} from './types';

const DEFAULT_CONTEXT: MatsciVizContextValue = {
  locale: 'en',
  theme: DEFAULT_THEME,
  messages: EN_MESSAGES,
  plotly: null,
};

const MatsciVizContext = createContext<MatsciVizContextValue>(DEFAULT_CONTEXT);

export function MatsciVizProvider({
  locale,
  theme,
  messages,
  plotly,
  className,
  children,
}: MatsciVizProviderProps) {
  const parent = useContext(MatsciVizContext);
  const resolvedLocale = locale ?? parent.locale;
  const resolvedTheme = useMemo(() => resolveTheme(theme, parent.theme), [theme, parent.theme]);
  const resolvedMessages = useMemo(() => {
    const base = locale !== undefined ? resolveMessages(locale) : parent.messages;
    return messages ? mergeMessages(base, messages) : base;
  }, [locale, messages, parent.messages]);
  const resolvedPlotly = plotly !== undefined ? plotly : parent.plotly;

  const contextValue = useMemo<MatsciVizContextValue>(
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
    <MatsciVizContext.Provider value={contextValue}>
      <div className={clsx('mvk-theme', className)} style={customCssVars}>
        {children}
      </div>
    </MatsciVizContext.Provider>
  );
}

export function useMatsciViz(overrides?: MatsciVizLocalOverrides): MatsciVizContextValue {
  const ctx = useContext(MatsciVizContext);

  return useMemo(() => {
    if (!overrides) return ctx;
    const locale = overrides.locale ?? ctx.locale;
    const theme = overrides.theme ? resolveTheme(overrides.theme, ctx.theme) : ctx.theme;
    const baseMessages =
      overrides.locale !== undefined ? resolveMessages(overrides.locale) : ctx.messages;
    const messages = overrides.texts ? mergeMessages(baseMessages, overrides.texts) : baseMessages;
    const plotly = overrides.plotly !== undefined ? overrides.plotly : ctx.plotly;
    return {
      locale,
      theme,
      messages,
      plotly,
    };
  }, [ctx, overrides]);
}
