import type { cdk } from 'projen';
import type { FeatureMiddleware } from '../utils';

/**
 * Compile all code examples with jsii-rosetta in strict mode, so broken examples fail the build.
 */
export const featureMiddleware: FeatureMiddleware<cdk.JsiiProject> = (project) => {
  project.package.addField('jsiiRosetta', { strict: true });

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
