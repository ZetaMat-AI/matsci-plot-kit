import type { ReactNode } from "react";

export function MetricGrid({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`mvk-metric-grid ${className}`.trim()}>{children}</div>;
}

export function MetricCard({ label, value, unit }: { label: string; value: ReactNode; unit?: string }) {
  return (
    <div className="mvk-metric-card">
      <div className="mvk-metric-card__label">{label}</div>
      <div className="mvk-metric-card__value">
        {value}
        {unit ? <span className="mvk-metric-card__unit">{unit}</span> : null}
      </div>
    </div>
  );
}
