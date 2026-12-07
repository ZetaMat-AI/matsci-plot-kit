import { clsx } from 'clsx';
import type { ReactNode } from 'react';
import { useMatsciViz } from '../provider/MatsciVizProvider';

export interface ChartEmptyStateProps {
  title?: string;
  description?: string;
  action?: ReactNode;
  className?: string;
}

export function ChartEmptyState({ title, description, action, className }: ChartEmptyStateProps) {
  const { messages } = useMatsciViz();

  return (
    <output data-slot="empty-state" className={clsx(className)}>
      <p data-slot="empty-state-title">{title ?? messages.common.noData}</p>
      <p data-slot="empty-state-description">{description ?? messages.common.noDataDescription}</p>
      {action}
    </output>
  );
}
