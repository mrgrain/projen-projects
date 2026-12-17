import type { javascript } from 'projen';
import { NodeVersion } from '../components/NodeVersion';
import type { FeatureMiddleware } from '../utils';

export interface NodeVersionTrait {
  readonly workflowNodeVersion?: string;
  readonly setNodeEngineVersion?: boolean;
}

export const featureMiddleware: FeatureMiddleware<javascript.NodeProject, NodeVersionTrait> = (project, options) => {
  new NodeVersion(project, {
    versionSpec: options.workflowNodeVersion ?? project.minNodeVersion,
  });

  if (options.setNodeEngineVersion === false) {
    project.package.file.addOverride('engines.node', undefined);
  }

  return project;
};
