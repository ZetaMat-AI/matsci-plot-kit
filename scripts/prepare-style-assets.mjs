import { rm } from 'node:fs/promises';
import path from 'node:path';

const distDir = path.join(process.cwd(), 'dist');

// Remove the dummy JS entry emitted alongside dist/style.css by the CSS pack pass.
await rm(path.join(distDir, 'style.js'), { force: true });
