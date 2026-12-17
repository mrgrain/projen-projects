import { javascript, typescript } from 'projen';
import { automation, defaultOptions, dependencies, ensureDependencies, eslint, exportMap, forceOptions, logo, nodeVersion, packageInfo, preventSelfDependency, release, trustedPublisherFix, upgrades, ensureUpgrades, majorVersions, ensureMajorVersions, latestPeerDependencies, vscode } from './features';
import { protectAutomationCredentials } from './features/automation';
import { optionsMiddleware as workflowNodeVersion } from './features/workflow-node-version';
import type { SvgFile, Wordmark } from './logo';
import type { TypeScriptProjectOptions } from './typescript-project-options';
import { configureFeatures, mergeOptions } from './utils';

/**
 * @pjid ts
 */
export class TypeScriptProject extends typescript.TypeScriptProject {
  public readonly logo?: SvgFile;
  public readonly wordmark?: Wordmark;

  public constructor(options: TypeScriptProjectOptions) {
    const opts = mergeOptions<TypeScriptProjectOptions>(
      packageInfo(),
      majorVersions,
      release,
      automation,
      dependencies(),
      upgrades,
      defaultOptions<typescript.TypeScriptProjectOptions>({
        workflowNodeVersion: 'lts/-2',
        packageManager: javascript.NodePackageManager.NPM,
        typescriptVersion: '6.0.x',
        runner: typescript.TypeScriptRunner.tsx(),
      }),
      forceOptions<typescript.TypeScriptProjectOptions>({
        sampleCode: false,
        projenrcTs: true,
      }),
      workflowNodeVersion,
    )(options);

    super(opts);

    configureFeatures<TypeScriptProject>(
      eslint,
      vscode,
      exportMap(),
      logo,
      nodeVersion,
      latestPeerDependencies,
      ensureDependencies,
      preventSelfDependency,
      trustedPublisherFix,
      ensureUpgrades,
      ensureMajorVersions,
      protectAutomationCredentials,
    )(this, opts);
  }
}
