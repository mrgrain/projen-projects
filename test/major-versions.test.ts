import { Testing } from 'projen';
import { parse } from 'yaml';
import type { components } from '../src';
import { ConstructProject, TypeScriptProject } from '../src';

const BRANCHES: Record<string, components.MajorVersionBranch> = {
  v3: { majorVersion: 3, npmDistTags: ['next-gen'] },
  v2: { majorVersion: 2, releaseSchedule: '0 5 1 * *' },
  v1: { majorVersion: 1, releaseSchedule: '0 5 1 * *', supportedUntil: '2000-01-01' },
};

function synth(majorVersions: Partial<components.MajorVersionsOptions>, options: Record<string, any> = {}) {
  return Testing.synth(new TypeScriptProject({
    authorName: 'Test Author',
    repo: 'mrgrain/test',
    release: true,
    ...options,
    majorVersions: { branch: 'v3', branches: BRANCHES, ...majorVersions },
  }));
}

function workflow(files: Record<string, any>, name: string) {
  return parse(files[`.github/workflows/${name}.yml`]);
}

function step(job: any, name: string) {
  return job.steps.find((s: any) => s.name === name);
}

test('only releases the branch of this configuration', () => {
  const files = synth({ branch: 'v2' });
  const release = workflow(files, 'release');

  expect(Object.keys(files).filter(file => file.startsWith('.github/workflows/release'))).toEqual(['.github/workflows/release.yml']);
  expect(step(release.jobs.release, 'release:v2')).toBeDefined();
});

test('decides the npm dist-tag from the default branch at release time', () => {
  const publish = step(workflow(synth({ branch: 'v2' }), 'release').jobs.release_npm, 'Release');

  expect(publish.env.NPM_DIST_TAG).toBe("${{ github.event.repository.default_branch == 'v2' && 'latest' || 'latest-v2' }}");
});

test.each([
  [true, 'latest'],
  [false, 'latest-v2'],
])('uses the npm dist-tag for latest: %s', (latest, distTag) => {
  const publish = step(workflow(synth({ branch: 'v2', latest }), 'release').jobs.release_npm, 'Release');

  expect(publish.env.NPM_DIST_TAG).toBe(distTag);
});

test('adds extra npm dist-tags', () => {
  const tags = step(workflow(synth({}), 'release').jobs.release_npm, 'Add npm dist-tags');

  expect(tags.run).toContain('dist-tag add @mrgrain/test@$version next-gen');
});

test('publishes Go modules to the branch of the major version', () => {
  const files = Testing.synth(new ConstructProject({
    authorName: 'Test Author',
    repo: 'mrgrain/test',
    cdkVersion: '2.1.0',
    release: true,
    publishToGo: { moduleName: 'github.com/mrgrain/test-go' },
    majorVersions: { branch: 'v2', branches: { v2: { majorVersion: 2 } } },
  }));

  expect(step(workflow(files, 'release').jobs.release_golang, 'Release').env.GIT_BRANCH).toBe('v2');
});

describe('per-branch settings', () => {
  function construct(majorVersions: Partial<components.MajorVersionsOptions>, cdkVersion?: string) {
    return Testing.synth(new ConstructProject({
      authorName: 'Test Author',
      repo: 'mrgrain/test',
      release: true,
      cdkVersion,
      majorVersions: {
        branch: 'v3',
        branches: {
          v3: { majorVersion: 3, cdkVersion: '2.100.0', minNodeVersion: '20.0.0', npmDistTags: ['cdk-v2'] },
          v2: { majorVersion: 2, cdkVersion: '2.1.0', minNodeVersion: '18.0.0', supportedUntil: '2999-01-01' },
          v1: { majorVersion: 1, minNodeVersion: '14.0.0', supportedUntil: '2000-01-01' },
        },
        ...majorVersions,
      },
    }));
  }

  test('sets the project options from the entry of this branch', () => {
    const pkg = construct({ branch: 'v2' })['package.json'];

    expect(pkg.engines.node).toBe('>= 18.0.0');
    expect(pkg.peerDependencies['aws-cdk-lib']).toBe('^2.1.0');
  });

  test('project options win over the entry of this branch', () => {
    expect(construct({}, '2.200.0')['package.json'].peerDependencies['aws-cdk-lib']).toBe('^2.200.0');
  });

  test('lists the major versions in VERSIONS.md', () => {
    const lines = construct({ versionsFile: true })['VERSIONS.md'].split('\n');

    expect(lines).toContain('| Version | AWS CDK | Node.js | npm dist-tags | Support |');
    expect(lines).toContain('| v3 | ^2.100.0 | >= 20.0.0 | `latest`, `cdk-v2` | :white_check_mark: Supported |');
    expect(lines).toContain('| v2 | ^2.1.0 | >= 18.0.0 | `latest-v2` | :white_check_mark: Until 2999-01-01 |');
    expect(lines).toContain('| v1 |  | >= 14.0.0 | `latest-v1` | :x: Ended on 2000-01-01 |');
  });

  test('does not add VERSIONS.md by default', () => {
    expect(construct({})).not.toHaveProperty(['VERSIONS.md']);
  });

  test('cdkVersion is only allowed for construct projects', () => {
    expect(() => synth({ branches: { v3: { majorVersion: 3, cdkVersion: '2.1.0' } } }))
      .toThrow('cdkVersion can only be set for construct projects. Got it for: v3');
  });
});

describe('scheduled releases', () => {
  test('tags the next version of supported branches on a schedule', () => {
    const files = synth({});
    const tag = workflow(files, 'auto-tag-v2');

    expect(files).not.toHaveProperty(['.github/workflows/auto-tag-v1.yml']);
    expect(tag.on.schedule).toEqual([{ cron: '0 5 1 * *' }]);
    expect(step(tag.jobs.tag, 'Checkout').with.ref).toBe('v2');
    expect(step(tag.jobs.tag, 'Bump version').env.MAJOR).toBe('2');
    expect(step(tag.jobs.tag, 'Push changelog and tag').run).toBe('npx projen publish:git:v2');
  });

  test('runs on the project runners', () => {
    const tag = workflow(synth({}, { githubOptions: { workflowRunsOn: ['self-hosted'] } }), 'auto-tag-v2');

    expect(tag.jobs.tag['runs-on']).toBe('self-hosted');
  });

  test('releases a scheduled branch for its version tags', () => {
    const release = workflow(synth({ branch: 'v2' }), 'release');
    const releaseStep = step(release.jobs.release, 'release:v2');

    expect(release.on).toEqual({ push: { tags: ['v2.*'] } });
    expect(releaseStep.run).toBe('npx projen release:tag');
    expect(releaseStep.env.MAJOR).toBe('2');
  });

  test('releases other branches on push', () => {
    expect(workflow(synth({}), 'release').on.push).toEqual({ branches: ['v3'] });
  });
});
