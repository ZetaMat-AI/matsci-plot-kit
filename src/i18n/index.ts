export type {
  BuiltinLocale,
  DeepPartial,
  MatsciPlotLocale,
  MatsciPlotMessages,
  MatsciPlotMessagesOverride,
} from './types';
export { EN_MESSAGES } from './locales/en';
export { ZH_CN_MESSAGES } from './locales/zh-CN';
export {
  formatMessage,
  getRegisteredLocales,
  mergeMessages,
  registerLocale,
  resolveMessages,
} from './registry';
