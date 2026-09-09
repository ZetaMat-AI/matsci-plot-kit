import type { CSSProperties, ReactNode } from "react";

export interface ChartCardProps {
  title?: string;
  unit?: string;
  legend?: ReactNode;
  description?: string;
  children: ReactNode;
  className?: string;
  style?: CSSProperties;
}

export function ChartCard({
  title,
  unit,
  legend,
  description,
  children,
  className = "",
  style,
}: ChartCardProps) {
  return (
    <section className={`mvk-chart-card ${className}`.trim()} style={style}>
      {title || unit || legend || description ? (
        <header className="mvk-chart-card__header">
          <div>
            {title ? <h2 className="mvk-chart-card__title">{title}</h2> : null}
            {description ? <p className="mvk-chart-card__description">{description}</p> : null}
          </div>
          <div className="mvk-chart-card__meta">
            {legend}
            {unit ? <span className="mvk-chart-card__unit">{unit}</span> : null}
          </div>
        </header>
      ) : null}
      {children}
    </section>
  );
}

export function ChartLegend({
  items,
  className = "",
}: {
  items: Array<{ label: string; color: string; dash?: string }>;
  className?: string;
}) {
  return (
    <div className={`mvk-chart-legend ${className}`.trim()} role="list">
      {items.map((item) => (
        <span className="mvk-chart-legend__item" role="listitem" key={item.label}>
          <span
            className="mvk-chart-legend__swatch"
            style={{ borderTopColor: item.color, borderTopStyle: item.dash ? "dashed" : "solid" }}
            aria-hidden="true"
          />
          {item.label}
        </span>
      ))}
    </div>
  );
}
