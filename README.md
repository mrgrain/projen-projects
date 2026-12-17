# ![Mr. PJ](./images/wordmark-dynamic.svg)

**Mr**grain **P**ro**J**en types.
Opinionated projen project types for everyone.

## Usage

```console
projen new --from mrpj construct
```

```console
projen new --from mrpj projen
```

```console
projen new --from mrpj ts
```

## Features

### Integration tests in other languages

Construct libraries are tested in TypeScript, but most users of a jsii library use it from another language.
Integration tests written in those languages catch problems that only appear there, for example a type that doesn't translate well.

Construct projects run Python and Go integration tests with [`integ-runner`](https://www.npmjs.com/package/@aws-cdk/integ-runner).
Every integration test is a CDK app in the test directory, named like `integ-lambda.py` or `integ_lambda.go`.
A language is only set up if the project publishes to it, with `publishToPypi` or `publishToGo`, and the test directory has tests for it.

Each language gets an `integ:python` or `integ:go` task and its own job in the build workflow.
The tests run against the packages built from the same commit, through a generated `Pipfile` or `go.mod`.
The build job updates `Pipfile.lock` and `go.sum` for them.

```ts
new ConstructProject({
  // other project options
  publishToPypi: { distName: 'mrgrain.my-construct', module: 'mrgrain.my_construct' },
  integrationTests: {
    // the AWS CDK version for the tests, if the library supports versions without integ-tests-alpha
    python: { cdkVersion: '2.150.0' },
  },
});
```

The tests use `aws-cdk.integ-tests-alpha` and `awscdkintegtestsalpha` for the CDK version of the project.
These packages don't exist for old CDK versions, so set `cdkVersion` for the language if the library supports those.

### Pull request approvals

Pull requests from the automation app (`automationAppName`) and from Dependabot are approved automatically, so dependency upgrades can be merged without waiting for a review.
The repo owner can get their own pull request approved by adding the `auto-approve` label.
Set `ownerCanSelfApprovePRs` to `false` to always require a review for the owner's pull requests.

By default, Kodiak merges pull requests and also approves them.
Kodiak approves a pull request if it is opened by one of the automation users, or if it has the `auto-approve` label.
Kodiak can't require both, so any pull request with the label is approved, not only the owner's.
Only users with triage or write access to the repository can add labels, so in practice this means maintainers.
Dependency upgrade pull requests also get the label, which covers upgrades opened with a personal access token instead of an app.

Without Kodiak (`githubOptions: { kodiak: false }`), projen's `auto-approve` workflow approves pull requests instead.
It only approves pull requests that have the label and are opened by one of the allowed users, including the owner.

### Major versions

Use `majorVersions` to keep releasing older major versions from their own branches.
Every major version branch has its own projen configuration, which sets `branch` to its own name and lists the major version branches:

```ts
new ProjenProject({
  // other project options
  majorVersions: {
    branch: 'v5',
    branches: {
      v5: { majorVersion: 5, npmDistTags: ['cdk-v2'] },
      v4: { majorVersion: 4, supportedUntil: new Date('2026-12-01') },
    },
  },
});
```

`branch` becomes the default release branch, and its entry sets the major version.
Each branch only generates its own release workflow, because GitHub runs the release workflow from the branch that was pushed to.

The latest major version is released with the `latest` npm dist-tag, all others with `latest-v<major>`.
By default, the release workflow decides this when it runs: the branch is the latest major version if it is the repository's default branch.
When you start a new major version, change the default branch on GitHub and `latest` moves with it.
Set `latest` to `true` or `false` if the latest major version isn't released from the default branch.

Use `npmDistTags` to point more dist-tags at the latest release from a branch, for example `cdk-v2` for all releases compatible with AWS CDK v2.
With trusted publishing, the npm trusted publisher must be allowed to manage dist-tags.
Go modules are published to the branch of their major version.

#### Versions of each branch

A branch entry can also set the versions that branch is built with.
The entry of `branch` sets the matching project options, unless the project sets them itself:

- All project types: `minNodeVersion`, `workflowNodeVersion` and `typescriptVersion`.
  `minNodeVersion` can be an alias like `lts/-2`, which is resolved to the version it currently stands for. Workflows run on the same version, unless the branch sets `workflowNodeVersion`.
- Construct projects also: `jsiiVersion` and `minCdkVersion`, which sets `cdkVersion`.

```ts
new ConstructProject({
  // other project options
  majorVersions: {
    branch: 'v5',
    branches: {
      v5: { majorVersion: 5, minNodeVersion: 'lts/-2', minCdkVersion: '2.51.0', jsiiVersion: '6.0.x' },
      v4: { majorVersion: 4, minNodeVersion: '14.0.0', workflowNodeVersion: '16.x', minCdkVersion: '2.12.0', jsiiVersion: '1.x', supportedUntil: new Date('2024-12-01') },
    },
  },
});
```

Only the entry of `branch` changes the project.
The other entries are for the default branch, which runs the scheduled releases, and for `VERSIONS.md`.

#### Supported versions

Set `versionsFile` to add a `VERSIONS.md` file that lists all major versions and how long they are supported.
It also shows the Node.js version of each major version, and the AWS CDK version for construct projects, if the branches set them.
A Node.js alias like `lts/-2` is shown with the version it currently stands for.

Use `VersionsFile.of(project)` to add more columns:

```ts
const project = new ConstructProject({
  // other project options
  majorVersions: {
    branch: 'v5',
    versionsFile: true,
    branches: {
      v5: { majorVersion: 5 },
      v4: { majorVersion: 4, supportedUntil: new Date('2026-12-01') },
    },
  },
});

components.VersionsFile.of(project)?.addColumn('esbuild', { v5: '>= 0.25', v4: '>= 0.17' });
```

Use `addContent()` to add more Markdown after the table, for example to explain your npm dist-tags:

```ts
declare const project: ConstructProject;

components.VersionsFile.of(project)?.addContent([
  '## Tags on npm',
  '',
  '`cdk-v2` always points at the latest release that works with AWS CDK v2.',
].join('\n'));
```

#### Scheduled releases

By default, every push to a branch is released.
Use `releaseSchedule` to release a branch on a schedule instead, for example for a maintenance branch that only gets occasional fixes:

```ts
new ProjenProject({
  // other project options
  majorVersions: {
    branch: 'v5',
    branches: {
      v5: { majorVersion: 5 },
      v4: { majorVersion: 4, releaseSchedule: '0 5 1 * *', supportedUntil: new Date('2026-12-01') },
    },
  },
});
```

On schedule, the `auto-tag-v4` workflow checks out the branch, bumps the version and pushes a `chore: release and changelog for 4.x.y` commit with the updated `CHANGELOG.md` and its version tag.
Set `releaseCommitMessageFormat` to change the commit message.
The tag then starts the release workflow on the branch.
GitHub only runs scheduled workflows from the default branch, so its configuration needs to list every branch with a `releaseSchedule`.
A branch is scheduled until the end of its `supportedUntil` day.

The workflow pushes with the projen credentials, because tags pushed with `GITHUB_TOKEN` don't start other workflows.
Make sure the credentials are allowed to push to the branch, if it is protected.

To release a prerelease, run the `auto-tag-v4` workflow by hand and choose an identifier from `prereleaseIdentifiers`, by default `rc`, `beta` or `alpha`.
Scheduled runs make full releases, and branches with a `prerelease` always release that prerelease.
Prereleases are published with the `next-v4` npm dist-tag, and don't get the extra `npmDistTags` of their branch.

To see what the next release would be, run the `auto-tag-v4` workflow by hand with `dry_run`.
It shows the version and changelog in the job summary, and doesn't push the commit or tag.

A branch is not released if its last commit message matches `skipReleasePattern`.
The default `^chore: release and changelog for [0-9]` skips branches without changes since the last release.
Squash-merged pull requests never match, because their message ends in `(#<number>)`.

To add your own settings or content for each branch, use `MajorVersions.of(project)`.
It has the `branch` of this configuration, all `branches`, the `supportedBranches` that are still released, and the `npmDistTags` published for them:

```ts
declare const project: ConstructProject;

const majorVersions = components.MajorVersions.of(project);
const versionsFile = components.VersionsFile.of(project);

if (majorVersions && versionsFile) {
  let content = '## npm dist-tags\n';
  for (const [tag, branch] of Object.entries(majorVersions.npmDistTags)) {
    content += `\n- \`${tag}\`: ${branch}`;
  }
  versionsFile.addContent(content);
}
```
