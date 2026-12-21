# Contributing to @zetamat-ai/matsci-plot-kit

[English](./CONTRIBUTING.md) | [中文](./CONTRIBUTING.zh-CN.md)

Thank you for your interest in contributing to `@zetamat-ai/matsci-plot-kit`! We warmly welcome **Stars**, **Issues**, and **Pull Requests** from the community.

## Ways to Contribute

- **Star the repository** on GitHub to help more researchers and developers discover the project.
- **Report bugs or request features** by opening a [GitHub Issue](https://github.com/ZetaMat-AI/matsci-plot-kit/issues).
- **Submit Pull Requests** for bug fixes, new chart capabilities, data adapters, performance optimizations, tests, documentation, accessibility, or i18n.

## Development Setup

Prerequisites:

- Node.js `^20.19.0` or `^22.12.0`
- `pnpm` (`11.x`, managed via `packageManager` / Corepack)

Clone and install dependencies:

```bash
git clone https://github.com/ZetaMat-AI/matsci-plot-kit.git
cd matsci-plot-kit
pnpm install
```

Useful commands during development:

```bash
pnpm storybook        # Start local Storybook 11 preview (port 6008)
pnpm exec vp check    # Run Oxfmt formatting check + Oxlint
pnpm typecheck        # Run TypeScript strict type checking
pnpm test             # Run Vitest 5 unit & schema contract tests
pnpm build            # Build production ESM bundles, .d.ts, CSS & root AI assets
pnpm check:isolation  # Verify transitive ESM engine isolation across all subpaths
pnpm publint          # Validate package.json exports & publish artifacts
pnpm benchmark        # Run high-density geometry/batching & 30-round Three.js disposal benchmark
pnpm check            # Run vp check + test + build + check:isolation
```

## Architecture Guardrails

Before submitting a PR, please ensure your changes respect these core engineering rules (also documented in [AGENTS.md](./AGENTS.md)):

1. **Zero Heavy UI Dependencies**: Do not add `antd`, `@lobehub/ui`, `tailwindcss`, `recharts`, `react-plotly.js`, or `lucide-react`. Built-in UI primitives use `@base-ui/react`, inline SVGs, and scoped CSS (`:where(.mpk-theme, .mpk-root)`).
2. **Strict Subpath Engine Isolation**:
   - `./plotly`, `./electronic`, `./phonon`, `./mechanical`, `./optical`, and `./phase-diagram/2d` must never import `three`.
   - `./three` and `./phase-diagram/3d` must never import `plotly.js`.
   - `./core`, `./schemas`, and `./adapters` must never import `react` or `react-dom`.
3. **Canonical Schemas + Pure Adapters**: Chart components accept canonical schemas from `src/schemas/*` only; backend/file/pymatgen/tensor conversions belong strictly in `src/adapters/*`.
4. **Customizable Theme Tokens & i18n**: Resolve all colors from `MatsciPlotThemeTokens` (`--mpk-*`) and all UI strings from `MatsciPlotMessages` via `useMatsciPlot()`. Do not hardcode locale-specific strings or force opinionated light/dark themes.
5. **AI-Agent Extraction Markers**: Preserve `// @agent-extract-start:<id>` and `// @agent-extract-end:<id>` markers so `pnpm build` keeps `llms.txt`, `llms-full.txt`, and `schemas/*.schema.json` synchronized with source types.

## Pull Request Guidelines

1. **Discuss major changes first**: For breaking changes, new public chart domains, or schema changes, please open an issue before implementing.
2. **Keep PRs focused and atomic**: Group related edits into clean, revertable commits.
3. **Add or update tests**: Include Vitest tests for bug fixes, adapters, schemas, and new interactions.
4. **Pass all checks before pushing**: Ensure `pnpm check`, `pnpm typecheck`, and `pnpm publint` pass with zero warnings or errors.
5. **Use Conventional Commits**: e.g. `feat(phase-diagram): ...`, `fix(optical): ...`, `perf(three): ...`, `docs: ...`.

## Code of Conduct

Be respectful, constructive, and welcoming in all discussions, issues, and pull request reviews.

## License

By contributing, you agree that your contributions will be licensed under the [MIT + NO CLAUDE License (MITNC-1.0)](./LICENSE).
