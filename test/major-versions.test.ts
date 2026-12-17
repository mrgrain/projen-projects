import { execSync } from 'child_process';
import { mkdtempSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import { Testing } from 'projen';
import { ConstructProject, TypeScriptProject, components } from '../src';

const BRANCHES: Record<string, components.MajorVersionBranch> = {
  v3: { majorVersion: 3, npmDistTags: ['next-gen'] },
  v2: { majorVersion: 2, releaseSchedule: '0 5 1 * *' },
  v1: { majorVersion: 1, releaseSchedule: '0 5 1 * *', supportedUntil: new Date('2000-01-01') },
};

function synth(majorVersions: Partial<components.MajorVersionsOptions>, options: Record<string, any> = {}) {
  return Testing.snapshot(new TypeScriptProject({
    authorName: 'Test Author',
    repo: 'mrgrain/test',
    release: true,
    ...options,
    majorVersions: { branch: 'v3', branches: BRANCHES, ...majorVersions },
  })).files;
}

function workflow(files: Record<string, any>, name: string) {
  return files[`.github/workflows/${name}.yml`];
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
  const publish = step(workflow(synth({}), 'release').jobs.release_npm, 'Release');

  expect(publish.env.NPM_DIST_TAG).toBe("${{ github.event.repository.default_branch == 'v3' && 'latest' || 'latest-v3' }}");
});

test.each([
  [true, 'latest'],
  [false, 'latest-v3'],
])('uses the npm dist-tag for latest: %s', (latest, distTag) => {
  const publish = step(workflow(synth({ latest }), 'release').jobs.release_npm, 'Release');

  expect(publish.env.NPM_DIST_TAG).toBe(distTag);
});

test('adds extra npm dist-tags', () => {
  const tags = step(workflow(synth({}), 'release').jobs.release_npm, 'Add npm dist-tags');

  expect(tags.run).toContain('dist-tag add @mrgrain/test@$version next-gen');
});

test('releases a prerelease from the auto-tag workflow by hand', () => {
  const autoTag = workflow(synth({}), 'auto-tag-v2');

  expect(autoTag.on.workflow_dispatch.inputs.prerelease.options).toEqual(['none', 'rc', 'beta', 'alpha']);
  expect(step(autoTag.jobs.tag, 'Bump version').env.PRERELEASE).toBe("${{ inputs.prerelease != 'none' && inputs.prerelease || '' }}");
});

test('branches with a prerelease have no prerelease choice', () => {
  const autoTag = workflow(synth({ branches: { ...BRANCHES, v2: { ...BRANCHES.v2, prerelease: 'beta' } } }), 'auto-tag-v2');

  expect(autoTag.on.workflow_dispatch.inputs.prerelease).toBeUndefined();
});

test('dry runs of the auto-tag workflow show the release without pushing it', () => {
  const tag = workflow(synth({}), 'auto-tag-v2').jobs.tag;

  expect(step(tag, 'Push changelog and tag').if).toContain('!inputs.dry_run');
  expect(step(tag, 'Show the release').if).toBe('inputs.dry_run');
  expect(step(tag, 'Show the release').run).toContain('cat dist/changelog.md >> $GITHUB_STEP_SUMMARY');
});

test('prereleases of a scheduled branch are published with next-v<major>', () => {
  const release = workflow(synth({ branch: 'v2' }), 'release').jobs.release_npm;

  expect(step(release, 'Release').env.NPM_DIST_TAG).toBe(
    "${{ contains(github.ref_name, '-') && 'next-v2' || github.event.repository.default_branch == 'v2' && 'latest' || 'latest-v2' }}",
  );
});

test('releases of a prerelease branch are published with next-v<major> only', () => {
  const branches = { ...BRANCHES, v3: { ...BRANCHES.v3, prerelease: 'beta' } };
  const release = workflow(synth({ branches }), 'release').jobs.release_npm;

  expect(step(release, 'Release').env.NPM_DIST_TAG).toBe('next-v3');
  expect(step(release, 'Add npm dist-tags')).toBeUndefined();
});

test('publishes Go modules to the branch of the major version', () => {
  const { files } = Testing.snapshot(new ConstructProject({
    authorName: 'Test Author',
    repo: 'mrgrain/test',
    cdkVersion: '2.1.0',
    release: true,
    publishToGo: { moduleName: 'github.com/mrgrain/test-go' },
    majorVersions: { branch: 'v2', branches: { v2: { majorVersion: 2 } } },
  }));

  expect(step(workflow(files, 'release').jobs.release_golang, 'Release').env.GIT_BRANCH).toBe('v2');
});

describe('versions of each branch', () => {
  function construct(cdkVersion?: string) {
    return Testing.snapshot(new ConstructProject({
      authorName: 'Test Author',
      repo: 'mrgrain/test',
      release: true,
      cdkVersion,
      majorVersions: {
        branch: 'v2',
        versionsFile: true,
        branches: {
          v3: { majorVersion: 3, minNodeVersion: 'lts/-2', minCdkVersion: '2.100.0', jsiiVersion: '6.0.x' },
          v2: { majorVersion: 2, minNodeVersion: '18.0.0', minCdkVersion: '2.1.0', jsiiVersion: '5.9.x', supportedUntil: new Date('2999-01-01') },
        },
      },
    })).files;
  }

  test('sets the project options from the entry of this branch', () => {
    const files = construct();

    expect(files['package.json'].engines.node).toBe('>= 18.0.0');
    expect(files['package.json'].peerDependencies['aws-cdk-lib']).toBe('^2.1.0');
    expect(files['package.json'].devDependencies.jsii).toBe('5.9.x');
  });

  test('project options win over the entry of this branch', () => {
    expect(construct('2.200.0')['package.json'].peerDependencies['aws-cdk-lib']).toBe('^2.200.0');
  });

  test('construct projects need a CDK version from the options or the branch entry', () => {
    expect(() => new ConstructProject({
      authorName: 'Test Author',
      repo: 'mrgrain/test',
      majorVersions: { branch: 'v3', branches: { v3: { majorVersion: 3 } } },
    })).toThrow('Set cdkVersion, or minCdkVersion on the majorVersions entry of this branch.');
  });

  test('resolves a Node.js alias for package.json and workflows', () => {
    const files = Testing.snapshot(new TypeScriptProject({
      authorName: 'Test Author',
      repo: 'mrgrain/test',
      majorVersions: { branch: 'v3', branches: { v3: { majorVersion: 3, minNodeVersion: 'lts/-2' } } },
    })).files;
    const setupNode = files['.github/workflows/build.yml'].jobs.build.steps.find((s: any) => s.uses?.startsWith('actions/setup-node'));
    const version = components.NodeVersion.specToVersion('lts/-2');

    expect(files['package.json'].engines.node).toBe(`>= ${version}`);
    expect(setupNode.with['node-version']).toBe(`${version}.x`);
  });

  test('workflows use the minimum Node.js version of the branch by default', () => {
    const files = construct();
    const setupNode = files['.github/workflows/build.yml'].jobs.build.steps.find((s: any) => s.uses?.startsWith('actions/setup-node'));

    expect(setupNode.with['node-version']).toBe('18.0.0');
  });

  test('shows the Node.js and AWS CDK versions in VERSIONS.md', () => {
    const lines = construct()['VERSIONS.md'].split('\n');
    const node = components.NodeVersion.specToVersion('lts/-2');

    expect(lines.find(line => line.startsWith('| Version'))?.split('|').map(cell => cell.trim())).toEqual(['', 'Version', 'AWS CDK', 'Node.js', 'Support', '']);
    expect(lines.find(line => line.startsWith('| v3'))).toContain(`lts/-2<br>(currently >= ${node})`);
    expect(lines.find(line => line.startsWith('| v2'))).toMatch(/\| \^2\.1\.0 +\| >= 18\.0\.0 +\|/);
  });
});

describe('VERSIONS.md', () => {
  function versions(columns = false) {
    const project = new TypeScriptProject({
      authorName: 'Test Author',
      repo: 'mrgrain/test',
      release: true,
      majorVersions: {
        branch: 'v3',
        versionsFile: true,
        branches: {
          v3: { majorVersion: 3 },
          v2: { majorVersion: 2, supportedUntil: new Date('2999-01-01') },
          v1: { majorVersion: 1, supportedUntil: new Date('2000-01-01') },
        },
      },
    });
    if (columns) {
      components.VersionsFile.of(project)?.addColumn('Node.js', { v3: 'lts/-2\n(currently >= 22)', v2: '>= 18.0.0' });
    }
    return Testing.snapshot(project).files['VERSIONS.md'].split('\n');
  }

  test('lists the major versions and their support', () => {
    const lines = versions();

    expect(lines.slice(lines.indexOf('') + 3)).toEqual([
      '| Version | Support                                 |',
      '| ------- | --------------------------------------- |',
      '| v3      | :white_check_mark: Supported            |',
      '| v2      | :white_check_mark: Until 1 January 2999 |',
      '| v1      | :x: Ended on 1 January 2000             |',
    ]);
  });

  test('can add columns', () => {
    const lines = versions(true);

    expect(lines).toContain('| Version | Node.js                     | Support                                 |');
    expect(lines).toContain('| v3      | lts/-2<br>(currently >= 22) | :white_check_mark: Supported            |');
    expect(lines).toContain('| v1      |                             | :x: Ended on 1 January 2000             |');
  });

  test('can add content after the table', () => {
    const project = new TypeScriptProject({
      authorName: 'Test Author',
      repo: 'mrgrain/test',
      majorVersions: { branch: 'v3', versionsFile: true, branches: { v3: { majorVersion: 3 } } },
    });
    components.VersionsFile.of(project)?.addContent('## Tags on npm\n\nUse `latest`.');

    const lines = Testing.snapshot(project).files['VERSIONS.md'].split('\n');
    expect(lines.slice(lines.indexOf('| v3      | :white_check_mark: Supported |') + 1)).toEqual(['', '## Tags on npm', '', 'Use `latest`.']);
  });

  test('is not added by default', () => {
    expect(synth({})).not.toHaveProperty(['VERSIONS.md']);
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

  test('does not tag a branch without releasable changes again', () => {
    const tag = workflow(synth({}), 'auto-tag-v2');

    expect(step(tag.jobs.tag, 'Check if version has already been tagged').run).toContain('git ls-remote -q --exit-code --tags origin $TAG');
    expect(step(tag.jobs.tag, 'Push changelog and tag').if).toContain("steps.tag_exists.outputs.exists != 'true'");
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

test('exposes the major versions of a project', () => {
  const project = new TypeScriptProject({
    authorName: 'Test Author',
    repo: 'mrgrain/test',
    majorVersions: { branch: 'v3', branches: BRANCHES },
  });

  const majorVersions = components.MajorVersions.of(project);
  expect(majorVersions?.branch).toBe('v3');
  expect(majorVersions?.supportedBranches).toEqual(['v3', 'v2']);
});

test('maps the npm dist-tags of supported branches to their branch', () => {
  const project = new TypeScriptProject({
    authorName: 'Test Author',
    repo: 'mrgrain/test',
    majorVersions: { branch: 'v2', branches: BRANCHES },
  });

  expect(components.MajorVersions.of(project)?.npmDistTags).toEqual({
    'latest': 'v3',
    'next-gen': 'v3',
    'latest-v2': 'v2',
  });
});

test('scheduled releases only skip after a changelog commit', () => {
  const tasks = synth({})['.projen/tasks.json'].tasks;
  expect(tasks['publish:git:v2'].env.RELEASE_COMMIT_MESSAGE_FORMAT).toBe('chore: release and changelog for {{currentTag}}');

  const repo = mkdtempSync(join(tmpdir(), 'major-versions-'));
  execSync('git init -q', { cwd: repo });
  const runsAfter = (message: string) => [tasks.bump.condition, tasks['publish:git:v2'].condition].map(condition => {
    execSync(`git -c user.name=test -c user.email=test@example.com commit -q --allow-empty -m "${message}"`, { cwd: repo });
    try {
      execSync(condition, { cwd: repo, shell: '/bin/sh' });
      return true;
    } catch {
      return false;
    }
  });

  expect(runsAfter('chore: release and changelog for 2.1.0')).toEqual([false, false]);
  expect(runsAfter('chore(release): release the next version (#12)')).toEqual([true, true]);
  expect(runsAfter('chore: release and changelog for 2.1.0 (#13)')).toEqual([true, true]);
});
