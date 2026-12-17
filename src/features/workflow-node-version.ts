import { NodeVersion } from '../components/NodeVersion';
import type { OptionsMiddleware } from '../utils';

export interface WorkflowNodeVersionTrait {
  readonly workflowNodeVersion?: string;
}

/**
 * Write the version a Node.js alias like `lts/-2` currently stands for into workflows.
 * The version moves with the alias when mrpj is upgraded, so workflow runs stay reproducible in between.
 */
export const optionsMiddleware: OptionsMiddleware<WorkflowNodeVersionTrait> = (options) => ({
  ...options,
  workflowNodeVersion: options.workflowNodeVersion && NodeVersion.specToVersion(options.workflowNodeVersion),
});
