import type { awscdk } from 'projen';
import type { IntegrationTestsOptions } from '../components/IntegrationTests';
import { IntegrationTests } from '../components/IntegrationTests';
import type { FeatureMiddleware } from '../utils';

export interface IntegrationTestsTrait {
  readonly integrationTests?: IntegrationTestsOptions;
  readonly workflowNodeVersion?: string;
}

export const featureMiddleware: FeatureMiddleware<awscdk.AwsCdkConstructLibrary, IntegrationTestsTrait> = (project, options) => {
  new IntegrationTests(project, {
    nodeVersion: options.workflowNodeVersion,
    ...options.integrationTests,
  });

  return project;
};
