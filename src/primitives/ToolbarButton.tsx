import { Tooltip as BaseTooltip } from '@base-ui/react/tooltip';
import { clsx } from 'clsx';
import type { ButtonHTMLAttributes, ReactNode } from 'react';

export interface ToolbarButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  tooltip?: string;
  active?: boolean;
  icon?: ReactNode;
}

export function ToolbarButton({
  tooltip,
  active = false,
  icon,
  children,
  className,
  type = 'button',
  ...rest
}: ToolbarButtonProps) {
  const button = (
    <button
      {...rest}
      type={type}
      data-slot="toolbar-button"
      data-active={active ? 'true' : undefined}
      aria-label={rest['aria-label'] ?? tooltip}
      className={clsx(className)}
    >
      {icon}
      {children}
    </button>
  );

  if (!tooltip) {
    return button;
  }

  return (
    <BaseTooltip.Provider delay={180} timeout={0}>
      <BaseTooltip.Root disableHoverablePopup>
        <BaseTooltip.Trigger render={button} />
        <BaseTooltip.Portal>
          <BaseTooltip.Positioner side="top" sideOffset={6} collisionPadding={8}>
            <BaseTooltip.Popup className="mvk-tooltip-popup" data-slot="tooltip">
              {tooltip}
            </BaseTooltip.Popup>
          </BaseTooltip.Positioner>
        </BaseTooltip.Portal>
      </BaseTooltip.Root>
    </BaseTooltip.Provider>
  );
}
