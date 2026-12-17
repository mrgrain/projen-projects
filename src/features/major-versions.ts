import type { awscdk, javascript } from 'projen';
import type { ConstructMajorVersionsOptions, JsiiMajorVersionsOptions, MajorVersionBranch, MajorVersionsOptions } from '../components/MajorVersions';
import { MajorVersions } from '../components/MajorVersions';
import { NodeVersion } from '../components/NodeVersion';
import { VersionsFile } from '../components/VersionsFile';
import type { FeatureMiddleware, OptionsMiddleware } from '../utils';
import { deepMerge } from '../utils';

export interface MajorVersionsTrait {
  readonly majorVersions?: MajorVersionsOptions;
}

export interface JsiiMajorVersionsTrait {
  readonly majorVersions?: JsiiMajorVersionsOptions;
}

export interface ConstructMajorVersionsTrait {
  readonly majorVersions?: ConstructMajorVersionsOptions;
}

/**
 * The entry of the branch this configuration is for.
 */
function ownBranch<T extends MajorVersionBranch>(options: { majorVersions?: { branch: string; branches: Record<string, T> } }): T | undefined {
  return options.majorVersions?.branches[options.majorVersions.branch];
}

/**
 * Sets the project options of this branch from its entry.
 * Each project type adds its own fields, options set in the projenrc win.
 */
export const optionsMiddleware: OptionsMiddleware<MajorVersionsTrait> = (options) => {
  const own = ownBranch(options);
  if (!options.majorVersions || !own) {
    return options;
  }

  // every branch only releases itself, see MajorVersions
  return deepMerge({
    defaultReleaseBranch: options.majorVersions.branch,
    majorVersion: own.majorVersion,
    prerelease: own.prerelease,
    // package.json needs a version, not an alias like lts/-2
    minNodeVersion: own.minNodeVersion && NodeVersion.specToVersion(own.minNodeVersion),
    // workflows also run on the minimum version
    workflowNodeVersion: own.workflowNodeVersion ?? own.minNodeVersion,
    typescriptVersion: own.typescriptVersion,
    versionrcOptions: {
      releaseCommitMessageFormat: options.majorVersions.releaseCommitMessageFormat ?? MajorVersions.RELEASE_COMMIT_MESSAGE_FORMAT,
    },
  }, options);
};

export const jsiiOptionsMiddleware: OptionsMiddleware<JsiiMajorVersionsTrait> = (options) => deepMerge({
  jsiiVersion: ownBranch(options)?.jsiiVersion,
}, options);

export const constructOptionsMiddleware: OptionsMiddleware<ConstructMajorVersionsTrait & { cdkVersion?: string }> = (options) => {
  const cdkVersion = options.cdkVersion ?? ownBranch(options)?.minCdkVersion;
  if (!cdkVersion) {
    throw new Error('Set cdkVersion, or minCdkVersion on the majorVersions entry of this branch.');
  }
  return { ...options, cdkVersion };
};

export const featureMiddleware: FeatureMiddleware<javascript.NodeProject, MajorVersionsTrait> = (project, options) => {
  if (!options.majorVersions) {
    return project;
  }

  new MajorVersions(project, options.majorVersions);
  addColumn(project, 'Node.js', options.majorVersions.branches, ({ minNodeVersion }) => {
    if (!minNodeVersion) {
      return undefined;
    }
    const version = NodeVersion.specToVersion(minNodeVersion);
    return version === minNodeVersion ? `>= ${version}` : `${minNodeVersion}\n(currently >= ${version})`;
  });

  return project;
};

export const constructFeatureMiddleware: FeatureMiddleware<awscdk.AwsCdkConstructLibrary, ConstructMajorVersionsTrait> = (project, options) => {
  // the same range projen uses for the aws-cdk-lib peer dependency
  // the CDK version matters most to construct users, so it comes first
  addColumn(project, 'AWS CDK', options.majorVersions?.branches ?? {}, ({ minCdkVersion }) => minCdkVersion && `^${minCdkVersion}`, 0);

  return project;
};

/**
 * Add a column to `VERSIONS.md`, if any branch has a value for it.
 */
function addColumn<T extends MajorVersionBranch>(
  project: javascript.NodeProject,
  heading: string,
  branches: Record<string, T>,
  cell: (branch: T) => string | undefined,
  position?: number,
) {
  const values = Object.fromEntries(Object.entries(branches)
    .map(([name, branch]): [string, string | undefined] => [name, cell(branch)])
    .filter((entry): entry is [string, string] => entry[1] !== undefined));

  if (Object.keys(values).length > 0) {
    VersionsFile.of(project)?.addColumn(heading, values, position);
  }
}
