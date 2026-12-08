import type { Meta, StoryObj } from '@storybook/react-vite';
import { useMemo } from 'react';
import {
  computeDefaultPhononFrequencyRange,
  PhononBandChart,
  PhononBandDosChart,
  PhononDosChart,
} from '../charts/phonon';
import { SAMPLE_PHONON_DATA } from '../demo/fixtures';
import { SegmentedControl, ToolbarButton } from '../primitives';
import { useMatsciPlot } from '../provider';
import type { PhononFrequencyUnit } from '../schemas/phonon';
import { EnergyRangeSyncProvider, useEnergyRangeSync } from '../sync';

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

function LinkedIndependentPhononDemo() {
  const plotCtx = useMatsciPlot();
  const sync = useEnergyRangeSync();
  const activeUnit: PhononFrequencyUnit = sync?.frequencyUnit ?? 'THz';
  const sharedDefaultRange = useMemo(
    () =>
      computeDefaultPhononFrequencyRange(
        SAMPLE_PHONON_DATA.dispersion,
        SAMPLE_PHONON_DATA.dos,
        activeUnit,
      ),
    [activeUnit],
  );
  const sharedYRange = sync?.yRange ?? sharedDefaultRange;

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
          {plotCtx.messages.phonon.dispersionTitle} + {plotCtx.messages.phonon.dosTitle}
        </h3>
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
          <SegmentedControl<PhononFrequencyUnit>
            ariaLabel={plotCtx.messages.phonon.unitLabel}
            value={activeUnit}
            onChange={(next) => sync?.setFrequencyUnit(next)}
            options={[
              { value: 'THz', label: plotCtx.messages.phonon.unitThz },
              { value: 'cm-1', label: plotCtx.messages.phonon.unitCm1 },
            ]}
          />
          <ToolbarButton onClick={() => sync?.setYRange(null)}>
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
        <PhononBandChart
          data={SAMPLE_PHONON_DATA.dispersion}
          height={400}
          bare
          showControls={false}
          unit={activeUnit}
          yRange={sharedYRange}
          onYRangeChange={(next) => sync?.setYRange(next)}
        />
        <PhononDosChart
          data={SAMPLE_PHONON_DATA.dos}
          height={400}
          bare
          showControls={false}
          showYAxisLabels={false}
          unit={activeUnit}
          yRange={sharedYRange}
          onYRangeChange={(next) => sync?.setYRange(next)}
        />
      </div>

      <div data-slot="chart-footer">
        <span>{plotCtx.messages.common.zoomHint}</span>
      </div>
    </div>
  );
}

export const LinkedIndependentPhonon: StoryObj = {
  render: () => (
    <EnergyRangeSyncProvider defaultFrequencyUnit="THz">
      <LinkedIndependentPhononDemo />
    </EnergyRangeSyncProvider>
  ),
};
