import type { javascript } from 'projen';
import type { MajorVersionsOptions } from '../components/MajorVersions';
import { MajorVersions } from '../components/MajorVersions';
import type { FeatureMiddleware, OptionsMiddleware } from '../utils';
import { deepMerge } from '../utils';

export interface MajorVersionsTrait {
  readonly majorVersions?: MajorVersionsOptions;
}

export const optionsMiddleware: OptionsMiddleware<MajorVersionsTrait> = (options) => {
  if (!options.majorVersions) {
    return options;
  }

  const { branch, branches } = options.majorVersions;

  // every branch only releases itself, see MajorVersions
  return deepMerge({
    defaultReleaseBranch: branch,
    majorVersion: branches[branch]?.majorVersion,
    prerelease: branches[branch]?.prerelease,
    minNodeVersion: branches[branch]?.minNodeVersion,
    cdkVersion: branches[branch]?.cdkVersion,
  }, options);
};

export const featureMiddleware: FeatureMiddleware<javascript.NodeProject, MajorVersionsTrait> = (project, options) => {
  if (options.majorVersions) {
    new MajorVersions(project, options.majorVersions);
  }

  return project;
};
