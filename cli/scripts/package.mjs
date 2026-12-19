// Builds the npm package of the `lore` command, @leonardfreitas/lore, in dist/package/, and packs it into
// dist/lore.tgz. dist/ sits outside every package of the workspace, whose tools would read the templates as their own.
// Node runs TypeScript only outside node_modules, so the CLI and the engine are compiled to JavaScript, in the layout
// of the repository, beside the files the engine reads: the templates, the knowledge base, the release notes, and the
// script `lore company verify` runs on each project it generates. Published by .github/workflows/publish.yml when a
// release is tagged; the CI installs the tarball it builds to prove it.
//
//   node cli/scripts/package.mjs     prints the tarball's path
import { execFileSync, execSync } from 'node:child_process'
import { copyFileSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { basename, dirname, join, resolve } from 'node:path'

const NAME = '@leonardfreitas/lore'
const root = resolve(import.meta.dirname, '..', '..')
const dist = join(root, 'dist')
const out = join(dist, 'package')
const read = (path) => JSON.parse(readFileSync(join(root, path), 'utf8'))
const lore = read('package.json')

rmSync(dist, { recursive: true, force: true })

// The CLI and the engine, as JavaScript, at cli/src/ and engine/src/: the engine finds Lore's root two levels up.
execFileSync(
  process.execPath,
  [
    join(root, 'node_modules', 'typescript', 'bin', 'tsc'),
    '--project',
    join(root, 'cli', 'tsconfig.package.json'),
  ],
  // Its errors on stderr, so stdout carries only the tarball's path.
  { cwd: root, stdio: ['ignore', 2, 2] },
)

// What Git tracks of the files the engine reads: never a template's node_modules.
const files = execFileSync(
  'git',
  [
    'ls-files',
    '--',
    'templates',
    '.lore-templates',
    'docs/upgrading.md',
    'cli/scripts/verify.mjs',
    'LICENSE',
    'README.md',
  ],
  { cwd: root, encoding: 'utf8' },
)
  .split('\n')
  .filter(Boolean)

for (const file of files) {
  mkdirSync(dirname(join(out, file)), { recursive: true })
  // npm leaves every .gitignore out of a tarball, so a template's travels as `gitignore`, which the engine renames
  // back when it copies the template (PACKAGED_AS in engine/src/compose.ts).
  const target = basename(file) === '.gitignore' ? join(dirname(file), 'gitignore') : file
  copyFileSync(join(root, file), join(out, target))
}

const dependencies = {
  ...read('engine/package.json').dependencies,
  ...read('cli/package.json').dependencies,
}

writeFileSync(
  join(out, 'package.json'),
  `${JSON.stringify(
    {
      name: NAME,
      version: lore.version,
      description:
        "Starts TypeScript projects from a company's rules, and keeps those rules in a repository of its own.",
      license: lore.license,
      repository: { type: 'git', url: 'git+https://github.com/leonardfreitas/lore.git' },
      homepage: 'https://github.com/leonardfreitas/lore#readme',
      type: 'module',
      bin: { lore: 'cli/src/cli.js' },
      engines: { node: '>=22.23.4' },
      dependencies,
    },
    null,
    2,
  )}\n`,
)

// One command line, through the shell: npm is a .cmd file on Windows, which Node starts only through one, and warns
// when given arguments apart there.
const tarball = execSync(`npm pack --silent --pack-destination "${dist}"`, {
  cwd: out,
  encoding: 'utf8',
})
  .trim()
  .split('\n')
  .at(-1)

// A fixed name, so the CI finds it whatever the version.
const packed = join(dist, 'lore.tgz')
renameSync(join(dist, tarball), packed)
console.log(packed)
