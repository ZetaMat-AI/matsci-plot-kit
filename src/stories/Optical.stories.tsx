import type { Meta, StoryObj } from '@storybook/react-vite';
import {
  AbsorptionSpectrumChart,
  OpticalAnisotropyChart,
  OpticalSpectrumGroup,
} from '../charts/optical';
import { SAMPLE_OPTICAL_DATA } from '../demo/fixtures';

const meta: Meta = {
  title: 'Optical/Absorption & Anisotropy',
};

export default meta;

export const SyncedOpticalGroup: StoryObj = {
  render: () => (
    <div style={{ maxWidth: 1180, margin: '0 auto' }}>
      <OpticalSpectrumGroup data={SAMPLE_OPTICAL_DATA} height={360} />
    </div>
  ),
};

export const StandaloneAbsorption: StoryObj = {
  render: () => (
    <div style={{ maxWidth: 780, margin: '0 auto' }}>
      <AbsorptionSpectrumChart data={SAMPLE_OPTICAL_DATA} height={360} />
    </div>
  ),
};

export const StandaloneAnisotropyNm: StoryObj = {
  render: () => (
    <div style={{ maxWidth: 780, margin: '0 auto' }}>
      <OpticalAnisotropyChart data={SAMPLE_OPTICAL_DATA} defaultXUnit="nm" height={360} />
    </div>
  ),
};
