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
