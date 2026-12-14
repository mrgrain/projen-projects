import type { cdk } from 'projen';
import type { FeatureMiddleware } from '../utils';

export interface RosettaTrait {
  readonly rosettaStrict?: boolean;
}

/**
 * Compile all code examples with jsii-rosetta, by default in strict mode so broken examples fail the build.
 */
export const featureMiddleware: FeatureMiddleware<cdk.JsiiProject, RosettaTrait> = (project, options) => {
  project.package.addField('jsiiRosetta', { strict: options.rosettaStrict ?? true });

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
