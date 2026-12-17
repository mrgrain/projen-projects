import { Testing } from 'projen';
import { ConstructProject } from '../src';

test('default snapshot', () => {
  const project = new ConstructProject({
    authorName: 'Test Author',
    repo: 'mrgrain/test',
    cdkVersion: '2.1.0',
    release: true,
  });

  expect(Testing.snapshot(project).text).toMatchSnapshot();
});

test('exports the jsii assembly', () => {
  const project = new ConstructProject({
    authorName: 'Test Author',
    repo: 'mrgrain/test',
    cdkVersion: '2.1.0',
  });

  expect(Testing.snapshot(project).files['package.json'].exports).toHaveProperty(['./.jsii'], './.jsii');
});

test('uses an https repository URL, which PyPI accepts', () => {
  const project = new ConstructProject({
    authorName: 'Test Author',
    repo: 'mrgrain/test',
    cdkVersion: '2.1.0',
  });

  expect(Testing.snapshot(project).files['package.json'].repository.url).toBe('https://github.com/mrgrain/test.git');
});

test('compiles code examples in strict mode', () => {
  const project = new ConstructProject({
    authorName: 'Test Author',
    repo: 'mrgrain/test',
    cdkVersion: '2.1.0',
  });

  const files = Testing.snapshot(project).files;
  expect(files['package.json'].jsiiRosetta).toEqual({ strict: true });
  expect(files['.projen/tasks.json'].tasks['post-compile'].steps).toContainEqual({ spawn: 'rosetta' });
});

test('can turn off strict mode for code examples', () => {
  const project = new ConstructProject({
    authorName: 'Test Author',
    repo: 'mrgrain/test',
    cdkVersion: '2.1.0',
    rosettaStrict: false,
  });

  expect(Testing.snapshot(project).files['package.json'].jsiiRosetta).toEqual({ strict: false });
});

test('can add packages for code examples', () => {
  const project = new ConstructProject({
    authorName: 'Test Author',
    repo: 'mrgrain/test',
    cdkVersion: '2.1.0',
    rosettaExampleDependencies: { '@types/node': '^20' },
  });

  expect(Testing.snapshot(project).files['package.json'].jsiiRosetta.exampleDependencies).toEqual({ '@types/node': '^20' });
});

test('publishes to PyPI and NuGet with trusted publishing', () => {
  const project = new ConstructProject({
    authorName: 'Test Author',
    repo: 'mrgrain/test',
    cdkVersion: '2.1.0',
    release: true,
    publishToPypi: { distName: 'mrgrain.test', module: 'mrgrain.test' },
    publishToNuget: { dotNetNamespace: 'Mrgrain.Test', packageId: 'Mrgrain.Test' },
  });

  const release = Testing.snapshot(project).files['.github/workflows/release.yml'];
  expect(release.jobs.release_pypi.steps.at(-1).env.PYPI_TRUSTED_PUBLISHER).toBe('true');
  expect(release.jobs.release_nuget.steps.at(-1).env.NUGET_TRUSTED_PUBLISHER).toBe('true');
});

test('does not publish the API reference', () => {
  const project = new ConstructProject({
    authorName: 'Test Author',
    repo: 'mrgrain/test',
    cdkVersion: '2.1.0',
  });

  expect(Testing.snapshot(project).files['.npmignore'].split('\n')).toContain('/API.md');
});

test('can test against the latest peer dependencies', () => {
  const project = new ConstructProject({
    authorName: 'Test Author',
    repo: 'mrgrain/test',
    cdkVersion: '2.1.0',
    testLatestPeerDependencies: true,
  });

  const job = Testing.snapshot(project).files['.github/workflows/build.yml'].jobs['test-latest-peer-deps'];
  const commands = job.steps.flatMap((step: any) => step.run?.split('\n') ?? []);

  expect(commands).toContain('npx npm-check-updates@22 --upgrade --target=latest --dep=dev --filter=aws-cdk-lib,constructs');
  expect(commands).toContain('npx npm-check-updates@22 --upgrade --target=latest --dep=peer --filter=aws-cdk-lib,constructs');
  expect(commands).toContain('npx projen test');
});

test('does not test against the latest peer dependencies by default', () => {
  const project = new ConstructProject({
    authorName: 'Test Author',
    repo: 'mrgrain/test',
    cdkVersion: '2.1.0',
  });

  expect(Testing.snapshot(project).files['.github/workflows/build.yml'].jobs).not.toHaveProperty(['test-latest-peer-deps']);
});
