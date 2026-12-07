export type {
  BuiltinLocale,
  DeepPartial,
  MatsciVizLocale,
  MatsciVizMessages,
  MatsciVizMessagesOverride,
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
