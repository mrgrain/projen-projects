import type { Project } from 'projen';
import { NodeVersion } from '../components/NodeVersion';
import type { FeatureMiddleware } from '../utils';

export interface ProjectTrait {
  readonly minNodeVersion?: string;
}

export const featureMiddleware: FeatureMiddleware<Project & ProjectTrait> = (project, options) => {
  new NodeVersion(project, {
    versionSpec: options.workflowNodeVersion ?? project.minNodeVersion,
  });

  return project;
};
