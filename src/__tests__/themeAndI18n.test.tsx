import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vite-plus/test';
import { formatMessage, registerLocale } from '../i18n';
import { MatsciPlotProvider, useMatsciPlot } from '../provider';
import { createMatsciPlotTheme, DEFAULT_THEME, themeToThreePalette } from '../theme';

function ContextProbe() {
  const { locale, theme, messages } = useMatsciPlot();
  return (
    <div>
      <span data-testid="locale">{locale}</span>
      <span data-testid="surface">{theme.surface}</span>
      <span data-testid="primary">{theme.primary}</span>
      <span data-testid="band-title">{messages.electronic.bandTitle}</span>
    </div>
  );
}

describe('MatsciPlotProvider, Customizable Theme & i18n', () => {
  it('provides English and DEFAULT_THEME when unconfigured', () => {
    render(
      <MatsciPlotProvider>
        <ContextProbe />
      </MatsciPlotProvider>,
    );
    expect(screen.getByTestId('locale')).toHaveTextContent('en');
    expect(screen.getByTestId('surface')).toHaveTextContent(DEFAULT_THEME.surface);
    expect(screen.getByTestId('primary')).toHaveTextContent(DEFAULT_THEME.primary);
    expect(screen.getByTestId('band-title')).toHaveTextContent('Electronic Band Structure');
  });

  it('merges partial host theme overrides cleanly across nested providers', () => {
    render(
      <MatsciPlotProvider locale="zh-CN" theme={{ surface: '#111827', primary: '#0f766e' }}>
        <MatsciPlotProvider theme={{ primary: '#2563eb' }}>
          <ContextProbe />
        </MatsciPlotProvider>
      </MatsciPlotProvider>,
    );
    expect(screen.getByTestId('locale')).toHaveTextContent('zh-CN');
    expect(screen.getByTestId('surface')).toHaveTextContent('#111827');
    expect(screen.getByTestId('primary')).toHaveTextContent('#2563eb');
    expect(screen.getByTestId('band-title')).toHaveTextContent('电子能带结构');
  });

  it('supports registering custom locales and template formatting', () => {
    registerLocale('ja-JP', {
      electronic: { bandTitle: '電子バンド構造' },
    });
    render(
      <MatsciPlotProvider locale="ja-JP">
        <ContextProbe />
      </MatsciPlotProvider>,
    );
    expect(screen.getByTestId('band-title')).toHaveTextContent('電子バンド構造');
    expect(formatMessage('Metastable (≤ {threshold} meV/atom)', { threshold: 50 })).toBe(
      'Metastable (≤ 50 meV/atom)',
    );
  });

  it('converts customized semantic theme tokens into numeric Three.js palette colors', () => {
    const customTheme = createMatsciPlotTheme({
      surface: '#0f1722',
      phaseStable: '#60a5fa',
    });
    expect(customTheme.surface).toBe('#0f1722');
    expect(customTheme.ink).toBe(DEFAULT_THEME.ink);
    const threePalette = themeToThreePalette(customTheme);
    expect(threePalette.background).toBe(0x0f1722);
    expect(threePalette.stableHex).toBe(0x60a5fa);
  });
});
