import type { cdk } from 'projen';
import type { FeatureMiddleware } from '../utils';

export interface RosettaTrait {
  readonly rosettaStrict?: boolean;
  readonly rosettaExampleDependencies?: Record<string, string>;
}

/**
 * Compile all code examples with jsii-rosetta, by default in strict mode so broken examples fail the build.
 */
export const featureMiddleware: FeatureMiddleware<cdk.JsiiProject, RosettaTrait> = (project, options) => {
  project.package.addField('jsiiRosetta', {
    strict: options.rosettaStrict ?? true,
    ...(options.rosettaExampleDependencies ? { exampleDependencies: options.rosettaExampleDependencies } : {}),
  });

  const rosetta = project.addTask('rosetta', {
    description: 'Compile code examples with jsii-rosetta',
    exec: 'jsii-rosetta extract',
  });
  project.postCompileTask.prependSpawn(rosetta);

  project.addGitIgnore('.jsii.tabl.json');
  project.addPackageIgnore('.jsii.tabl.json');
  project.addPackageIgnore('/rosetta/');

  return project;
};
