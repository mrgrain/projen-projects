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

test('lists the major versions in VERSIONS.md', () => {
  const files = Testing.synth(new TypeScriptProject({
    authorName: 'Test Author',
    repo: 'mrgrain/test',
    release: true,
    majorVersions: {
      current: 'v3',
      versionsFile: true,
      branches: {
        v3: { majorVersion: 3, constraints: { 'Node.js': '>= 20.0.0', 'AWS CDK': '^2.100.0' }, npmDistTags: ['cdk-v2'] },
        v2: { majorVersion: 2, constraints: { 'Node.js': '>= 18.0.0', 'AWS CDK': '^2.1.0' }, supportedUntil: '2999-01-01' },
        v1: { majorVersion: 1, constraints: { 'Node.js': '>= 14.0.0' }, supportedUntil: '2000-01-01' },
      },
    },
  }));

  const lines = files['VERSIONS.md'].split('\n');

  expect(lines).toContain('| Version | Node.js | AWS CDK | npm dist-tags | Support |');
  expect(lines).toContain('| v3 | >= 20.0.0 | ^2.100.0 | `latest`, `cdk-v2` | :white_check_mark: Supported |');
  expect(lines).toContain('| v2 | >= 18.0.0 | ^2.1.0 | `latest-v2` | :white_check_mark: Until 2999-01-01 |');
  expect(lines).toContain('| v1 | >= 14.0.0 |  | `latest-v1` | :x: Ended on 2000-01-01 |');
});

test('does not add VERSIONS.md by default', () => {
  expect(Testing.synth(project())).not.toHaveProperty(['VERSIONS.md']);
});

describe('scheduled releases', () => {
  function scheduled() {
    return Testing.synth(new TypeScriptProject({
      authorName: 'Test Author',
      repo: 'mrgrain/test',
      release: true,
      majorVersions: {
        current: 'v3',
        branches: {
          v3: { majorVersion: 3 },
          v2: { majorVersion: 2, releaseSchedule: '0 5 1 * *' },
        },
      },
    }));
  }

  test('tags the next version of the branch on a schedule', () => {
    const workflow = parse(scheduled()['.github/workflows/auto-tag-v2.yml']);
    const steps = workflow.jobs.tag.steps;

    expect(workflow.on.schedule).toEqual([{ cron: '0 5 1 * *' }]);
    expect(steps.find((step: any) => step.name === 'Checkout').with.ref).toBe('v2');
    expect(steps.find((step: any) => step.name === 'Bump version').env.MAJOR).toBe('2');
    expect(steps.find((step: any) => step.name === 'Push changelog and tag').run).toBe('npx projen publish:git:v2');
  });

  test('runs on the project runners', () => {
    const files = Testing.synth(new TypeScriptProject({
      authorName: 'Test Author',
      repo: 'mrgrain/test',
      release: true,
      githubOptions: { workflowRunsOn: ['self-hosted'] },
      majorVersions: {
        current: 'v3',
        branches: {
          v3: { majorVersion: 3 },
          v2: { majorVersion: 2, releaseSchedule: '0 5 1 * *' },
        },
      },
    }));

    expect(parse(files['.github/workflows/auto-tag-v2.yml']).jobs.tag['runs-on']).toBe('self-hosted');
  });

  test('releases the branch for its version tags', () => {
    const workflow = parse(scheduled()['.github/workflows/release-v2.yml']);
    const release = workflow.jobs.release.steps.find((step: any) => step.name === 'release:v2');

    expect(workflow.on).toEqual({ push: { tags: ['v2.*'] } });
    expect(release.run).toBe('npx projen release:tag');
    expect(release.env.MAJOR).toBe('2');
  });

  test('keeps releasing other branches on push', () => {
    const workflow = parse(scheduled()['.github/workflows/release.yml']);

    expect(workflow.on.push).toEqual({ branches: ['v3'] });
  });
});
