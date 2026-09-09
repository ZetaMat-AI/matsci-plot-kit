import { MechanicalPolarChart } from "./MechanicalPolarChart";
import type { ChartTheme, MechanicalPolarChartSet } from "../data/types";

export interface MechanicalPropertyChartsProps {
  charts: MechanicalPolarChartSet;
  labels?: { youngModulus?: string; poissonRatio?: string; shearModulus?: string };
  theme?: ChartTheme;
  height?: number;
  emptyLabel?: string;
  className?: string;
}

export function MechanicalPropertyCharts({ charts, labels, theme, height = 270, emptyLabel, className = "" }: MechanicalPropertyChartsProps) {
  return (
    <div className={`mvk-mechanical-grid ${className}`.trim()}>
      <MechanicalPolarChart
        series={charts.youngModulus}
        title={labels?.youngModulus ?? "In-plane Young's modulus"}
        unit={charts.youngModulus?.unit ?? "GPa"}
        color="#e45858"
        theme={theme}
        height={height}
        emptyLabel={emptyLabel}
      />
      <MechanicalPolarChart
        series={charts.poissonRatio}
        title={labels?.poissonRatio ?? "Poisson ratio"}
        unit={charts.poissonRatio?.unit}
        color="#526ee7"
        theme={theme}
        height={height}
        emptyLabel={emptyLabel}
      />
      <MechanicalPolarChart
        series={charts.shearModulus}
        title={labels?.shearModulus ?? "Shear modulus"}
        unit={charts.shearModulus?.unit ?? "GPa"}
        color="#3979c9"
        theme={theme}
        height={height}
        emptyLabel={emptyLabel}
      />
    </div>
  );
}
