import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const cwd = process.cwd();
const pkg = JSON.parse(fs.readFileSync(path.join(cwd, 'package.json'), 'utf8'));
const readmeEn = fs.existsSync(path.join(cwd, 'README.md'))
  ? fs.readFileSync(path.join(cwd, 'README.md'), 'utf8')
  : '';
const changelog = fs.existsSync(path.join(cwd, 'CHANGELOG.md'))
  ? fs.readFileSync(path.join(cwd, 'CHANGELOG.md'), 'utf8')
  : '';

const SITE_BASE = 'https://zetamat-ai.github.io/matsci-plot-kit';
const REPO_URL = 'https://github.com/ZetaMat-AI/matsci-plot-kit';
const NPM_URL = `https://www.npmjs.com/package/${pkg.name}`;

const args = process.argv.slice(2);
const syncRoot = args.includes('--sync-root');
const outIndex = args.indexOf('--out');
const outDir = outIndex !== -1 && args[outIndex + 1] ? path.resolve(cwd, args[outIndex + 1]) : null;

const distSchemasPath = path.join(cwd, 'dist', 'schemas.js');
if (!fs.existsSync(distSchemasPath)) {
  throw new Error(
    `Missing built schema module at ${distSchemasPath}. Run "vp pack" before generating agent assets.`,
  );
}

const { buildAllJsonSchemas } = await import(pathToFileURL(distSchemasPath).href);
const { domains, bundle } = buildAllJsonSchemas(`${SITE_BASE}/schemas`);

const llmsTxt = buildLlmsTxt();
const llmsFullTxt = buildLlmsFullTxt();
const rssXml = buildRssXml();

if (syncRoot || !outDir) {
  const rootSchemasDir = path.join(cwd, 'schemas');
  fs.mkdirSync(rootSchemasDir, { recursive: true });
  fs.writeFileSync(path.join(cwd, 'llms.txt'), llmsTxt, 'utf8');
  for (const [domain, schema] of Object.entries(domains)) {
    fs.writeFileSync(
      path.join(rootSchemasDir, `${domain}.schema.json`),
      `${JSON.stringify(schema, null, 2)}\n`,
      'utf8',
    );
  }
  fs.writeFileSync(
    path.join(rootSchemasDir, 'all.schema.json'),
    `${JSON.stringify(bundle, null, 2)}\n`,
    'utf8',
  );
  console.log('Generated root agent assets: llms.txt, schemas/*.schema.json');
}

if (outDir) {
  const siteSchemasDir = path.join(outDir, 'schemas');
  fs.mkdirSync(siteSchemasDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, 'llms.txt'), llmsTxt, 'utf8');
  fs.writeFileSync(path.join(outDir, 'llms-full.txt'), llmsFullTxt, 'utf8');
  fs.writeFileSync(path.join(outDir, 'rss.xml'), rssXml, 'utf8');
  fs.writeFileSync(path.join(outDir, 'robots.txt'), 'User-agent: *\nAllow: /\n', 'utf8');
  const skillSrc = path.join(cwd, 'skills', 'matsci-plot-kit', 'SKILL.md');
  if (fs.existsSync(skillSrc)) {
    fs.copyFileSync(skillSrc, path.join(outDir, 'SKILL.md'));
  }
  for (const [domain, schema] of Object.entries(domains)) {
    fs.writeFileSync(
      path.join(siteSchemasDir, `${domain}.schema.json`),
      `${JSON.stringify(schema, null, 2)}\n`,
      'utf8',
    );
  }
  fs.writeFileSync(
    path.join(siteSchemasDir, 'all.schema.json'),
    `${JSON.stringify(bundle, null, 2)}\n`,
    'utf8',
  );
  console.log(
    `Generated site agent assets in ${path.relative(cwd, outDir)}: llms.txt, llms-full.txt, SKILL.md, robots.txt, rss.xml, schemas/*.schema.json`,
  );
}

function extractMarkedBlock(relPath, markerId) {
  const absPath = path.join(cwd, relPath);
  if (!fs.existsSync(absPath)) {
    throw new Error(`Missing source file for agent extract "${markerId}": ${relPath}`);
  }
  const source = fs.readFileSync(absPath, 'utf8');
  const startToken = `// @agent-extract-start:${markerId}`;
  const endToken = `// @agent-extract-end:${markerId}`;
  const startIdx = source.indexOf(startToken);
  const endIdx = source.indexOf(endToken);
  if (startIdx === -1 || endIdx === -1 || endIdx <= startIdx) {
    throw new Error(`Missing or malformed markers for "${markerId}" in ${relPath}`);
  }
  return source.slice(startIdx + startToken.length, endIdx).trim();
}

function buildLlmsTxt() {
  return `# ${pkg.name}

> High-performance React 19 scientific visualization toolkit for materials science built on Plotly.js and Three.js (v${pkg.version}, MIT + NO CLAUDE License (MITNC-1.0)). Covers electronic band/DOS, phonon dispersion/DOS, mechanical 2D polar anisotropy, linear optical absorption & anisotropy, and binary/ternary/quaternary phase diagrams with built-in en/zh-CN i18n, fully customizable theme tokens & CSS variables, and canonical JSON Schemas.

## Install

\`\`\`bash
pnpm add ${pkg.name}
# Install only the rendering peer(s) you use:
pnpm add plotly.js
pnpm add three
\`\`\`

Peer dependencies: \`react >=19 <20\`, \`react-dom >=19 <20\`, optional \`plotly.js >=2.20.0 <5.0.0\`, optional \`three >=0.152.0 <0.195.0\`.

## Subpath Exports

- \`${pkg.name}\`: Full package root export
- \`${pkg.name}/core\`: Framework-agnostic schemas, theme tokens, i18n, Plotly loader, and \`ThreeSceneEngine\`
- \`${pkg.name}/plotly\`: React 19 native \`PlotlyHost\` (no \`react-plotly.js\`, no Three.js)
- \`${pkg.name}/three\`: React 19 native \`ThreeHost\` and \`ThreeSceneEngine\` (no Plotly)
- \`${pkg.name}/schemas\`: Canonical TypeScript types, runtime validators, and JSON Schema builders
- \`${pkg.name}/electronic\`: \`BandStructureChart\`, \`DensityOfStatesChart\`, \`BandDosChart\`, \`EnergyRangeSyncProvider\` (Plotly only, zero Three.js)
- \`${pkg.name}/phonon\`: \`PhononBandChart\`, \`PhononDosChart\`, \`PhononBandDosChart\`, \`EnergyRangeSyncProvider\` (Plotly only, zero Three.js)
- \`${pkg.name}/mechanical\`: \`MechanicalPolarChart\`, \`YoungsModulusChart\`, \`PoissonsRatioChart\`, \`ShearModulusChart\`, \`MechanicalPolarGroup\`, \`MechanicalAngleSyncProvider\` (Plotly \`scatterpolar\`, zero Three.js)
- \`${pkg.name}/optical\`: \`AbsorptionSpectrumChart\`, \`OpticalAnisotropyChart\`, \`OpticalSpectrumGroup\`, \`OpticalSyncProvider\` (Plotly only, zero Three.js)
- \`${pkg.name}/phase-diagram\`: Unified auto-dispatching \`PhaseDiagram\` (Binary 2D, Ternary 3D <-> 2D Flat, Quaternary 3D), plus \`BinaryPhaseDiagram\`, \`TernaryPhaseDiagram2D\`, \`TernaryPhaseDiagram3D\`, \`QuaternaryPhaseDiagram3D\`, \`PhaseDiagramSyncProvider\`
- \`${pkg.name}/phase-diagram/2d\`: \`BinaryPhaseDiagram\`, \`TernaryPhaseDiagram2D\`, \`PhaseDiagramSyncProvider\` (Plotly only, zero Three.js)
- \`${pkg.name}/phase-diagram/3d\`: \`TernaryPhaseDiagram3D\`, \`QuaternaryPhaseDiagram3D\`, \`PhaseDiagram3DScene\`, \`PhaseDiagramSyncProvider\` (Three.js only, zero Plotly)
- \`${pkg.name}/adapters\`: Pure conversion utilities (\`adaptBandStructure\`, \`adaptDensityOfStates\`, \`adaptPhononDispersion\`, \`adaptPhononDos\`, \`adaptMechanicalPolar\`, \`adaptOpticalSpectrum\`, \`adaptPhaseDiagramPlot\`, \`deriveMechanicalPolarFromStiffness2D\`, \`computeBinaryLowerConvexHull\`, \`energyEvToWavelengthNm\`)
- \`${pkg.name}/style.css\`: Scoped zero-specificity stylesheet (\`:where(.mpk-theme, .mpk-root)\`)
- \`${pkg.name}/llms.txt\`: This concise LLM guide
- \`${pkg.name}/SKILL.md\`: Consumer AI-agent integration skill
- \`${pkg.name}/schemas/all.schema.json\`: Combined JSON Schema Draft 2020-12 catalog

## Minimal Provider Example

\`\`\`tsx
import { MatsciPlotProvider } from '${pkg.name}';
import '${pkg.name}/style.css';

export function App({ children }: { children: React.ReactNode }) {
  return (
    <MatsciPlotProvider
      locale="zh-CN"
      theme={{ primary: '#0f766e', bandPrimary: '#0f766e', plotBackground: '#f4f7f9' }}
    >
      {children}
    </MatsciPlotProvider>
  );
}
\`\`\`

## AI Agent & Machine-Readable Resources

- [Full LLM Context (llms-full.txt)](${SITE_BASE}/llms-full.txt): Complete TypeScript interfaces, Sync Providers, canonical data schemas, theming, i18n, and README in a single file
- [Consumer Agent Skill (SKILL.md)](${SITE_BASE}/SKILL.md): Concise integration playbook for coding agents
- [Combined Data Schema (all.schema.json)](${SITE_BASE}/schemas/all.schema.json): JSON Schema Draft 2020-12 catalog for all chart domains
- [Electronic Schema](${SITE_BASE}/schemas/electronic.schema.json)
- [Phonon Schema](${SITE_BASE}/schemas/phonon.schema.json)
- [Mechanical Schema](${SITE_BASE}/schemas/mechanical.schema.json)
- [Optical Schema](${SITE_BASE}/schemas/optical.schema.json)
- [Phase Diagram Schema](${SITE_BASE}/schemas/phase-diagram.schema.json)
- [Release Feed (rss.xml)](${SITE_BASE}/rss.xml)

## Interactive Storybook Demos

- [Electronic Band Structure + DOS](${SITE_BASE}/?path=/story/electronic-band-structure-dos--coupled-band-and-dos): Coupled single-canvas Band+DOS, spin-polarized bands, and linked independent panels
- [Phonon Dispersion + DOS](${SITE_BASE}/?path=/story/phonon-dispersion-dos--coupled-phonon-band-and-dos): Coupled phonon band/DOS and synced \`THz <-> cm⁻¹\` unit toggle
- [2D Mechanical Polar Anisotropy](${SITE_BASE}/?path=/story/mechanical-2d-polar-anisotropy--synced-three-panel-group): Young's modulus, auxetic Poisson's ratio, shear modulus, and $C_{ij}$ stiffness derivation
- [Linear Optical Absorption & Anisotropy](${SITE_BASE}/?path=/story/optical-absorption-anisotropy--synced-optical-group): Synced \`eV <-> nm\` unit toggle, box zoom, and dynamic visible Y-rescaling
- [Binary, Ternary & Quaternary Phase Diagrams](${SITE_BASE}/?path=/story/phase-diagram-binary-ternary-quaternary--unified-ternary-with-synced-table): Binary 2D (\`scattergl\`), Ternary 2D/3D prism, Quaternary 3D multi-color tetrahedron, and bidirectional synced candidate table

## Links

- [GitHub Repository](${REPO_URL})
- [npm Package](${NPM_URL})
- [Companion Package: @zetamat-ai/matsci-crystal-viewer-kit](https://github.com/ZetaMat-AI/matsci-crystal-viewer-kit)
- [Companion Package: @zetamat-ai/matsci-search-periodic-kit](https://github.com/ZetaMat-AI/matsci-search-periodic-kit)
`;
}

function buildLlmsFullTxt() {
  const blocks = [
    ['Provider Props', extractMarkedBlock('src/provider/types.ts', 'provider-props')],
    ['Theme Tokens', extractMarkedBlock('src/theme/types.ts', 'theme-types')],
    ['i18n Messages', extractMarkedBlock('src/i18n/types.ts', 'i18n-types')],
    ['Electronic Schema', extractMarkedBlock('src/schemas/electronic.ts', 'electronic-schema')],
    ['Phonon Schema', extractMarkedBlock('src/schemas/phonon.ts', 'phonon-schema')],
    ['Mechanical Schema', extractMarkedBlock('src/schemas/mechanical.ts', 'mechanical-schema')],
    ['Optical Schema', extractMarkedBlock('src/schemas/optical.ts', 'optical-schema')],
    [
      'Phase Diagram Schema',
      extractMarkedBlock('src/schemas/phaseDiagram.ts', 'phase-diagram-schema'),
    ],
    [
      'BandStructureChart Props',
      extractMarkedBlock('src/charts/electronic/BandStructureChart.tsx', 'band-chart-props'),
    ],
    [
      'DensityOfStatesChart Props',
      extractMarkedBlock('src/charts/electronic/DensityOfStatesChart.tsx', 'dos-chart-props'),
    ],
    [
      'BandDosChart Props',
      extractMarkedBlock('src/charts/electronic/BandDosChart.tsx', 'band-dos-chart-props'),
    ],
    [
      'PhononBandChart Props',
      extractMarkedBlock('src/charts/phonon/PhononBandChart.tsx', 'phonon-band-chart-props'),
    ],
    [
      'PhononDosChart Props',
      extractMarkedBlock('src/charts/phonon/PhononDosChart.tsx', 'phonon-dos-chart-props'),
    ],
    [
      'PhononBandDosChart Props',
      extractMarkedBlock('src/charts/phonon/PhononBandDosChart.tsx', 'phonon-band-dos-chart-props'),
    ],
    [
      'MechanicalPolarChart Props',
      extractMarkedBlock(
        'src/charts/mechanical/MechanicalPolarChart.tsx',
        'mechanical-chart-props',
      ),
    ],
    [
      'OpticalSingleChart Props',
      extractMarkedBlock('src/charts/optical/OpticalCharts.tsx', 'optical-chart-props'),
    ],
    [
      'BinaryPhaseDiagram Props',
      extractMarkedBlock(
        'src/charts/phase-diagram/2d/BinaryPhaseDiagram.tsx',
        'binary-phase-props',
      ),
    ],
    [
      'TernaryPhaseDiagram2D Props',
      extractMarkedBlock(
        'src/charts/phase-diagram/2d/TernaryPhaseDiagram2D.tsx',
        'ternary-2d-phase-props',
      ),
    ],
    [
      'TernaryPhaseDiagram3D & QuaternaryPhaseDiagram3D Props',
      extractMarkedBlock('src/charts/phase-diagram/3d/PhaseDiagram3DView.tsx', 'phase-3d-props'),
    ],
    [
      'Unified PhaseDiagram Props',
      extractMarkedBlock('src/charts/phase-diagram/PhaseDiagram.tsx', 'unified-phase-props'),
    ],
    [
      'EnergyRangeSyncProvider Types',
      extractMarkedBlock('src/sync/EnergyRangeSyncProvider.tsx', 'energy-sync-types'),
    ],
    [
      'OpticalSyncProvider Types',
      extractMarkedBlock('src/sync/OpticalSyncProvider.tsx', 'optical-sync-types'),
    ],
    [
      'MechanicalAngleSyncProvider Types',
      extractMarkedBlock('src/sync/MechanicalAngleSyncProvider.tsx', 'mechanical-sync-types'),
    ],
    [
      'PhaseDiagramSyncProvider Types',
      extractMarkedBlock('src/sync/PhaseDiagramSyncProvider.tsx', 'phase-sync-types'),
    ],
    [
      'PlotlyHost Props & Handle',
      extractMarkedBlock('src/core/plotly/types.ts', 'plotly-host-types'),
    ],
    [
      'ThreeHost Props & Handle',
      extractMarkedBlock('src/core/three/ThreeHost.tsx', 'three-host-types'),
    ],
  ];

  const extractedSection = blocks
    .map(([title, code]) => `## ${title}\n\n\`\`\`ts\n${code}\n\`\`\``)
    .join('\n\n');

  return `${buildLlmsTxt()}

---

# Core TypeScript Interfaces & Canonical Schemas

${extractedSection}

---

# Full Documentation (README.md)

${readmeEn.trim()}

---

# Recent Changelog

${changelog.trim().slice(0, 6000)}
`;
}

function buildRssXml() {
  const entries = parseChangelogEntries(changelog);
  const lastBuildDate = entries[0]?.pubDate ?? new Date().toUTCString();
  const itemsXml = entries
    .map(
      (entry) => `    <item>
      <title>${escapeXml(`${pkg.name} v${entry.version}`)}</title>
      <link>${escapeXml(`${REPO_URL}/releases/tag/v${entry.version}`)}</link>
      <guid isPermaLink="false">${escapeXml(`${pkg.name}@${entry.version}`)}</guid>
      <pubDate>${escapeXml(entry.pubDate)}</pubDate>
      <description>${escapeXml(entry.summary)}</description>
    </item>`,
    )
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${escapeXml(`${pkg.name} Releases`)}</title>
    <link>${escapeXml(SITE_BASE)}/</link>
    <atom:link href="${escapeXml(`${SITE_BASE}/rss.xml`)}" rel="self" type="application/rss+xml" />
    <description>${escapeXml(pkg.description)}</description>
    <language>en</language>
    <lastBuildDate>${escapeXml(lastBuildDate)}</lastBuildDate>
${itemsXml}
  </channel>
</rss>
`;
}

function parseChangelogEntries(markdown) {
  const entries = [];
  const sections = markdown.split(/^##\s+/m).slice(1);
  for (const section of sections) {
    const firstNewline = section.indexOf('\n');
    if (firstNewline === -1) continue;
    const header = section.slice(0, firstNewline).trim();
    const match = /^([^\s]+)\s+-\s+(\d{4}-\d{2}-\d{2})$/.exec(header);
    if (!match) continue;
    const [, version, dateStr] = match;
    const bodyLines = section
      .slice(firstNewline + 1)
      .split('\n')
      .map((line) => line.trim())
      .filter((line) => line.startsWith('- '))
      .map((line) => line.slice(2).trim());
    const date = new Date(`${dateStr}T00:00:00Z`);
    entries.push({
      version,
      pubDate: Number.isNaN(date.getTime()) ? new Date().toUTCString() : date.toUTCString(),
      summary: bodyLines.join(' | ') || `Release ${pkg.name} v${version}`,
    });
  }
  return entries.slice(0, 30);
}

function escapeXml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
}
