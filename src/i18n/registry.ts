import { EN_MESSAGES } from './locales/en';
import { ZH_CN_MESSAGES } from './locales/zh-CN';
import type { MatsciVizLocale, MatsciVizMessages, MatsciVizMessagesOverride } from './types';

const localeRegistry = new Map<string, MatsciVizMessages>([
  ['en', EN_MESSAGES],
  ['zh-CN', ZH_CN_MESSAGES],
]);

function normalizeLocaleKey(locale: string | undefined): string {
  if (!locale) return 'en';
  const trimmed = locale.trim();
  if (localeRegistry.has(trimmed)) return trimmed;
  const lower = trimmed.toLowerCase();
  if (lower === 'zh' || lower.startsWith('zh-')) return 'zh-CN';
  if (lower.startsWith('en')) return 'en';
  return trimmed;
}

export function registerLocale(locale: string, messages: MatsciVizMessagesOverride): void {
  const base = localeRegistry.get(normalizeLocaleKey(locale)) ?? EN_MESSAGES;
  localeRegistry.set(locale.trim(), mergeMessages(base, messages));
}

export function getRegisteredLocales(): string[] {
  return Array.from(localeRegistry.keys());
}

export function mergeMessages(
  base: MatsciVizMessages,
  overrides?: MatsciVizMessagesOverride,
): MatsciVizMessages {
  if (!overrides) return base;
  return {
    common: { ...base.common, ...overrides.common },
    electronic: { ...base.electronic, ...overrides.electronic },
    phonon: { ...base.phonon, ...overrides.phonon },
    mechanical: { ...base.mechanical, ...overrides.mechanical },
    optical: { ...base.optical, ...overrides.optical },
    phaseDiagram: { ...base.phaseDiagram, ...overrides.phaseDiagram },
  };
}

export function resolveMessages(
  locale: MatsciVizLocale | undefined,
  overrides?: MatsciVizMessagesOverride,
): MatsciVizMessages {
  const key = normalizeLocaleKey(locale);
  const base = localeRegistry.get(key) ?? EN_MESSAGES;
  return mergeMessages(base, overrides);
}

export function formatMessage(template: string, params?: Record<string, string | number>): string {
  if (!params) return template;
  return template.replace(/\{([a-zA-Z0-9_]+)\}/g, (match, key: string) => {
    const value = params[key];
    return value === undefined ? match : String(value);
  });
}
