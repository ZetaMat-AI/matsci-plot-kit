import { Tooltip as BaseTooltip } from '@base-ui/react/tooltip';
import { clsx } from 'clsx';
import { useMemo, type ButtonHTMLAttributes, type ReactNode, type Ref } from 'react';
import { useMatsciPlot } from '../provider/MatsciPlotProvider';
import { themeToCssVariables } from '../theme/resolveTheme';

export interface ToolbarButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  tooltip?: string;
  active?: boolean;
  icon?: ReactNode;
  ref?: Ref<HTMLButtonElement>;
}

export function ToolbarButton({
  tooltip,
  active = false,
  icon,
  children,
  className,
  type = 'button',
  ref,
  ...rest
}: ToolbarButtonProps) {
  const { theme } = useMatsciPlot();
  const popupStyle = useMemo(() => themeToCssVariables(theme), [theme]);

  const button = (
    <button
      {...rest}
      ref={ref}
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
    <BaseTooltip.Root disableHoverablePopup>
      <BaseTooltip.Trigger render={button} />
      <BaseTooltip.Portal>
        <BaseTooltip.Positioner
          side="top"
          sideOffset={6}
          collisionPadding={8}
          style={{ zIndex: 1200 }}
        >
          <BaseTooltip.Popup className="mpk-tooltip-popup" data-slot="tooltip" style={popupStyle}>
            {tooltip}
          </BaseTooltip.Popup>
        </BaseTooltip.Positioner>
      </BaseTooltip.Portal>
    </BaseTooltip.Root>
  );
}
