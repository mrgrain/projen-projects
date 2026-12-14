import { awscdk, javascript, typescript } from 'projen';
import type { ConstructProjectOptions } from './construct-project-options';
import { ensureUpgrades, defaultOptions, upgrades } from './features';
import { configureFeatures, mergeOptions } from './utils';

/**
 * @pjid construct
 */
export class ConstructProject extends awscdk.AwsCdkConstructLibrary {
  public constructor(options: ConstructProjectOptions) {
    const opts = mergeOptions<ConstructProjectOptions>(
      upgrades,
      defaultOptions<awscdk.AwsCdkConstructLibraryOptions>({
        packageManager: javascript.NodePackageManager.NPM,
        runner: typescript.TypeScriptRunner.tsx(),
      }),
    )(options);

    super(opts);

    configureFeatures<ConstructProject>(
      ensureUpgrades,
    )(this, opts);
  }
}
