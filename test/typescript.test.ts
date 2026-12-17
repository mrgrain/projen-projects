import { mkdirSync, mkdtempSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import { ReleasableCommits, Testing } from 'projen';
import { TypeScriptProject, components } from '../src';

test('default snapshot', () => {
  const project = new TypeScriptProject({
    authorName: 'Test Author',
    repo: 'mrgrain/test',
    release: true,
  });

  expect(Testing.snapshot(project).text).toMatchSnapshot();
});

test('can set dependency with version constraint', () => {
  const project = new TypeScriptProject({
    authorName: 'Test Author',
    repo: 'mrgrain/test',
    release: true,
    devDeps: ['jest@27'],
  });

  expect(Testing.snapshot(project).text).toMatchSnapshot();
});

test('can set custom workflow version', () => {
  const project = new TypeScriptProject({
    authorName: 'Test Author',
    repo: 'mrgrain/test',
    workflowNodeVersion: 'lts/-1',
  });

  const setupNode = Testing.snapshot(project).files['.github/workflows/build.yml'].jobs.build.steps.find((step: any) => step.uses?.startsWith('actions/setup-node'));
  expect(setupNode.with['node-version']).toBe(`${components.NodeVersion.specToVersion('lts/-1')}.x`);
});

test('can turn off the Node.js engine version', () => {
  const project = new TypeScriptProject({
    authorName: 'Test Author',
    repo: 'mrgrain/test',
    minNodeVersion: '20.0.0',
    setNodeEngineVersion: false,
  });

  expect(Testing.snapshot(project).files['package.json'].engines?.node).toBeUndefined();
});

test('can release every commit', () => {
  const project = new TypeScriptProject({
    authorName: 'Test Author',
    repo: 'mrgrain/test',
    release: true,
    releasableCommits: ReleasableCommits.everyCommit(),
  });

  expect(Testing.snapshot(project).files['.projen/tasks.json'].tasks['bump:releasable-commits'].steps)
    .toEqual([{ exec: 'git log --oneline $LATEST_TAG..HEAD' }]);
});

test('does not have a projen peer dep', () => {
  const project = new TypeScriptProject({
    authorName: 'Test Author',
    repo: 'mrgrain/test',
  });

  expect(Testing.snapshot(project).files['package.json'].peerDependencies?.projen).toBeUndefined();
});

test('Kodiak approves pull requests from the automation and dependabot, or with a label', () => {
  const project = new TypeScriptProject({
    authorName: 'Test Author',
    repo: 'mrgrain/test',
    automationAppName: 'my-app',
  });

  const { files } = Testing.snapshot(project);
  expect(files['.kodiak.toml'].approve).toEqual({
    auto_approve_usernames: ['my-app', 'dependabot'],
    auto_approve_labels: ['auto-approve'],
  });
  expect(files).not.toHaveProperty(['.github/workflows/auto-approve.yml']);
});

test('creates app tokens with the Client ID', () => {
  const project = new TypeScriptProject({
    authorName: 'Test Author',
    repo: 'mrgrain/test',
    automationAppName: 'my-app',
  });

  const steps = Testing.snapshot(project).files['.github/workflows/upgrade.yml'].jobs.pr.steps;
  expect(steps.find((step: any) => step.id === 'generate_token').with['client-id']).toBe('${{ secrets.PROJEN_APP_CLIENT_ID }}');
  expect(steps.map((step: any) => step.id)).not.toContain('check_github_app_credentials');
});

test('approves pull requests with a workflow without Kodiak', () => {
  const project = new TypeScriptProject({
    authorName: 'Test Author',
    repo: 'mrgrain/test',
    githubOptions: { kodiak: false },
  });

  expect(Testing.snapshot(project).files['.github/workflows/auto-approve.yml'].jobs.approve.if).toContain("github.event.pull_request.user.login == 'dependabot[bot]'");
});

test('only exports the entrypoint', () => {
  const project = new TypeScriptProject({
    authorName: 'Test Author',
    repo: 'mrgrain/test',
  });

  expect(Testing.snapshot(project).files['package.json'].exports).toEqual({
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

  expect(Object.keys(Testing.snapshot(project).files['package.json'].exports)).toEqual([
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

  expect(Testing.snapshot(project).files['package.json'].exports).not.toHaveProperty(['./features']);
});

test('can turn off the export map', () => {
  const project = new TypeScriptProject({
    authorName: 'Test Author',
    repo: 'mrgrain/test',
    exportMap: false,
  });

  expect(Testing.snapshot(project).files['package.json'].exports).toBeUndefined();
});

test('can add additional exports', () => {
  const project = new TypeScriptProject({
    authorName: 'Test Author',
    repo: 'mrgrain/test',
    additionalExports: { './cli': './lib/cli.js' },
  });

  expect(Testing.snapshot(project).files['package.json'].exports).toHaveProperty(['./cli'], './lib/cli.js');
});

test('formats code with eslint in VS Code', () => {
  const { files } = Testing.snapshot(new TypeScriptProject({
    authorName: 'Test Author',
    repo: 'mrgrain/test',
  }));

  expect(files['.vscode/extensions.json'].recommendations).toEqual(['dbaeumer.vscode-eslint', 'orta.vscode-jest']);
  expect(files['.vscode/settings.json']['[typescript]']['editor.defaultFormatter']).toBe('dbaeumer.vscode-eslint');
});

test('can turn off VS Code settings', () => {
  const { files } = Testing.snapshot(new TypeScriptProject({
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

  const eslint = Testing.snapshot(project).files['.eslintrc.json'];
  expect(eslint.rules['no-console']).toBe('error');
  expect(eslint.overrides).toContainEqual({
    files: ['test/**', 'projenrc/**', '.projenrc.ts'],
    rules: { 'no-console': 'off' },
  });
});
