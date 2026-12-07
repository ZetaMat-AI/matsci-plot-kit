import type { Meta, StoryObj } from '@storybook/react-vite';
import { BandDosChart, BandStructureChart, DensityOfStatesChart } from '../charts/electronic';
import { SAMPLE_ELECTRONIC_DATA } from '../demo/fixtures';
import type { BandStructureData, DensityOfStatesData } from '../schemas/electronic';
import { EnergyRangeSyncProvider } from '../sync';

const SPIN_POLARIZED_BAND: BandStructureData = {
  ...SAMPLE_ELECTRONIC_DATA.band!,
  spinPolarized: true,
  series: [
    ...SAMPLE_ELECTRONIC_DATA.band!.series.map((s) => ({ ...s, spin: 'up' as const })),
    ...SAMPLE_ELECTRONIC_DATA.band!.series.map((s) => ({
      ...s,
      id: `${s.id}-down`,
      spin: 'down' as const,
      values: s.values.map((v) => (v === null ? null : Number((v + 0.18).toFixed(4)))),
    })),
  ],
};

const SPIN_POLARIZED_DOS: DensityOfStatesData = {
  ...SAMPLE_ELECTRONIC_DATA.dos!,
  spinPolarized: true,
  series: [
    {
      ...SAMPLE_ELECTRONIC_DATA.dos!.series[0],
      id: 'total_up',
      label: 'Total ↑',
      spin: 'up',
    },
    {
      ...SAMPLE_ELECTRONIC_DATA.dos!.series[0],
      id: 'total_down',
      label: 'Total ↓',
      spin: 'down',
      values: SAMPLE_ELECTRONIC_DATA.dos!.series[0].values.map((v) =>
        v === null ? null : -Math.abs(v * 0.92),
      ),
    },
  ],
};

const meta: Meta = {
  title: 'Electronic/Band Structure & DOS',
};

export default meta;

export const CoupledBandAndDos: StoryObj = {
  render: () => (
    <div style={{ maxWidth: 1080, margin: '0 auto' }}>
      <BandDosChart
        band={SAMPLE_ELECTRONIC_DATA.band}
        dos={SAMPLE_ELECTRONIC_DATA.dos}
        height={420}
      />
    </div>
  ),
};

export const SpinPolarizedBandAndDos: StoryObj = {
  render: () => (
    <div style={{ maxWidth: 1080, margin: '0 auto' }}>
      <BandDosChart band={SPIN_POLARIZED_BAND} dos={SPIN_POLARIZED_DOS} height={420} />
    </div>
  ),
};

export const LinkedIndependentComponents: StoryObj = {
  render: () => (
    <div style={{ maxWidth: 1120, margin: '0 auto' }}>
      <EnergyRangeSyncProvider defaultYRange={[-2.5, 4.0]}>
        <div
          style={{
            display: 'grid',
            gap: 16,
            gridTemplateColumns: 'minmax(0, 2fr) minmax(260px, 1fr)',
          }}
        >
          <BandStructureChart data={SAMPLE_ELECTRONIC_DATA.band} height={380} />
          <DensityOfStatesChart
            data={SAMPLE_ELECTRONIC_DATA.dos}
            height={380}
            showEnergyRangeInput={false}
          />
        </div>
      </EnergyRangeSyncProvider>
    </div>
  ),
};

export const StandaloneDos: StoryObj = {
  render: () => (
    <div style={{ maxWidth: 640, margin: '0 auto' }}>
      <DensityOfStatesChart data={SAMPLE_ELECTRONIC_DATA.dos} height={360} />
    </div>
  ),
};
