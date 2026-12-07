import type { Meta, StoryObj } from '@storybook/react-vite';
import { useCallback, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { PlotlyHost, type PlotlyHostHandle } from '../core/plotly';
import { batchLineSeriesWithNullGaps } from '../core/plotly/plotlyLoader';
import { ThreeHost, type ThreeHostHandle, type ThreeSceneEngine } from '../core/three';
import {
  SAMPLE_BINARY_PHASE_DATA,
  SAMPLE_ELECTRONIC_DATA,
  SAMPLE_MECHANICAL_DATA,
  SAMPLE_OPTICAL_DATA,
  SAMPLE_PHONON_DATA,
} from '../demo/fixtures';
import { ChartShell, RangeNumberInput, SegmentedControl } from '../primitives';
import { useMatsciViz } from '../provider';
import { buildAllJsonSchemas, type SchemaDomainKey } from '../schemas/jsonSchemas';
import type { NumericRange } from '../sync';
import { themeToPlotlyBaseLayout, themeToThreePalette } from '../theme';

function FoundationShowcase() {
  const { theme, messages } = useMatsciViz();
  const plotlyRef = useRef<PlotlyHostHandle | null>(null);
  const threeRef = useRef<ThreeHostHandle | null>(null);
  const [energyRange, setEnergyRange] = useState<NumericRange>([-2, 4]);
  const [selectedSchema, setSelectedSchema] = useState<SchemaDomainKey>('electronic');

  const bandData = SAMPLE_ELECTRONIC_DATA.band!;
  const batched = useMemo(
    () =>
      batchLineSeriesWithNullGaps(
        bandData.kDistances,
        bandData.series.map((s) => s.values),
      ),
    [bandData],
  );

  const plotlyTraces = useMemo(
    () => [
      {
        type: 'scatter',
        mode: 'lines',
        x: batched.x,
        y: batched.y,
        name: messages.electronic.band,
        line: { color: theme.bandPrimary, width: 2 },
        connectgaps: false,
      },
    ],
    [batched, messages.electronic.band, theme.bandPrimary],
  );

  const plotlyLayout = useMemo(
    () => ({
      ...themeToPlotlyBaseLayout(theme),
      margin: { t: 16, r: 20, b: 44, l: 56 },
      xaxis: {
        title: { text: messages.electronic.waveVector },
        tickvals: bandData.highSymmetryTicks?.map((tick) => tick.position),
        ticktext: bandData.highSymmetryTicks?.map((tick) => tick.label),
        linecolor: theme.axis,
        gridcolor: theme.grid,
      },
      yaxis: {
        title: { text: messages.electronic.energyAxis },
        range: [energyRange[0], energyRange[1]],
        linecolor: theme.axis,
        gridcolor: theme.grid,
        zerolinecolor: theme.zeroLine,
      },
    }),
    [bandData.highSymmetryTicks, energyRange, messages.electronic, theme],
  );

  const handleThreeReady = useCallback(
    (engine: ThreeSceneEngine) => {
      const palette = themeToThreePalette(theme);
      const geometry = new THREE.TetrahedronGeometry(1.5, 0);
      const edges = new THREE.EdgesGeometry(geometry);
      const mesh = new THREE.Mesh(
        geometry,
        new THREE.MeshBasicMaterial({
          color: palette.hullFillHex,
          transparent: true,
          opacity: 0.24,
          side: THREE.DoubleSide,
          depthWrite: false,
        }),
      );
      const wireframe = new THREE.LineSegments(
        edges,
        new THREE.LineBasicMaterial({ color: palette.hullHex }),
      );
      engine.rootGroup.add(mesh, wireframe);
    },
    [theme],
  );

  const schemas = useMemo(() => buildAllJsonSchemas().domains, []);
  const sampleMap: Record<SchemaDomainKey, unknown> = useMemo(
    () => ({
      electronic: SAMPLE_ELECTRONIC_DATA,
      phonon: SAMPLE_PHONON_DATA,
      mechanical: SAMPLE_MECHANICAL_DATA,
      optical: SAMPLE_OPTICAL_DATA,
      'phase-diagram': SAMPLE_BINARY_PHASE_DATA,
    }),
    [],
  );

  return (
    <div style={{ display: 'grid', gap: 20, maxWidth: 1180, margin: '0 auto' }}>
      <div
        style={{
          display: 'grid',
          gap: 20,
          gridTemplateColumns: 'repeat(auto-fit, minmax(420px, 1fr))',
        }}
      >
        <ChartShell
          title={`PlotlyHost — ${messages.electronic.bandTitle}`}
          subtitle={messages.common.zoomHint}
          height={340}
          headerExtra={
            <RangeNumberInput
              label={messages.electronic.energyRange}
              value={energyRange}
              onCommit={setEnergyRange}
              minPlaceholder={messages.common.min}
              maxPlaceholder={messages.common.max}
            />
          }
          onResetView={() => {
            setEnergyRange([-2, 4]);
            void plotlyRef.current?.resetZoom();
          }}
          onExportPng={() => void plotlyRef.current?.exportPng({ filename: 'band-preview.png' })}
          onExportSvg={() => void plotlyRef.current?.exportSvg({ filename: 'band-preview.svg' })}
        >
          <PlotlyHost
            ref={plotlyRef}
            data={plotlyTraces}
            layout={plotlyLayout}
            modules={['scatter']}
          />
        </ChartShell>

        <ChartShell
          title={`ThreeHost — ${messages.phaseDiagram.quaternary3dTitle}`}
          subtitle={messages.common.orbitHint}
          height={340}
          onResetView={() => threeRef.current?.resetCamera()}
          onExportPng={() => threeRef.current?.exportPng({ filename: 'tetrahedron-preview.png' })}
        >
          <ThreeHost ref={threeRef} onSceneReady={handleThreeReady} />
        </ChartShell>
      </div>

      <ChartShell
        title="Canonical Data Schema & Fixture Inspector"
        subtitle="Switch Language (EN / 中文) and Theme (Light / Dark) from Storybook's top toolbar."
        showControls={false}
        headerExtra={
          <SegmentedControl<SchemaDomainKey>
            ariaLabel="Schema domain"
            value={selectedSchema}
            onChange={setSelectedSchema}
            options={[
              { value: 'electronic', label: 'Electronic' },
              { value: 'phonon', label: 'Phonon' },
              { value: 'mechanical', label: 'Mechanical' },
              { value: 'optical', label: 'Optical' },
              { value: 'phase-diagram', label: 'Phase Diagram' },
            ]}
          />
        }
      >
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
            gap: 16,
            padding: 16,
          }}
        >
          <pre
            style={{
              margin: 0,
              maxHeight: 320,
              overflow: 'auto',
              padding: 12,
              borderRadius: 8,
              background: theme.surfaceSoft,
              fontFamily: theme.monoFontFamily,
              fontSize: 12,
            }}
          >
            {JSON.stringify(schemas[selectedSchema], null, 2)}
          </pre>
          <pre
            style={{
              margin: 0,
              maxHeight: 320,
              overflow: 'auto',
              padding: 12,
              borderRadius: 8,
              background: theme.surfaceSoft,
              fontFamily: theme.monoFontFamily,
              fontSize: 12,
            }}
          >
            {JSON.stringify(sampleMap[selectedSchema], null, 2)}
          </pre>
        </div>
      </ChartShell>
    </div>
  );
}

const meta: Meta<typeof FoundationShowcase> = {
  title: 'Foundation/Hosts & Schemas Playground',
  component: FoundationShowcase,
};

export default meta;

type Story = StoryObj<typeof FoundationShowcase>;

export const InteractivePlayground: Story = {};
