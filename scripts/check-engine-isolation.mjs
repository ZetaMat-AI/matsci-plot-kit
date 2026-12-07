import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const distDir = path.resolve(__dirname, '../dist');

const NO_THREE_ENTRIES = [
  'schemas.js',
  'adapters.js',
  'plotly.js',
  'electronic.js',
  'phonon.js',
  'mechanical.js',
  'optical.js',
  'phase-diagram-2d.js',
];

const NO_PLOTLY_ENTRIES = ['schemas.js', 'adapters.js', 'three.js', 'phase-diagram-3d.js'];

const NO_REACT_ENTRIES = ['core.js', 'schemas.js', 'adapters.js'];

function collectReachableFiles(entryName) {
  const visited = new Set();
  const queue = [entryName];

  while (queue.length > 0) {
    const rel = queue.shift();
    if (!rel || visited.has(rel)) continue;
    const abs = path.join(distDir, rel);
    if (!fs.existsSync(abs)) continue;
    visited.add(rel);
    const code = fs.readFileSync(abs, 'utf8');
    // Match static (`import/export ... from "..."`) & dynamic (`import("...")`) relative JS specifiers
    const matches = code.matchAll(/(?:from\s*["']|import\s*\(\s*["'])(\.\.?\/[^"']+\.js)["']/g);
    const dir = path.posix.dirname(rel);
    for (const m of matches) {
      const target = path.posix.normalize(path.posix.join(dir, m[1]));
      if (!visited.has(target)) {
        queue.push(target);
      }
    }
  }
  return [...visited];
}

function checkForbiddenImport(entry, forbiddenPattern, label) {
  const files = collectReachableFiles(entry);
  if (files.length === 0) {
    throw new Error(`Missing dist entry: ${entry}`);
  }
  const violations = [];
  for (const file of files) {
    const code = fs.readFileSync(path.join(distDir, file), 'utf8');
    if (forbiddenPattern.test(code)) {
      violations.push(file);
    }
  }
  if (violations.length > 0) {
    throw new Error(
      `Engine isolation violation: ${entry} pulls in ${label} via: ${violations.join(', ')}`,
    );
  }
  return files.length;
}

const THREE_IMPORT_RE =
  /(?:from\s*["']three(?:\/[^"']*)?["']|import\s*\(\s*["']three(?:\/[^"']*)?["'])/;
const PLOTLY_IMPORT_RE =
  /(?:from\s*["']plotly\.js(?:\/[^"']*)?["']|import\s*\(\s*["']plotly\.js(?:\/[^"']*)?["'])/;
const REACT_IMPORT_RE =
  /(?:from\s*["']react(?:-dom)?(?:\/[^"']*)?["']|import\s*\(\s*["']react(?:-dom)?(?:\/[^"']*)?["'])/;

for (const entry of NO_THREE_ENTRIES) {
  checkForbiddenImport(entry, THREE_IMPORT_RE, 'three');
}
for (const entry of NO_PLOTLY_ENTRIES) {
  checkForbiddenImport(entry, PLOTLY_IMPORT_RE, 'plotly.js');
}
for (const entry of NO_REACT_ENTRIES) {
  checkForbiddenImport(entry, REACT_IMPORT_RE, 'react');
}

// Domain & bundle hygiene checks: prevent cross-domain module leakage and extraneous demo/schema bloat
const DOMAIN_FORBIDDEN_FILES = [
  {
    entry: 'phonon.js',
    forbidden: [/^charts\/electronic\//, /^schemas\/jsonSchemas\.js$/],
  },
  {
    entry: 'electronic.js',
    forbidden: [/^charts\/phonon\//, /^schemas\/jsonSchemas\.js$/],
  },
  {
    entry: 'mechanical.js',
    forbidden: [/^schemas\/optical\.js$/, /^schemas\/phonon\.js$/, /^schemas\/jsonSchemas\.js$/],
  },
  {
    entry: 'optical.js',
    forbidden: [/^sync\/EnergyRangeSyncProvider\.js$/, /^schemas\/jsonSchemas\.js$/],
  },
  {
    entry: 'phase-diagram-2d.js',
    forbidden: [
      /^schemas\/optical\.js$/,
      /^schemas\/phonon\.js$/,
      /^sync\/EnergyRangeSyncProvider\.js$/,
      /^schemas\/jsonSchemas\.js$/,
    ],
  },
  {
    entry: 'phase-diagram-3d.js',
    forbidden: [
      /^schemas\/optical\.js$/,
      /^schemas\/phonon\.js$/,
      /^sync\/EnergyRangeSyncProvider\.js$/,
      /^schemas\/jsonSchemas\.js$/,
    ],
  },
];

for (const { entry, forbidden } of DOMAIN_FORBIDDEN_FILES) {
  const files = collectReachableFiles(entry);
  for (const file of files) {
    if (forbidden.some((re) => re.test(file)) || /^(?:demo|stories)\//.test(file)) {
      throw new Error(`Domain isolation violation: ${entry} unexpectedly pulls in ${file}`);
    }
  }
}

console.log(
  `Engine & domain isolation PASS: checked ${NO_THREE_ENTRIES.length} non-Three entries, ${NO_PLOTLY_ENTRIES.length} non-Plotly entries, ${NO_REACT_ENTRIES.length} zero-React entries, and ${DOMAIN_FORBIDDEN_FILES.length} domain subpaths.`,
);
