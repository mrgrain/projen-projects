import { awscdk, javascript, typescript } from 'projen';
import type { ConstructProjectOptions } from './construct-project-options';
import { automation, defaultOptions, dependencies, ensureDependencies, ensureMajorVersions, ensureUpgrades, eslint, exportMap, forceOptions, logo, majorVersions, nodeVersion, packageInfo, preventSelfDependency, release, rosetta, trustedPublisherFix, ignoreApiDocs, upgrades, latestPeerDependencies, vscode, integrationTests } from './features';
import { kodiakAutoApproveLabels, protectAutomationCredentials } from './features/automation';
import type { SvgFile, Wordmark } from './logo';
import { configureFeatures, mergeOptions } from './utils';

/**
 * A project to create new AWS CDK construct libraries
 * @pjid construct
 */
export class ConstructProject extends awscdk.AwsCdkConstructLibrary {
  public readonly logo?: SvgFile;
  public readonly wordmark?: Wordmark;

  public constructor(options: ConstructProjectOptions) {
    const opts = mergeOptions<ConstructProjectOptions>(
      packageInfo(),
      majorVersions,
      release,
      automation,
      dependencies(),
      upgrades,
      defaultOptions<awscdk.AwsCdkConstructLibraryOptions>({
        workflowNodeVersion: 'lts/-2',
        packageManager: javascript.NodePackageManager.NPM,
        runner: typescript.TypeScriptRunner.tsx(),
      }),
      forceOptions<awscdk.AwsCdkConstructLibraryOptions>({
        author: options.authorName,
        authorUrl: undefined,
        sampleCode: false,
        projenrcTs: true,
      }),
    )(options);

    super(opts);

    configureFeatures<ConstructProject>(
      eslint,
      vscode,
      exportMap({ './.jsii': './.jsii' }),
      logo,
      nodeVersion,
      latestPeerDependencies,
      rosetta,
      integrationTests,
      ensureDependencies,
      preventSelfDependency,
      trustedPublisherFix,
      ignoreApiDocs,
      ensureUpgrades,
      ensureMajorVersions,
      protectAutomationCredentials,
      kodiakAutoApproveLabels,
    )(this, opts);
  }
}
