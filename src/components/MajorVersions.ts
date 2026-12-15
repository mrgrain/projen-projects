import { Component, github } from 'projen';
import type { javascript } from 'projen';

/**
 * A branch that releases one major version.
 */
export interface MajorVersionBranch {
  /**
   * The major version released from this branch.
   */
  readonly majorVersion: number;

  /**
   * Release prereleases with this identifier, e.g. `beta`.
   * @default - normal releases
   */
  readonly prerelease?: string;

  /**
   * More npm dist-tags that point to the latest release from this branch.
   * The npm trusted publisher must be allowed to manage dist-tags.
   * @example ['cdk-v2']
   * @default - no extra dist-tags
   */
  readonly npmDistTags?: string[];

  /**
   * The last day this branch is supported, as an ISO 8601 date.
   * After this day, the branch is no longer released.
   * @example '2026-12-31'
   * @default - supported indefinitely
   */
  readonly supportedUntil?: string;
}

/**
 * Release several major versions from separate branches.
 */
export interface MajorVersionsOptions {
  /**
   * The branch of the latest major version.
   * This becomes the default release branch.
   */
  readonly current: string;

  /**
   * All major version branches, including `current`.
   * Older branches are released with the `latest-v<major>` npm dist-tag.
   */
  readonly branches: Record<string, MajorVersionBranch>;
}

/**
 * Release several major versions from separate branches.
 */
export class MajorVersions extends Component {
  /**
   * The names of all branches that are still released.
   * The current branch is always released.
   */
  public static supportedBranchesOf(options: MajorVersionsOptions): string[] {
    return Object.entries(options.branches)
      .filter(([branch, { supportedUntil }]) => branch === options.current || !supportedUntil
        // supported until the end of that day
        || Date.now() < Date.parse(supportedUntil) + 86_400_000)
      .map(([branch]) => branch);
  }

  /**
   * The branch of the latest major version.
   */
  public readonly current: string;

  /**
   * All major version branches, including unsupported ones.
   */
  public readonly branches: Record<string, MajorVersionBranch>;

  /**
   * The names of all branches that are still released.
   */
  public readonly supportedBranches: string[];

  public constructor(public readonly project: javascript.NodeProject, options: MajorVersionsOptions) {
    super(project);

    if (!options.branches[options.current]) {
      throw new Error(`Current branch must be one of the branches. Got: ${options.current}. Available: ${Object.keys(options.branches).sort().join(', ')}`);
    }

    this.current = options.current;
    this.branches = options.branches;
    this.supportedBranches = MajorVersions.supportedBranchesOf(options);
  }

  public preSynthesize(): void {
    for (const branch of this.supportedBranches) {
      const workflow = github.GitHub.of(this.project)?.tryFindWorkflow(branch === this.current ? 'release' : `release-${branch}`);
      if (!workflow) {
        continue;
      }

      this.addNpmDistTags(workflow, this.branches[branch].npmDistTags ?? []);
      this.setGoBranch(workflow, branch);
    }
  }

  private addNpmDistTags(workflow: github.GithubWorkflow, tags: string[]) {
    const job = workflow.getJob('release_npm');
    if (!job || !('steps' in job) || tags.length === 0) {
      return;
    }

    workflow.updateJob('release_npm', {
      ...job,
      steps: [...job.steps, {
        name: 'Add npm dist-tags',
        run: [
          'version=$(cat dist/version.txt 2>/dev/null || cat dist.old/version.txt)',
          // dist-tags with trusted publishing need npm 11.21 or later
          ...tags.map(tag => `npx -y npm@latest dist-tag add ${this.project.package.packageName}@$version ${tag}`),
        ].join('\n'),
      }],
    });
  }

  private setGoBranch(workflow: github.GithubWorkflow, branch: string) {
    const job = workflow.getJob('release_golang');
    if (!job || !('steps' in job)) {
      return;
    }

    workflow.updateJob('release_golang', {
      ...job,
      steps: job.steps.map(step => step.env && 'GIT_USER_NAME' in step.env
        ? { ...step, env: { ...step.env, GIT_BRANCH: branch } }
        : step),
    });
  }
}
