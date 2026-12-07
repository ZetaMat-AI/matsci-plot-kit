import type { Meta, StoryObj } from '@storybook/react-vite';
import { PhononBandChart, PhononBandDosChart, PhononDosChart } from '../charts/phonon';
import { SAMPLE_PHONON_DATA } from '../demo/fixtures';
import { EnergyRangeSyncProvider } from '../sync';

const meta: Meta = {
  title: 'Phonon/Dispersion & DOS',
};

export default meta;

export const CoupledPhononBandAndDos: StoryObj = {
  render: () => (
    <div style={{ maxWidth: 1080, margin: '0 auto' }}>
      <PhononBandDosChart
        dispersion={SAMPLE_PHONON_DATA.dispersion}
        dos={SAMPLE_PHONON_DATA.dos}
        height={420}
      />
    </div>
  ),
};

export const LinkedIndependentPhonon: StoryObj = {
  render: () => (
    <div style={{ maxWidth: 1120, margin: '0 auto' }}>
      <EnergyRangeSyncProvider>
        <div
          style={{
            display: 'grid',
            gap: 16,
            gridTemplateColumns: 'minmax(0, 2fr) minmax(260px, 1fr)',
          }}
        >
          <PhononBandChart data={SAMPLE_PHONON_DATA.dispersion} height={380} />
          <PhononDosChart data={SAMPLE_PHONON_DATA.dos} height={380} />
        </div>
      </EnergyRangeSyncProvider>
    </div>
  ),
};
