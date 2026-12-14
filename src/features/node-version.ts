import type { javascript } from 'projen';
import { NodeVersion } from '../components/NodeVersion';
import type { FeatureMiddleware } from '../utils';

export const featureMiddleware: FeatureMiddleware<javascript.NodeProject> = (project, options) => {
  new NodeVersion(project, {
    versionSpec: options.workflowNodeVersion ?? project.minNodeVersion,
  });

  return project;
};
