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

### Major versions

Use `majorVersions` to keep releasing older major versions from their own branches.
List every major version branch and pick the `current` one, which becomes the default release branch:

```ts
new ProjenProject({
  // other project options
  majorVersions: {
    current: 'v5',
    branches: {
      v5: { majorVersion: 5, npmDistTags: ['cdk-v2'] },
      v4: { majorVersion: 4, supportedUntil: '2026-12-01' },
    },
  },
});
```

Older branches are released with the `latest-v<major>` npm dist-tag, so `latest` always points at the current major version.
A branch is released until the end of its `supportedUntil` day.
After that, its release workflow is removed, and you can delete the branch whenever you like.
Branches without `supportedUntil` are supported indefinitely.

Use `npmDistTags` to point more dist-tags at the latest release from a branch, for example `cdk-v2` for all releases compatible with AWS CDK v2.
With trusted publishing, the npm trusted publisher must be allowed to manage dist-tags.
Go modules are published to the branch of their major version.

Use the same `majorVersions` configuration on every branch, with `current` set to the latest major version.
GitHub runs the release workflow from the branch that was pushed to, so each branch needs to generate the release workflows itself.
Settings that differ between major versions, like `cdkVersion` or `minNodeVersion`, are normal project options in the projen configuration of each branch.

#### Supported versions

Set `versionsFile` to add a `VERSIONS.md` file that lists all major versions, their npm dist-tags and how long they are supported.
Use `constraints` to add a column for each version constraint, for example the Node.js or AWS CDK versions a major version works with.
Constraints are shown as written, so use the full version range:

```ts
new ConstructProject({
  // other project options
  majorVersions: {
    current: 'v5',
    versionsFile: true,
    branches: {
      v5: { majorVersion: 5, constraints: { 'Node.js': '>= 20.0.0', 'AWS CDK': '^2.51.0' } },
      v4: { majorVersion: 4, constraints: { 'Node.js': '>= 14.0.0', 'AWS CDK': '^2.12.0' }, supportedUntil: '2026-12-01' },
    },
  },
});
```

The constraints are only used for `VERSIONS.md`.

#### Scheduled releases

By default, every push to a branch is released.
Use `releaseSchedule` to release a branch on a schedule instead, for example for a maintenance branch that only gets occasional fixes:

```ts
new ProjenProject({
  // other project options
  majorVersions: {
    current: 'v5',
    branches: {
      v5: { majorVersion: 5 },
      v4: { majorVersion: 4, releaseSchedule: '0 5 1 * *' },
    },
  },
});
```

On schedule, the `auto-tag-v4` workflow checks out the branch, bumps the version and pushes a `chore(release): v4.x.y` commit with the updated `CHANGELOG.md` and its version tag.
The tag then starts the release workflow for the branch.
GitHub only runs scheduled workflows from the default branch, which is why the tagging happens in a separate workflow.

The workflow pushes with the projen credentials, because tags pushed with `GITHUB_TOKEN` don't start other workflows.
Make sure the credentials are allowed to push to the branch, if it is protected.

A branch is not released if its last commit message matches `skipReleasePattern`.
The default `^chore\(release\):` skips branches without changes since the last release.

To add your own settings for each branch, read the branches and which of them are still supported from the `MajorVersions` component.
