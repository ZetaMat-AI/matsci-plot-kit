import type { Preview } from '@storybook/react-vite';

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
