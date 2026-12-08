import type { Preview } from '@storybook/react-vite';
import type { MatsciPlotLocale } from '../src/i18n/types';
import { MatsciPlotProvider } from '../src/provider/MatsciPlotProvider';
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
      const locale: MatsciPlotLocale = context.globals.locale === 'zh-CN' ? 'zh-CN' : 'en';
      return (
        <MatsciPlotProvider locale={locale}>
          <div style={{ minHeight: '100vh', padding: 24, background: '#f4f6f9' }}>
            <Story />
          </div>
        </MatsciPlotProvider>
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
