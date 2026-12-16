import { mkdirSync, mkdtempSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import { synthSnapshot } from 'projen/lib/util/synth';
import { TypeScriptProject } from '../src';

test('default snapshot', () => {
  const project = new TypeScriptProject({
    authorName: 'Test Author',
    repo: 'mrgrain/test',
    release: true,
  });

  expect(synthSnapshot(project)).toMatchSnapshot();
});

test('can set dependency with version constraint', () => {
  const project = new TypeScriptProject({
    authorName: 'Test Author',
    repo: 'mrgrain/test',
    release: true,
    devDeps: ['jest@27'],
  });

  expect(synthSnapshot(project)).toMatchSnapshot();
});

test('can set custom workflow version', () => {
  const project = new TypeScriptProject({
    authorName: 'Test Author',
    repo: 'mrgrain/test',
    workflowNodeVersion: 'lts/-1',
  });

  expect(synthSnapshot(project)['.github/workflows/build.yml']).toContain('lts/-1');
});

test('does not have a projen peer dep', () => {
  const project = new TypeScriptProject({
    authorName: 'Test Author',
    repo: 'mrgrain/test',
  });

  expect(synthSnapshot(project)['package.json'].peerDependencies?.projen).toBeUndefined();
});

test('auto-approves dependabot PRs', () => {
  const project = new TypeScriptProject({
    authorName: 'Test Author',
    repo: 'mrgrain/test',
  });

  expect(synthSnapshot(project)['.github/workflows/auto-approve.yml']).toContain("github.event.pull_request.user.login == 'dependabot[bot]'");
});

test('only exports the entrypoint', () => {
  const project = new TypeScriptProject({
    authorName: 'Test Author',
    repo: 'mrgrain/test',
  });

  expect(synthSnapshot(project)['package.json'].exports).toEqual({
    '.': { types: './lib/index.d.ts', default: './lib/index.js' },
    './package.json': './package.json',
  });
});

test('exports submodules', () => {
  const outdir = mkdtempSync(join(tmpdir(), 'mrpj-'));
  for (const dir of ['features', 'features/nested', 'private', 'internal', '_hidden', 'features/_hidden']) {
    mkdirSync(join(outdir, 'src', dir), { recursive: true });
    writeFileSync(join(outdir, 'src', dir, 'index.ts'), '');
  }
  mkdirSync(join(outdir, 'src', 'utils'));

  const project = new TypeScriptProject({
    authorName: 'Test Author',
    repo: 'mrgrain/test',
    outdir,
  });

  expect(Object.keys(synthSnapshot(project)['package.json'].exports)).toEqual([
    '.',
    './features',
    './features/nested',
    './package.json',
  ]);
});

test('can turn off submodule exports', () => {
  const outdir = mkdtempSync(join(tmpdir(), 'mrpj-'));
  mkdirSync(join(outdir, 'src', 'features'), { recursive: true });
  writeFileSync(join(outdir, 'src', 'features', 'index.ts'), '');

  const project = new TypeScriptProject({
    authorName: 'Test Author',
    repo: 'mrgrain/test',
    outdir,
    exportSubmodules: false,
  });

  expect(synthSnapshot(project)['package.json'].exports).not.toHaveProperty(['./features']);
});

test('can turn off the export map', () => {
  const project = new TypeScriptProject({
    authorName: 'Test Author',
    repo: 'mrgrain/test',
    exportMap: false,
  });

  expect(synthSnapshot(project)['package.json'].exports).toBeUndefined();
});

test('can add additional exports', () => {
  const project = new TypeScriptProject({
    authorName: 'Test Author',
    repo: 'mrgrain/test',
    additionalExports: { './cli': './lib/cli.js' },
  });

  expect(synthSnapshot(project)['package.json'].exports).toHaveProperty(['./cli'], './lib/cli.js');
});

test('formats code with eslint in VS Code', () => {
  const files = synthSnapshot(new TypeScriptProject({
    authorName: 'Test Author',
    repo: 'mrgrain/test',
  }));

  expect(files['.vscode/extensions.json'].recommendations).toEqual(['dbaeumer.vscode-eslint', 'orta.vscode-jest']);
  expect(files['.vscode/settings.json']['[typescript]']['editor.defaultFormatter']).toBe('dbaeumer.vscode-eslint');
});

test('can turn off VS Code settings', () => {
  const files = synthSnapshot(new TypeScriptProject({
    authorName: 'Test Author',
    repo: 'mrgrain/test',
    vscode: false,
  }));

  expect(files).not.toHaveProperty(['.vscode/settings.json']);
});

test('does not allow console output outside of tests and projen scripts', () => {
  const project = new TypeScriptProject({
    authorName: 'Test Author',
    repo: 'mrgrain/test',
  });

  const eslint = synthSnapshot(project)['.eslintrc.json'];
  expect(eslint.rules['no-console']).toBe('error');
  expect(eslint.overrides).toContainEqual({
    files: ['test/**', 'projenrc/**', '.projenrc.ts'],
    rules: { 'no-console': 'off' },
  });
});
