import { CollectionKind, PrimitiveType, Stability } from '@jsii/spec';
import { ProjenStruct } from '@mrgrain/jsii-struct-builder';

export interface PackageInfoOptions {
  license?: string;
  isJsii?: boolean;
}

/**
 * An extended projen struct that sets options for commonly used components
 */
export class ExtendedStruct extends ProjenStruct {
  public withStability(stability: Stability) {
    return this.updateEvery(prop => ({
      docs: {
        stability: prop.docs?.deprecated ? Stability.Deprecated : stability,
      },
    }));
  }

  /**
   * Upstream options that are forced (unchangeable) in this project type
   */
  public forcedDefaults(...defaults: string[]) {
    return this.omit(...defaults);
  }

  /**
   * Options for the PackageInfo component
   */
  public packageInfo({
    license = 'MIT',
    isJsii = false,
  }: PackageInfoOptions = {}) {
    const result = this
      .add({
        name: 'repo',
        type: { primitive: PrimitiveType.String },
      })
      .update('name', { optional: true })
      .update('license', { docs: { default: `"${license}"` } })
      .update('authorName', { optional: false });

    // JsiiProject
    if (isJsii) {
      return result
        .omit('author', 'repositoryUrl')
        .update('authorAddress', { optional: true });
    }

    // TypeScriptProject
    return result;
  }

  /**
   * Options for the streamlined release config
   */
  public releaseConfig(enableReleaseByDefault = false) {
    return this
      .update('defaultReleaseBranch', { optional: true })
      .update('release', { docs: { default: enableReleaseByDefault.toString() } })
      .add({
        name: 'releasableCommitTypes',
        optional: true,
        type: {
          collection: {
            kind: CollectionKind.Array,
            elementtype: { primitive: PrimitiveType.String },
          },
        },
        docs: {
          summary: 'Which conventional commit types should be released',
          default: "['feat', 'fix', 'revert']",
        },
      })
      .update('releasableCommits', {
        docs: {
          remarks: 'Overrides `releasableCommitTypes`.',
          default: '- commits with one of the `releasableCommitTypes`',
        },
      });
  }

  /**
   * Options for the streamlined automation config
   */
  public automationConfig() {
    return this
      .add({
        name: 'allowedCommitTypes',
        optional: true,
        type: {
          collection: {
            kind: CollectionKind.Array,
            elementtype: { primitive: PrimitiveType.String },
          },
        },
        docs: {
          summary: 'Which conventional commit types are allowed to be used',
          remarks: 'Types listed in `releasableCommitTypes` are always allowed',
          default: "['feat', 'fix', 'chore', 'revert', 'docs', 'ci']",
        },
      })
      .add({
        name: 'automationAppName',
        optional: true,
        type: { primitive: PrimitiveType.String },
        docs: {
          summary: 'Use this app for workflow automation. Remember to install the app and to configure credentials.',
          default: '- none',
        },
      })
      .add({
        name: 'automationEnvironment',
        optional: true,
        type: { primitive: PrimitiveType.String },
        docs: {
          summary: 'Protect any automation with this environment. You will need to set the environment up in GitHub. Credentials can only be used within this environment.',
          default: '"automation"',
        },
      })
      .add({
        name: 'ownerCanSelfApprovePRs',
        optional: true,
        type: { primitive: PrimitiveType.Boolean },
        docs: {
          summary: 'Allow the repo owner to self approve PRs by putting a label on it.',
          remarks: 'With Kodiak, any pull request with the `auto-approve` label is approved, because Kodiak cannot check the author and the label together. Only users with triage or write access can add labels.',
          default: 'true',
        },
      });
  }

  /**
   * Options for dependency upgrades
   */
  public upgradesConfig() {
    return this
      .add({
        name: 'upgrades',
        optional: true,
        type: { fqn: 'mrpj.components.DependencyUpgrades' },
        docs: {
          summary: 'How dependencies are upgraded.',
          default: 'DependencyUpgrades.split()',
        },
      })
      .add({
        name: 'upgradesSchedule',
        optional: true,
        type: { fqn: 'projen.javascript.UpgradeDependenciesSchedule' },
        docs: {
          deprecated: 'Use `upgrades: DependencyUpgrades.combined({ schedule })` instead.',
          default: '- prod and dev dependencies are upgraded separately',
        },
      });
  }

  /**
   * Options for the Node.js version
   */
  public nodeVersionConfig() {
    return this
      .add({
        name: 'setNodeEngineVersion',
        optional: true,
        type: { primitive: PrimitiveType.Boolean },
        docs: {
          summary: 'Set `engines.node` in package.json from `minNodeVersion` and `maxNodeVersion`.',
          remarks: 'Turn this off if users should not get warnings or errors for other Node.js versions.',
          default: 'true',
        },
      });
  }

  /**
   * Options for testing against the latest peer dependencies
   */
  public latestPeerDependenciesConfig() {
    return this
      .add({
        name: 'testLatestPeerDependencies',
        optional: true,
        type: { primitive: PrimitiveType.Boolean },
        docs: {
          summary: 'Also build and test pull requests against the latest versions of all peer dependencies.',
          remarks: 'Catches new releases of peer dependencies that break the project, because users can install any version in the peer dependency range.',
          default: 'false',
        },
      });
  }

  /**
   * Options for integration tests in other jsii languages
   */
  public integrationTestsConfig() {
    return this
      .add({
        name: 'integrationTests',
        optional: true,
        type: { fqn: 'mrpj.components.IntegrationTestsOptions' },
        docs: {
          summary: 'Run integration tests written in the other languages the library is published to.',
          remarks: 'A language is only set up if the project publishes to it and the test directory has integration tests for it.',
          default: '- default options',
        },
      });
  }

  /**
   * Options for the export map
   */
  public exportMapConfig() {
    return this
      .add({
        name: 'exportMap',
        optional: true,
        type: { primitive: PrimitiveType.Boolean },
        docs: {
          summary: 'Add an export map to package.json that only allows importing the entrypoint and submodules.',
          remarks: 'Turn this off to allow deep imports into the package.',
          default: 'true',
        },
      })
      .add({
        name: 'exportSubmodules',
        optional: true,
        type: { primitive: PrimitiveType.Boolean },
        docs: {
          summary: 'Add submodules to the export map.',
          remarks: 'A submodule is any directory in `srcdir` with an `index.ts` file. Directories named `private` or `internal`, or starting with `_`, are skipped.',
          default: 'true',
        },
      })
      .add({
        name: 'additionalExports',
        optional: true,
        type: {
          collection: {
            kind: CollectionKind.Map,
            elementtype: { primitive: PrimitiveType.Any },
          },
        },
        docs: {
          summary: 'Additional entries for the export map in package.json.',
          remarks: 'Entries override the generated exports with the same subpath.',
          example: "{ './cli': './lib/cli.js' }",
          default: '- no additional exports',
        },
      });
  }

  /**
   * Options for releasing several major versions from separate branches
   */
  public majorVersionsConfig(optionsFqn = 'mrpj.components.MajorVersionsOptions') {
    return this
      .add({
        name: 'majorVersions',
        optional: true,
        type: { fqn: optionsFqn },
        docs: {
          summary: 'Release several major versions from separate branches.',
          remarks: 'The entry of `branch` sets the release options and the versions this branch is built with. Options set directly win over it.',
          default: '- only the default release branch is released',
        },
      });
  }

  /**
   * Options for compiling code examples with jsii-rosetta
   */
  public rosettaConfig() {
    return this
      .add({
        name: 'rosettaStrict',
        optional: true,
        type: { primitive: PrimitiveType.Boolean },
        docs: {
          summary: 'Fail the build when a code example does not compile.',
          remarks: 'When turned off, code examples are still compiled, but failures are only reported.',
          default: 'true',
        },
      })
      .add({
        name: 'rosettaExampleDependencies',
        optional: true,
        type: {
          collection: {
            kind: CollectionKind.Map,
            elementtype: { primitive: PrimitiveType.String },
          },
        },
        docs: {
          summary: 'More packages that code examples can import, with their version ranges.',
          remarks: 'Examples can always import the package itself and its dependencies and peer dependencies. Add packages that only the examples use, for example `@types/node`.',
          example: "{ '@types/node': '^20' }",
          default: '- no more packages',
        },
      });
  }

  /**
   * Options for the LogoSystem component
   */
  public logoSystem() {
    return this
      .add({
        name: 'logo',
        optional: true,
        type: { fqn: 'mrpj.logo.ILogo' },
        docs: {
          summary: 'Add a logo.',
          remarks: 'Use `Logo.placeholder()` to get started.',
          example: 'Logo.fromFile("images/my-logo.svg", { width: 100, height: 100 })',
        },
      })
      .add({
        name: 'wordmarkOptions',
        optional: true,
        type: { fqn: 'mrpj.logo.WordmarkOptions' },
        docs: {
          summary: 'Configure how the wordmark is created from a logo.',
          remarks: 'Wordmarks are only created when a logo is available.',
          default: '- derived from logo and project',
        },
      });
  }
}

