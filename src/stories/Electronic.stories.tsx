import type { Meta, StoryObj } from '@storybook/react-vite';
import { BandDosChart, BandStructureChart, DensityOfStatesChart } from '../charts/electronic';
import { SAMPLE_ELECTRONIC_DATA } from '../demo/fixtures';
import { RangeNumberInput, ToolbarButton } from '../primitives';
import { useMatsciPlot } from '../provider';
import type { BandStructureData, DensityOfStatesData } from '../schemas/electronic';
import { EnergyRangeSyncProvider, useEnergyRangeSync } from '../sync';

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

function LinkedIndependentElectronicDemo() {
  const plotCtx = useMatsciPlot();
  const sync = useEnergyRangeSync();
  const activeRange = sync?.yRange ?? [-2.5, 4.0];

  return (
    <div className="mpk-root" style={{ maxWidth: 1120, margin: '0 auto' }}>
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
          marginBottom: 8,
        }}
      >
        <h3 data-slot="chart-title">
          {plotCtx.messages.electronic.bandTitle} + {plotCtx.messages.electronic.dosTitle}
        </h3>
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <RangeNumberInput
            label={plotCtx.messages.electronic.energyRange}
            value={activeRange}
            onCommit={(next) => sync?.setYRange(next)}
            minPlaceholder={plotCtx.messages.common.min}
            maxPlaceholder={plotCtx.messages.common.max}
          />
          <ToolbarButton onClick={() => sync?.resetYRange()}>
            {plotCtx.messages.common.resetView}
          </ToolbarButton>
        </div>
      </div>

      <div
        style={{
          display: 'grid',
          gap: 0,
          gridTemplateColumns: 'minmax(0, 2.2fr) minmax(240px, 1fr)',
          alignItems: 'stretch',
        }}
      >
        <BandStructureChart
          data={SAMPLE_ELECTRONIC_DATA.band}
          height={400}
          bare
          showControls={false}
        />
        <DensityOfStatesChart
          data={SAMPLE_ELECTRONIC_DATA.dos}
          height={400}
          bare
          showControls={false}
          showYAxisLabels={false}
        />
      </div>

      <div data-slot="chart-footer">
        <span>{plotCtx.messages.common.zoomHint}</span>
      </div>
    </div>
  );
}

export const LinkedIndependentComponents: StoryObj = {
  render: () => (
    <EnergyRangeSyncProvider defaultYRange={[-2.5, 4.0]}>
      <LinkedIndependentElectronicDemo />
    </EnergyRangeSyncProvider>
  ),
};

export const StandaloneDos: StoryObj = {
  render: () => (
    <div style={{ maxWidth: 640, margin: '0 auto' }}>
      <DensityOfStatesChart data={SAMPLE_ELECTRONIC_DATA.dos} height={360} />
    </div>
  ),
};
