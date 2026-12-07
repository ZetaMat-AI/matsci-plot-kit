import type { Meta, StoryObj } from '@storybook/react-vite';
import { MechanicalPolarGroup, PoissonsRatioChart, YoungsModulusChart } from '../charts/mechanical';
import { SAMPLE_MECHANICAL_DATA } from '../demo/fixtures';

const meta: Meta = {
  title: 'Mechanical/2D Polar Anisotropy',
};

export default meta;

export const SyncedThreePanelGroup: StoryObj = {
  render: () => (
    <div style={{ maxWidth: 1180, margin: '0 auto' }}>
      <MechanicalPolarGroup data={SAMPLE_MECHANICAL_DATA} height={340} />
    </div>
  ),
};

export const DerivedFromStiffnessTensor: StoryObj = {
  render: () => (
    <div style={{ maxWidth: 1180, margin: '0 auto' }}>
      <MechanicalPolarGroup
        data={{ stiffnessTensor: SAMPLE_MECHANICAL_DATA.stiffnessTensor }}
        height={340}
      />
    </div>
  ),
};

export const StandaloneAuxeticPoissonAndYoungs: StoryObj = {
  render: () => (
    <div
      style={{
        display: 'grid',
        gap: 16,
        gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
        maxWidth: 820,
        margin: '0 auto',
      }}
    >
      <YoungsModulusChart data={SAMPLE_MECHANICAL_DATA.youngsModulus} height={340} />
      <PoissonsRatioChart data={SAMPLE_MECHANICAL_DATA.poissonsRatio} height={340} />
    </div>
  ),
};
