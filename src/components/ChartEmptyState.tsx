export function ChartEmptyState({ label = "No chart data available" }: { label?: string }) {
  return (
    <div className="mvk-chart-empty" role="status">
      <svg className="mvk-chart-empty__icon" viewBox="0 0 32 32" aria-hidden="true">
        <path d="M5 25.5h22M8 22V15m6 7v-9m6 9V7m6 15v-4" />
      </svg>
      <span>{label}</span>
    </div>
  );
}
