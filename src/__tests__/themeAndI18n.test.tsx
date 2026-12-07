import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vite-plus/test';
import { formatMessage, registerLocale } from '../i18n';
import { MatsciVizProvider, useMatsciViz } from '../provider';
import { DARK_THEME, LIGHT_THEME, resolveTheme, themeToThreePalette } from '../theme';

function ContextProbe() {
  const { locale, resolvedThemeMode, theme, messages } = useMatsciViz();
  return (
    <div>
      <span data-testid="locale">{locale}</span>
      <span data-testid="mode">{resolvedThemeMode}</span>
      <span data-testid="surface">{theme.surface}</span>
      <span data-testid="band-title">{messages.electronic.bandTitle}</span>
    </div>
  );
}

describe('MatsciVizProvider, Theme & i18n', () => {
  it('provides English light defaults when unconfigured', () => {
    render(
      <MatsciVizProvider>
        <ContextProbe />
      </MatsciVizProvider>,
    );
    expect(screen.getByTestId('locale')).toHaveTextContent('en');
    expect(screen.getByTestId('mode')).toHaveTextContent('light');
    expect(screen.getByTestId('surface')).toHaveTextContent(LIGHT_THEME.surface);
    expect(screen.getByTestId('band-title')).toHaveTextContent('Electronic Band Structure');
  });

  it('switches cleanly to zh-CN and dark theme with custom token overrides', () => {
    render(
      <MatsciVizProvider locale="zh-CN" theme={{ mode: 'dark', surface: '#111827' }}>
        <ContextProbe />
      </MatsciVizProvider>,
    );
    expect(screen.getByTestId('locale')).toHaveTextContent('zh-CN');
    expect(screen.getByTestId('mode')).toHaveTextContent('dark');
    expect(screen.getByTestId('surface')).toHaveTextContent('#111827');
    expect(screen.getByTestId('band-title')).toHaveTextContent('电子能带结构');
  });

  it('supports registering custom locales and template formatting', () => {
    registerLocale('ja-JP', {
      electronic: { bandTitle: '電子バンド構造' },
    });
    render(
      <MatsciVizProvider locale="ja-JP">
        <ContextProbe />
      </MatsciVizProvider>,
    );
    expect(screen.getByTestId('band-title')).toHaveTextContent('電子バンド構造');
    expect(formatMessage('Metastable (≤ {threshold} meV/atom)', { threshold: 50 })).toBe(
      'Metastable (≤ 50 meV/atom)',
    );
  });

  it('converts semantic theme tokens into numeric Three.js palette colors', () => {
    const dark = resolveTheme('dark');
    expect(dark.mode).toBe('dark');
    expect(dark.surface).toBe(DARK_THEME.surface);
    const threePalette = themeToThreePalette(dark);
    expect(threePalette.background).toBe(0x0f1722);
    expect(threePalette.stableHex).toBe(0x60a5fa);
  });
});
