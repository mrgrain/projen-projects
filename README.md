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
import { ProjenProject } from 'mrpj';

const project = new ProjenProject({
  authorName: 'Jane Doe',
  repo: 'jane/my-project',
  release: true,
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

Each branch keeps its own projen configuration, because its release workflow runs from that branch.
The `MajorVersions` component knows all branches and which of them are still supported, so you can build your own per-branch settings on top of it.
