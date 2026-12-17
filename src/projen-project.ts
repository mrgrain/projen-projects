import { cdk, javascript, typescript } from 'projen';
import { automation, defaultOptions, dependencies, ensureDependencies, eslint, exportMap, forceOptions, logo, nodeVersion, packageInfo, preventSelfDependency, release, rosetta, trustedPublisherFix, ignoreApiDocs, upgrades, ensureUpgrades, majorVersions, ensureMajorVersions, latestPeerDependencies, vscode } from './features';
import { protectAutomationCredentials } from './features/automation';
import { optionsMiddleware as workflowNodeVersion } from './features/workflow-node-version';
import type { SvgFile, Wordmark } from './logo';
import type { ProjenProjectOptions } from './projen-project-options';
import { configureFeatures, mergeOptions } from './utils';

/**
 * A project to create new projen projects & components
 * @pjid projen
 */
export class ProjenProject extends cdk.JsiiProject {
  public readonly logo?: SvgFile;
  public readonly wordmark?: Wordmark;

  public constructor(options: ProjenProjectOptions) {
    const opts = mergeOptions<ProjenProjectOptions>(
      packageInfo(),
      majorVersions,
      release,
      automation,
      dependencies({
        projenVersion: options.projenVersion ?? '0.x >=0.105.0',
        devDeps: ['@mrgrain/jsii-struct-builder', '@jsii/spec', 'jsii-docgen@^10'],
        peerDeps: ['constructs@^10.5.0'],
        peerDependencyOptions: {
          pinnedDevDependency: false,
        },
      }),
      upgrades,
      defaultOptions<cdk.JsiiProjectOptions>({
        // Jest supports projen's ESM-only dependencies from Node 24.9
        workflowNodeVersion: 'lts/-1',
        packageManager: javascript.NodePackageManager.NPM,
        runner: typescript.TypeScriptRunner.tsx(),
        jestOptions: {
          experimentalVmModules: true,
        },
      }),
      forceOptions<cdk.JsiiProjectOptions>({
        author: options.authorName,
        authorUrl: undefined,
        sampleCode: false,
        projenrcTs: true,
        jsiiVersion: '6.0.x',
        typescriptVersion: '6.0.x',
        // only sets the projen peer dependency, the dev dependency stays upgradable
        projenVersion: undefined,
      }),
      workflowNodeVersion,
    )(options);

    super(opts);

    configureFeatures<ProjenProject>(
      eslint,
      vscode,
      exportMap({ './.jsii': './.jsii' }),
      logo,
      nodeVersion,
      latestPeerDependencies,
      rosetta,
      ensureDependencies,
      preventSelfDependency,
      trustedPublisherFix,
      ignoreApiDocs,
      ensureUpgrades,
      ensureMajorVersions,
      protectAutomationCredentials,
    )(this, opts);
  }
}
