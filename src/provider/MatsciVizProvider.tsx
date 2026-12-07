import { createContext, useContext, useMemo, useSyncExternalStore } from 'react';
import { clsx } from 'clsx';
import { EN_MESSAGES } from '../i18n/locales/en';
import { mergeMessages, resolveMessages } from '../i18n/registry';
import { LIGHT_THEME } from '../theme/presets';
import { resolveTheme, themeToCssVariables } from '../theme/resolveTheme';
import type {
  MatsciVizContextValue,
  MatsciVizLocalOverrides,
  MatsciVizProviderProps,
} from './types';

const DEFAULT_CONTEXT: MatsciVizContextValue = {
  locale: 'en',
  resolvedThemeMode: 'light',
  theme: LIGHT_THEME,
  messages: EN_MESSAGES,
  plotly: null,
};

const MatsciVizContext = createContext<MatsciVizContextValue>(DEFAULT_CONTEXT);

function subscribeSystemDarkMode(onStoreChange: () => void): () => void {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return () => {};
  }
  const media = window.matchMedia('(prefers-color-scheme: dark)');
  if (typeof media.addEventListener === 'function') {
    media.addEventListener('change', onStoreChange);
    return () => media.removeEventListener('change', onStoreChange);
  }
  media.addListener(onStoreChange);
  return () => media.removeListener(onStoreChange);
}

function getSystemDarkModeSnapshot(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-color-scheme: dark)').matches;
}

function getSystemDarkModeServerSnapshot(): boolean {
  return false;
}

function useSystemPrefersDark(enabled: boolean): boolean {
  const prefersDark = useSyncExternalStore(
    subscribeSystemDarkMode,
    getSystemDarkModeSnapshot,
    getSystemDarkModeServerSnapshot,
  );
  return enabled ? prefersDark : false;
}

export function MatsciVizProvider({
  locale = 'en',
  theme = 'light',
  messages,
  plotly = null,
  className,
  children,
}: MatsciVizProviderProps) {
  const isAuto = theme === 'auto' || (typeof theme === 'object' && theme.mode === undefined);
  const systemPrefersDark = useSystemPrefersDark(isAuto);

  const resolvedTheme = useMemo(
    () => resolveTheme(theme, systemPrefersDark),
    [theme, systemPrefersDark],
  );
  const resolvedMessages = useMemo(() => resolveMessages(locale, messages), [locale, messages]);

  const contextValue = useMemo<MatsciVizContextValue>(
    () => ({
      locale,
      resolvedThemeMode: resolvedTheme.mode,
      theme: resolvedTheme,
      messages: resolvedMessages,
      plotly,
    }),
    [locale, resolvedTheme, resolvedMessages, plotly],
  );

  const customCssVars = useMemo(
    () => (typeof theme === 'object' ? themeToCssVariables(resolvedTheme) : undefined),
    [theme, resolvedTheme],
  );

  return (
    <MatsciVizContext.Provider value={contextValue}>
      <div
        className={clsx('mvk-theme', className)}
        data-mvk-theme={resolvedTheme.mode}
        style={customCssVars}
      >
        {children}
      </div>
    </MatsciVizContext.Provider>
  );
}

export function useMatsciViz(overrides?: MatsciVizLocalOverrides): MatsciVizContextValue {
  const ctx = useContext(MatsciVizContext);
  const needsAuto =
    overrides?.theme === 'auto' ||
    (typeof overrides?.theme === 'object' && overrides.theme.mode === undefined);
  const systemPrefersDark = useSystemPrefersDark(needsAuto);

  return useMemo(() => {
    if (!overrides) return ctx;
    const locale = overrides.locale ?? ctx.locale;
    const theme =
      overrides.theme !== undefined ? resolveTheme(overrides.theme, systemPrefersDark) : ctx.theme;
    const baseMessages =
      overrides.locale !== undefined ? resolveMessages(overrides.locale) : ctx.messages;
    const messages = overrides.texts ? mergeMessages(baseMessages, overrides.texts) : baseMessages;
    const plotly = overrides.plotly !== undefined ? overrides.plotly : ctx.plotly;
    return {
      locale,
      resolvedThemeMode: theme.mode,
      theme,
      messages,
      plotly,
    };
  }, [ctx, overrides, systemPrefersDark]);
}
