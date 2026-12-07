import type { Preview } from '@storybook/react-vite';
import { MatsciVizProvider } from '../src/provider/MatsciVizProvider';
import type { MatsciVizLocale } from '../src/i18n/types';
import type { ResolvedThemeMode } from '../src/theme/types';
import '../src/styles/index.css';

const preview: Preview = {
  globalTypes: {
    locale: {
      name: 'Language',
      description: 'Switch Storybook UI and chart labels language (EN / 中文)',
      toolbar: {
        icon: 'globe',
        items: [
          { value: 'en', right: 'EN', title: 'English' },
          { value: 'zh-CN', right: '中文', title: '简体中文' },
        ],
        dynamicTitle: true,
      },
    },
    theme: {
      name: 'Theme',
      description: 'Switch chart color theme (Light / Dark)',
      toolbar: {
        icon: 'mirror',
        items: [
          { value: 'light', right: 'Light', title: 'Light Theme' },
          { value: 'dark', right: 'Dark', title: 'Dark Theme' },
        ],
        dynamicTitle: true,
      },
    },
  },
  initialGlobals: {
    locale: 'en',
    theme: 'light',
  },
  decorators: [
    (Story, context) => {
      const locale: MatsciVizLocale = context.globals.locale === 'zh-CN' ? 'zh-CN' : 'en';
      const theme: ResolvedThemeMode = context.globals.theme === 'dark' ? 'dark' : 'light';
      return (
        <MatsciVizProvider locale={locale} theme={theme}>
          <div
            style={{
              minHeight: '100vh',
              padding: 24,
              background: theme === 'dark' ? '#090f17' : '#f4f6f9',
            }}
          >
            <Story />
          </div>
        </MatsciVizProvider>
      );
    },
  ],
  parameters: {
    layout: 'fullscreen',
    options: {
      storySort: {
        order: [
          'Overview',
          'Foundation',
          'Electronic',
          'Phonon',
          'Mechanical',
          'Optical',
          'Phase Diagram',
        ],
      },
    },
  },
};

export default preview;
