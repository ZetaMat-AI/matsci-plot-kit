import { Tooltip as BaseTooltip } from '@base-ui/react/tooltip';
import { clsx } from 'clsx';
import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react';
import { MatsciPlotProvider, useMatsciPlot } from '../provider/MatsciPlotProvider';
import type { MatsciPlotLocalOverrides } from '../provider/types';
import { themeToCssVariables } from '../theme/resolveTheme';
import { mergeChartIcons, type MatsciPlotIcons } from './Icons';
import { ToolbarButton } from './ToolbarButton';

export interface ChartShellProps extends MatsciPlotLocalOverrides {
  title?: ReactNode;
  subtitle?: ReactNode;
  /** Strip outer header/footer chrome for seamless embedding inside composite layouts. */
  bare?: boolean;
  /** Opt into a bordered card container (flat borderless layout is the default). */
  bordered?: boolean;
  /** Show built-in interactive toolbar controls (reset / export / fullscreen). Defaults to true. */
  showControls?: boolean;
  /** Custom toolbar replacement; when provided, overrides built-in action buttons. */
  toolbarSlot?: ReactNode;
  /** Additional controls rendered alongside the built-in toolbar. */
  headerExtra?: ReactNode;
  /** Optional footer strip (e.g. interaction hints or summary stats). */
  footer?: ReactNode;
  /** Loading overlay indicator. */
  loading?: boolean;
  /** Explicit chart body height in px or CSS length. */
  height?: number | string;
  /** Optional icon overrides. */
  icons?: Partial<MatsciPlotIcons>;
  onResetView?: () => void;
  onExportPng?: () => void;
  onExportSvg?: () => void;
  allowFullscreen?: boolean;
  className?: string;
  style?: CSSProperties;
  children: ReactNode;
}

export function ChartShell({
  title,
  subtitle,
  bare = false,
  bordered = false,
  showControls = true,
  toolbarSlot,
  headerExtra,
  footer,
  loading = false,
  height,
  icons: iconOverrides,
  onResetView,
  onExportPng,
  onExportSvg,
  allowFullscreen = true,
  locale,
  theme,
  texts,
  plotly,
  className,
  style,
  children,
}: ChartShellProps) {
  const plotCtx = useMatsciPlot({ locale, theme, texts, plotly });
  const icons = useMemo(() => mergeChartIcons(iconOverrides), [iconOverrides]);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const titleId = useId();

  const toggleFullscreen = useCallback(() => {
    setIsFullscreen((prev) => !prev);
  }, []);

  useEffect(() => {
    if (!isFullscreen || typeof window === 'undefined') return;
    const prevOverflow = typeof document !== 'undefined' ? document.body.style.overflow : undefined;
    if (typeof document !== 'undefined') {
      document.body.style.overflow = 'hidden';
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsFullscreen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      if (typeof document !== 'undefined' && prevOverflow !== undefined) {
        document.body.style.overflow = prevOverflow;
      }
    };
  }, [isFullscreen]);

  const hasBuiltinActions =
    !bare && showControls && Boolean(onResetView || onExportPng || onExportSvg || allowFullscreen);
  const showHeader = Boolean(title || subtitle || headerExtra || toolbarSlot || hasBuiltinActions);
  const hasLocalOverrides =
    locale !== undefined || theme !== undefined || texts !== undefined || plotly !== undefined;

  const rootStyle = useMemo<CSSProperties | undefined>(() => {
    const customVars = theme ? themeToCssVariables(plotCtx.theme) : undefined;
    if (!customVars && !style) return undefined;
    return { ...customVars, ...style };
  }, [theme, plotCtx.theme, style]);

  const bodyStyle = useMemo<CSSProperties | undefined>(() => {
    if (isFullscreen) {
      return { flex: '1 1 0%', minHeight: 0 };
    }
    if (height === undefined) return undefined;
    return { height: typeof height === 'number' ? `${height}px` : height };
  }, [height, isFullscreen]);

  const shellContent = (
    <div className={clsx('mpk-root', className)} style={rootStyle}>
      <section
        role={isFullscreen ? 'dialog' : undefined}
        aria-modal={isFullscreen ? true : undefined}
        aria-labelledby={title ? titleId : undefined}
        data-slot="chart-shell"
        data-bare={bare ? 'true' : undefined}
        data-bordered={bordered && !bare ? 'true' : undefined}
        data-fullscreen={isFullscreen ? 'true' : undefined}
      >
        {showHeader ? (
          <header data-slot="chart-header">
            <div data-slot="chart-title-group">
              {title ? (
                <h3 id={titleId} data-slot="chart-title">
                  {title}
                </h3>
              ) : null}
              {subtitle ? <p data-slot="chart-subtitle">{subtitle}</p> : null}
            </div>
            <BaseTooltip.Provider delay={180} timeout={0}>
              <div data-slot="chart-toolbar">
                {headerExtra}
                {toolbarSlot !== undefined ? (
                  toolbarSlot
                ) : hasBuiltinActions ? (
                  <>
                    {onResetView ? (
                      <ToolbarButton
                        icon={icons.resetView}
                        tooltip={plotCtx.messages.common.resetView}
                        onClick={onResetView}
                      />
                    ) : null}
                    {onExportPng ? (
                      <ToolbarButton
                        icon={icons.download}
                        tooltip={plotCtx.messages.common.exportPng}
                        onClick={onExportPng}
                      >
                        PNG
                      </ToolbarButton>
                    ) : null}
                    {onExportSvg ? (
                      <ToolbarButton
                        icon={icons.download}
                        tooltip={plotCtx.messages.common.exportSvg}
                        onClick={onExportSvg}
                      >
                        SVG
                      </ToolbarButton>
                    ) : null}
                    {allowFullscreen ? (
                      <ToolbarButton
                        icon={isFullscreen ? icons.exitFullscreen : icons.fullscreen}
                        tooltip={
                          isFullscreen
                            ? plotCtx.messages.common.exitFullscreen
                            : plotCtx.messages.common.enterFullscreen
                        }
                        active={isFullscreen}
                        onClick={toggleFullscreen}
                      />
                    ) : null}
                  </>
                ) : null}
              </div>
            </BaseTooltip.Provider>
          </header>
        ) : null}

        <div data-slot="chart-body" style={bodyStyle}>
          {children}
          {loading ? (
            <output data-slot="loading-overlay" aria-live="polite">
              {plotCtx.messages.common.loading}
            </output>
          ) : null}
        </div>

        {footer ? <footer data-slot="chart-footer">{footer}</footer> : null}
      </section>
    </div>
  );

  if (!hasLocalOverrides) {
    return shellContent;
  }

  return (
    <MatsciPlotProvider locale={locale} theme={theme} messages={texts} plotly={plotly}>
      {shellContent}
    </MatsciPlotProvider>
  );
}
