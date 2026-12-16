import { Component, DependencyType } from 'projen';
import type { javascript } from 'projen';
import type { FeatureMiddleware } from '../utils';

export interface LatestPeerDependenciesTrait {
  readonly testLatestPeerDependencies?: boolean;
  readonly workflowNodeVersion?: string;
}

/**
 * Builds and tests the project against the latest versions of its peer dependencies.
 *
 * Users can install any version in the peer dependency range, but the project is only tested against the pinned one.
 * A new release of a peer dependency can break the project without any change to it.
 */
class LatestPeerDependencies extends Component {
  public constructor(public readonly project: javascript.NodeProject, private readonly nodeVersion?: string) {
    super(project);
  }

  public preSynthesize(): void {
    // peer dependencies can still be added after the project is created
    const peers = this.project.deps.all.filter(dep => dep.type === DependencyType.PEER).map(dep => dep.name);
    if (peers.length === 0) {
      return;
    }

    // projen pins peer dependencies as dev dependencies too, and ncu only upgrades one of them per run
    const ncu = (dep: string) => `npx npm-check-updates@22 --upgrade --target=latest --dep=${dep} --filter=${peers.join(',')}`;
    this.project.buildWorkflow?.addPostBuildJobCommands('test-latest-peer-deps', [
      ncu('dev'),
      ncu('peer'),
      this.project.package.installAndUpdateLockfileCommand,
      this.project.runTaskCommand(this.project.compileTask),
      this.project.runTaskCommand(this.project.testTask),
    ], {
      checkoutRepo: true,
      installDeps: true,
      // the same Node.js version as the build job
      tools: { node: { version: this.nodeVersion ?? this.project.package.minNodeVersion ?? 'lts/*' } },
    });
  }
}

export const featureMiddleware: FeatureMiddleware<javascript.NodeProject, LatestPeerDependenciesTrait> = (project, options) => {
  if (options.testLatestPeerDependencies ?? false) {
    new LatestPeerDependencies(project, options.workflowNodeVersion);
  }

  return project;
};
