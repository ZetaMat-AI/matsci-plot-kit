import type { Preview } from '@storybook/react-vite';
import type { MatsciVizLocale } from '../src/i18n/types';
import { MatsciVizProvider } from '../src/provider/MatsciVizProvider';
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
  },
  initialGlobals: {
    locale: 'en',
  },
  decorators: [
    (Story, context) => {
      const locale: MatsciVizLocale = context.globals.locale === 'zh-CN' ? 'zh-CN' : 'en';
      return (
        <MatsciVizProvider locale={locale}>
          <div style={{ minHeight: '100vh', padding: 24, background: '#f4f6f9' }}>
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
