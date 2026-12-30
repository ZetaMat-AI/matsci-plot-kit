import { addons } from 'storybook/manager-api';
import { create } from 'storybook/theming/create';

addons.setConfig({
  theme: create({
    base: 'light',
    brandTitle: 'MatSci Plot Kit',
    brandImage: './brand.svg',
    brandUrl: 'https://github.com/ZetaMat-AI/matsci-plot-kit',
    brandTarget: '_blank',
  }),
});
