import { Testing } from 'projen';
import { parse } from 'yaml';
import { ConstructProject, TypeScriptProject } from '../src';

function project() {
  return new TypeScriptProject({
    authorName: 'Test Author',
    repo: 'mrgrain/test',
    release: true,
    majorVersions: {
      current: 'v3',
      branches: {
        v3: { majorVersion: 3, npmDistTags: ['next-gen'] },
        v2: { majorVersion: 2, supportedUntil: '2999-01-01' },
        v1: { majorVersion: 1, supportedUntil: '2000-01-01' },
      },
    },
  });
}

test('releases supported major versions from their branches', () => {
  const workflows = Object.keys(Testing.synth(project())).filter(file => file.startsWith('.github/workflows/release'));

  expect(workflows).toEqual([
    '.github/workflows/release-v2.yml',
    '.github/workflows/release.yml',
  ]);
});

test('tags older major versions on npm', () => {
  const workflow = parse(Testing.synth(project())['.github/workflows/release-v2.yml']);
  const publish = workflow.jobs.release_npm.steps.find((step: any) => step.name === 'Release');

  expect(publish.env.NPM_DIST_TAG).toBe('latest-v2');
});

test('publishes Go modules to the branch of the major version', () => {
  const construct = new ConstructProject({
    authorName: 'Test Author',
    repo: 'mrgrain/test',
    cdkVersion: '2.1.0',
    release: true,
    publishToGo: { moduleName: 'github.com/mrgrain/test-go' },
    majorVersions: {
      current: 'v3',
      branches: {
        v3: { majorVersion: 3 },
        v2: { majorVersion: 2 },
      },
    },
  });

  const workflow = parse(Testing.synth(construct)['.github/workflows/release-v2.yml']);
  const publish = workflow.jobs.release_golang.steps.find((step: any) => step.name === 'Release');

  expect(publish.env.GIT_BRANCH).toBe('v2');
});

test('adds extra npm dist-tags', () => {
  const workflow = parse(Testing.synth(project())['.github/workflows/release.yml']);
  const tags = workflow.jobs.release_npm.steps.find((step: any) => step.name === 'Add npm dist-tags');

  expect(tags.run).toContain('dist-tag add @mrgrain/test@$version next-gen');
});
