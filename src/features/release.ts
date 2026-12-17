import type { cdk } from 'projen';
import { JsonPatch, ReleasableCommits, javascript, github } from 'projen';
import type { TypeScriptProjectOptions } from '../typescript-project-options';
import type { FeatureMiddleware, OptionsMiddleware } from '../utils';
import { deepMerge, ifSet, noEmpties } from '../utils';

export interface ReleaseOptionsTrait {
  readonly release?: TypeScriptProjectOptions['release'];
  readonly npmTrustedPublishing?: TypeScriptProjectOptions['npmTrustedPublishing'];
  readonly publishToPypi?: cdk.JsiiPythonTarget;
  readonly publishToNuget?: cdk.JsiiDotNetTarget;
  readonly releaseEnvironment?: TypeScriptProjectOptions['releaseEnvironment'];
  readonly projenrcTsOptions?: TypeScriptProjectOptions['projenrcTsOptions'];
  readonly releasableCommitTypes?: string[];
  readonly releasableCommits?: ReleasableCommits;
}

export const optionsMiddleware: OptionsMiddleware<ReleaseOptionsTrait> = (options) => deepMerge({
  release: options.release ?? false,
  defaultReleaseBranch: 'main',
  releaseToNpm: options.release ?? false,
  npmTrustedPublishing: options.npmTrustedPublishing ?? true,
  publishToPypi: ifSet(options.publishToPypi, { trustedPublishing: true }),
  publishToNuget: ifSet(options.publishToNuget, { trustedPublishing: true }),
  releaseEnvironment: options.releaseEnvironment ?? 'release',
  npmAccess: javascript.NpmAccess.PUBLIC,
  npmIgnoreOptions: {
    ignorePatterns: noEmpties([
      options.projenrcTsOptions?.filename ?? '.projenrc.ts',
      options.projenrcTsOptions?.projenCodeDir ?? 'projenrc',
      '.gitattributes',
      '.kodiak.toml',
      '/CONTRIBUTING.md',
      '/SECURITY.md',
    ]),
  },
  releasableCommits: options.releasableCommits ?? ReleasableCommits.ofType((options.releasableCommitTypes ?? RELEASABLE_COMMIT_TYPES_DEFAULT).sort(), '.'),
}, options);

export const RELEASABLE_COMMIT_TYPES_DEFAULT = ['feat', 'fix', 'revert'];

/**
 * The API reference is generated for the repository, the package has the jsii assembly for that.
 */
export const ignoreApiDocs: FeatureMiddleware<cdk.JsiiProject, Pick<cdk.JsiiProjectOptions, 'docgen' | 'docgenFilePath'>> = (project, options) => {
  if (options.docgen ?? true) {
    project.addPackageIgnore(`/${options.docgenFilePath ?? 'API.md'}`);
  }
  return project;
};

export const trustedPublisherFix: FeatureMiddleware<javascript.NodeProject, ReleaseOptionsTrait> = (project, options) => {
  if (options.release && options.npmTrustedPublishing) {
    github.GitHub.of(project)?.tryFindWorkflow('release')?.file?.patch(
      JsonPatch.replace('/jobs/release_npm/steps/0/with/node-version', '24.x'),
    );
  }
  return project;
};
