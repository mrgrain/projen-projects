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
      v4: { majorVersion: 4, supportedUntil: '2026-12-01' },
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

#### Supported versions

Set `versionsFile` to add a `VERSIONS.md` file that lists all major versions and how long they are supported.
Use `VersionsFile.of(project)` to add more columns, for example the AWS CDK version each major version works with:

```ts
const project = new ConstructProject({
  // other project options
  majorVersions: {
    branch: 'v5',
    versionsFile: true,
    branches: {
      v5: { majorVersion: 5 },
      v4: { majorVersion: 4, supportedUntil: '2026-12-01' },
    },
  },
});

components.VersionsFile.of(project)?.addColumn('AWS CDK', { v5: '^2.51.0', v4: '^2.12.0' });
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
      v4: { majorVersion: 4, releaseSchedule: '0 5 1 * *', supportedUntil: '2026-12-01' },
    },
  },
});
```

On schedule, the `auto-tag-v4` workflow checks out the branch, bumps the version and pushes a `chore(release): v4.x.y` commit with the updated `CHANGELOG.md` and its version tag.
The tag then starts the release workflow on the branch.
GitHub only runs scheduled workflows from the default branch, so its configuration needs to list every branch with a `releaseSchedule`.
A branch is scheduled until the end of its `supportedUntil` day.

The workflow pushes with the projen credentials, because tags pushed with `GITHUB_TOKEN` don't start other workflows.
Make sure the credentials are allowed to push to the branch, if it is protected.

A branch is not released if its last commit message matches `skipReleasePattern`.
The default `^chore\(release\):` skips branches without changes since the last release.

To add your own settings for each branch, read the branches and which of them are still supported from the `MajorVersions` component.
