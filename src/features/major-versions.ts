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

  const { current, branches } = options.majorVersions;

  return deepMerge({
    defaultReleaseBranch: current,
    majorVersion: branches[current]?.majorVersion,
    prerelease: branches[current]?.prerelease,
    releaseBranches: Object.fromEntries(MajorVersions.supportedBranchesOf(options.majorVersions)
      .filter(branch => branch !== current)
      .map(branch => [branch, {
        majorVersion: branches[branch].majorVersion,
        prerelease: branches[branch].prerelease,
        npmDistTag: `latest-v${branches[branch].majorVersion}`,
      }])),
  }, options);
};

export const featureMiddleware: FeatureMiddleware<javascript.NodeProject, MajorVersionsTrait> = (project, options) => {
  if (options.majorVersions) {
    new MajorVersions(project, options.majorVersions);
  }

  return project;
};
