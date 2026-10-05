import { execFileSync } from 'node:child_process'
import { mkdirSync, readdirSync, writeFileSync } from 'node:fs'

mkdirSync('.cache/tests', { recursive: true })
execFileSync(
  process.execPath,
  [
    'node_modules/typescript/bin/tsc',
    '--ignoreConfig',
    '--target',
    'es2023',
    '--module',
    'commonjs',
    '--moduleResolution',
    'node',
    '--ignoreDeprecations',
    '6.0',
    '--strict',
    '--skipLibCheck',
    '--outDir',
    '.cache/tests',
    'src/types.ts',
    'src/scoring.ts',
    'src/sessions.ts',
    'src/storage.ts',
  ],
  { stdio: 'inherit' },
)
writeFileSync('.cache/tests/package.json', JSON.stringify({ type: 'commonjs' }))
execFileSync(
  process.execPath,
  [
    '--test',
    ...readdirSync('tests')
      .filter((f) => f.endsWith('.test.cjs'))
      .map((f) => `tests/${f}`),
  ],
  { stdio: 'inherit' },
)
