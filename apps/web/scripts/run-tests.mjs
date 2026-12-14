import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import esbuild from 'esbuild';

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const webRoot = path.resolve(scriptDir, '..');
const testsDir = path.join(webRoot, 'tests');
const outDir = path.join(webRoot, 'dist', 'test');

const entries = fs
  .readdirSync(testsDir)
  .filter((name) => name.endsWith('.test.ts'))
  .map((name) => path.join(testsDir, name));

if (entries.length === 0) {
  console.log('No frontend unit test files found.');
  process.exit(0);
}

fs.rmSync(outDir, { recursive: true, force: true });
fs.mkdirSync(outDir, { recursive: true });

const builtFiles = [];
for (const entry of entries) {
  const outfile = path.join(outDir, `${path.basename(entry, '.ts')}.mjs`);
  await esbuild.build({
    entryPoints: [entry],
    bundle: true,
    platform: 'node',
    format: 'esm',
    target: 'node20',
    outfile,
    tsconfig: path.join(webRoot, 'tsconfig.test.json'),
    external: ['node:*'],
  });
  builtFiles.push(outfile);
}

execFileSync(process.execPath, ['--test', ...builtFiles], { stdio: 'inherit' });
