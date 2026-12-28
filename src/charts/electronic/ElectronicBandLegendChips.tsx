import type { ElectronicBandChannelKey, ElectronicBandLegendItem } from './electronicPlotBuilder';

export interface ElectronicBandLegendChipsProps {
  items: readonly ElectronicBandLegendItem[];
  hiddenChannels: ReadonlySet<ElectronicBandChannelKey>;
  onToggle: (key: ElectronicBandChannelKey) => void;
}

export function ElectronicBandLegendChips({
  items,
  hiddenChannels,
  onToggle,
}: ElectronicBandLegendChipsProps) {
  if (items.length === 0) return null;
  return (
    <div style={{ display: 'inline-flex', alignItems: 'center', gap: 4, flexWrap: 'wrap' }}>
      {items.map((item) => {
        const isHidden = hiddenChannels.has(item.key);
        return (
          <button
            key={item.key}
            type="button"
            data-slot="legend-chip"
            data-active={isHidden ? 'false' : 'true'}
            aria-pressed={!isHidden}
            onClick={() => onToggle(item.key)}
          >
            <span
              aria-hidden="true"
              style={{
                width: 12,
                height: 0,
                borderTop: `2px ${item.dashed ? 'dashed' : 'solid'} ${item.color}`,
              }}
            />
            {item.label}
          </button>
        );
      })}
    </div>
  );
}
