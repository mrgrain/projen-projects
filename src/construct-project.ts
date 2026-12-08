import { awscdk, javascript, typescript } from 'projen';
import type { ConstructProjectOptions } from './construct-project-options';
import { defaultOptions } from './features';

/**
 * @pjid construct
 */
export class ConstructProject extends awscdk.AwsCdkConstructLibrary {
  public constructor(options: ConstructProjectOptions) {
    super(defaultOptions<awscdk.AwsCdkConstructLibraryOptions>({
      packageManager: javascript.NodePackageManager.NPM,
      runner: typescript.TypeScriptRunner.tsx(),
    })(options));
  }
}
