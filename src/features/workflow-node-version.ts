import { NodeVersion } from '../components/NodeVersion';
import type { OptionsMiddleware } from '../utils';

export interface WorkflowNodeVersionTrait {
  readonly workflowNodeVersion?: string;
}

/**
 * Write the version a Node.js alias like `lts/-2` currently stands for into workflows, as `24.x`.
 * The version moves with the alias when mrpj is upgraded, so workflow runs stay reproducible in between.
 * Versions that aren't aliases are kept as written.
 */
export const optionsMiddleware: OptionsMiddleware<WorkflowNodeVersionTrait> = (options) => ({
  ...options,
  workflowNodeVersion: options.workflowNodeVersion && resolveAlias(options.workflowNodeVersion),
});

function resolveAlias(versionSpec: string): string {
  const version = NodeVersion.specToVersion(versionSpec);
  return version === versionSpec ? versionSpec : `${version}.x`;
}
