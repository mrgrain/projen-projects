import type { javascript, Project, Task } from 'projen';
import { Component, github, JsonPatch, release } from 'projen';
import { VersionsFile } from './VersionsFile';

/**
 * Render a GitHub expression, as plain text if it is a string literal.
 */
function renderExpression(expression: string): string {
  const literal = /^'([^']*)'$/.exec(expression);
  return literal ? literal[1] : `\${{ ${expression} }}`;
}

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
   * The last day this branch is supported.
   * After this day, the default branch no longer releases it on a schedule.
   * @default - supported indefinitely
   */
  readonly supportedUntil?: Date;

  /**
   * Release this branch on a schedule instead of on every push, as a cron expression.
   *
   * A scheduled workflow on the default branch tags the next version and pushes the changelog to the branch.
   * The release workflow then runs for the new tag.
   * Pushing the tag needs the projen credentials, because tags pushed with `GITHUB_TOKEN` don't start workflows.
   *
   * @example '0 5 1,15 * *'
   * @default - released on every push
   */
  readonly releaseSchedule?: string;

  /**
   * The minimum Node.js version of this major version.
   * Sets `minNodeVersion` on this branch, and is shown in `VERSIONS.md`.
   * Supports aliases like `lts/-2`, which are resolved to the version they currently stand for.
   * @example 'lts/-2'
   * @default - the `minNodeVersion` project option
   */
  readonly minNodeVersion?: string;

  /**
   * The Node.js version workflows run with on this branch.
   * Sets `workflowNodeVersion` on this branch.
   * @default - `minNodeVersion` of this branch if set, otherwise the `workflowNodeVersion` project option
   */
  readonly workflowNodeVersion?: string;

  /**
   * The TypeScript version this major version is built with.
   * Sets `typescriptVersion` on this branch.
   * @default - the `typescriptVersion` project option
   */
  readonly typescriptVersion?: string;
}

/**
 * A branch that releases one major version of a jsii project.
 */
export interface JsiiMajorVersionBranch extends MajorVersionBranch {
  /**
   * The jsii version this major version is built with.
   * Sets `jsiiVersion` on this branch.
   * @default - the `jsiiVersion` project option
   */
  readonly jsiiVersion?: string;
}

/**
 * A branch that releases one major version of a construct library.
 */
export interface ConstructMajorVersionBranch extends JsiiMajorVersionBranch {
  /**
   * The minimum AWS CDK version of this major version.
   * Sets `cdkVersion` on this branch, and is shown in `VERSIONS.md`.
   * @example '2.51.0'
   * @default - the `cdkVersion` project option
   */
  readonly minCdkVersion?: string;
}

/**
 * Options shared by all project types.
 * Not exported, jsii copies the fields into each options struct.
 */
interface MajorVersionsBaseOptions {
  /**
   * The branch this projen configuration is for.
   * Every major version branch sets this to its own name, and it becomes the default release branch.
   */
  readonly branch: string;

  /**
   * Whether this branch releases the latest major version.
   *
   * Releases of the latest major version get the `latest` npm dist-tag, all others get `latest-v<major>`.
   *
   * @default - decided at release time: the latest major version is released from the repository's default branch
   */
  readonly latest?: boolean;

  /**
   * The commit message of the changelog commit a scheduled release pushes to its branch.
   * `{{currentTag}}` is replaced with the released version.
   * @default 'chore: release and changelog for {{currentTag}}'
   */
  readonly releaseCommitMessageFormat?: string;

  /**
   * Don't release a scheduled branch when its last commit message matches this regular expression.
   * Messages of squash-merged pull requests, which end in `(#<number>)`, never match.
   * @default '^chore: release and changelog for [0-9]'
   */
  readonly skipReleasePattern?: string;

  /**
   * Prerelease identifiers to choose from when running the auto-tag workflow of a scheduled branch by hand.
   * Scheduled runs make full releases, and branches with a `prerelease` always release that prerelease.
   * Prereleases are published with the `next-v<major>` npm dist-tag.
   * @default ['rc', 'beta', 'alpha']
   */
  readonly prereleaseIdentifiers?: string[];

  /**
   * Add a `VERSIONS.md` file that lists all major versions and how long they are supported.
   * Use `VersionsFile.of(project)` to add more columns.
   * @default false
   */
  readonly versionsFile?: boolean;
}

/**
 * Release several major versions from separate branches.
 */
export interface MajorVersionsOptions extends MajorVersionsBaseOptions {
  /**
   * Major version branches, including `branch`.
   * The default branch needs to list every branch with a `releaseSchedule`, because scheduled workflows only run from the default branch.
   * The entry of `branch` sets the project options of this branch.
   */
  readonly branches: Record<string, MajorVersionBranch>;
}

/**
 * Release several major versions of a jsii project from separate branches.
 */
export interface JsiiMajorVersionsOptions extends MajorVersionsBaseOptions {
  /**
   * Major version branches, including `branch`.
   * The default branch needs to list every branch with a `releaseSchedule`, because scheduled workflows only run from the default branch.
   * The entry of `branch` sets the project options of this branch.
   */
  readonly branches: Record<string, JsiiMajorVersionBranch>;
}

/**
 * Release several major versions of a construct library from separate branches.
 */
export interface ConstructMajorVersionsOptions extends MajorVersionsBaseOptions {
  /**
   * Major version branches, including `branch`.
   * The default branch needs to list every branch with a `releaseSchedule`, because scheduled workflows only run from the default branch.
   * The entry of `branch` sets the project options of this branch.
   */
  readonly branches: Record<string, ConstructMajorVersionBranch>;
}

/**
 * Release several major versions from separate branches.
 */
export class MajorVersions extends Component {
  /**
   * The default commit message of changelog commits.
   */
  public static readonly RELEASE_COMMIT_MESSAGE_FORMAT = 'chore: release and changelog for {{currentTag}}';

  /**
   * The major versions of a project, if it has them.
   */
  public static of(project: Project): MajorVersions | undefined {
    return project.components.find((c): c is MajorVersions => c instanceof MajorVersions);
  }

  /**
   * The names of all branches that are still released.
   * The branch of this configuration is always released.
   */
  public static supportedBranchesOf(options: MajorVersionsOptions): string[] {
    return Object.entries(options.branches)
      .filter(([branch, { supportedUntil }]) => branch === options.branch || !supportedUntil
        // supported until the end of that day
        || Date.now() < supportedUntil.getTime() + 86_400_000)
      .map(([branch]) => branch);
  }

  /**
   * The branch this projen configuration is for.
   */
  public readonly branch: string;

  /**
   * Whether this branch releases the latest major version.
   * Undefined if this is decided at release time.
   */
  public readonly latest?: boolean;

  /**
   * All major version branches, including unsupported ones.
   */
  public readonly branches: Record<string, MajorVersionBranch>;

  /**
   * The names of all branches that are still released.
   */
  public readonly supportedBranches: string[];

  private readonly releaseCommitMessageFormat: string;
  private readonly skipReleasePattern: string;
  private readonly prereleaseIdentifiers: string[];
  private readonly releaseFromTagTask?: Task;

  public constructor(public readonly project: javascript.NodeProject, options: MajorVersionsOptions) {
    super(project);

    if (!options.branches[options.branch]) {
      throw new Error(`Branch must be one of the branches. Got: ${options.branch}. Available: ${Object.keys(options.branches).sort().join(', ')}`);
    }

    this.branch = options.branch;
    this.latest = options.latest;
    this.branches = options.branches;
    this.supportedBranches = MajorVersions.supportedBranchesOf(options);
    this.releaseCommitMessageFormat = options.releaseCommitMessageFormat ?? MajorVersions.RELEASE_COMMIT_MESSAGE_FORMAT;
    this.skipReleasePattern = options.skipReleasePattern ?? '^chore: release and changelog for [0-9]';
    this.prereleaseIdentifiers = options.prereleaseIdentifiers ?? ['rc', 'beta', 'alpha'];

    if (options.versionsFile) {
      new VersionsFile(project, this);
    }

    const projectRelease = project.release;
    const scheduled = this.supportedBranches.filter(branch => this.branches[branch].releaseSchedule);
    if (projectRelease && scheduled.length > 0) {
      this.releaseFromTagTask = this.addReleaseFromTagTask(projectRelease.artifactsDirectory);
      this.skipReleaseCommits('bump');
      for (const branch of scheduled) {
        this.addAutoTagWorkflow(projectRelease, branch);
      }
    }
  }

  /**
   * The npm dist-tags published for the supported branches, mapped to their branch.
   *
   * The latest major version gets `latest`, all others get `latest-v<major>`.
   * Each branch also gets its extra `npmDistTags`.
   * Branches with a `prerelease` only get `next-v<major>`.
   * If `latest` is not set, the latest major version is the highest supported one that isn't a prerelease.
   */
  public get npmDistTags(): Record<string, string> {
    const latest = this.latestBranch();
    const tags: Record<string, string> = {};
    for (const branch of this.supportedBranches) {
      const { majorVersion, prerelease, npmDistTags = [] } = this.branches[branch];
      if (prerelease) {
        tags[`next-v${majorVersion}`] = branch;
        continue;
      }
      tags[branch === latest ? 'latest' : `latest-v${majorVersion}`] = branch;
      for (const tag of npmDistTags) {
        tags[tag] = branch;
      }
    }
    return tags;
  }

  public preSynthesize(): void {
    // GitHub runs the release workflow from the branch that was pushed to, so each branch only needs its own
    const workflow = github.GitHub.of(this.project)?.tryFindWorkflow('release');
    if (!workflow) {
      return;
    }

    this.setNpmDistTag(workflow);
    this.addNpmDistTags(workflow);
    this.setGoBranch(workflow, this.branch);

    if (this.branches[this.branch].releaseSchedule) {
      this.releaseFromTag(workflow, this.branch);
    }
  }

  /**
   * A scheduled workflow that bumps the version of a branch, pushes the changelog commit and tags it.
   * The workflow only runs from the default branch, but checks out the release branch.
   */
  private addAutoTagWorkflow(projectRelease: release.Release, branch: string) {
    const gh = github.GitHub.of(this.project);
    const bump = this.project.tasks.tryFind('bump');
    const { releaseSchedule } = this.branches[branch];
    if (!gh || !bump || !releaseSchedule) {
      return;
    }

    const artifacts = projectRelease.artifactsDirectory;
    const tagRelease = projectRelease.publisher.publishToGit({
      changelogFile: `${artifacts}/changelog.md`,
      versionFile: `${artifacts}/version.txt`,
      releaseTagFile: `${artifacts}/releasetag.txt`,
      projectChangelogFile: 'CHANGELOG.md',
      gitBranch: branch,
      releaseCommitMessageFormat: this.releaseCommitMessageFormat,
    });
    this.skipReleaseCommits(tagRelease.name);

    const credentials = gh.projenCredentials;
    const shouldRelease = "steps.last_commit.outputs.skip != 'true'";
    const choosePrerelease = !this.branches[branch].prerelease && this.prereleaseIdentifiers.length > 0;
    const workflow = gh.addWorkflow(`auto-tag-${branch}`);
    workflow.on({
      schedule: [{ cron: releaseSchedule }],
      workflowDispatch: {
        inputs: {
          ...(choosePrerelease ? {
            prerelease: {
              description: 'Release a prerelease with this identifier',
              type: 'choice',
              options: ['none', ...this.prereleaseIdentifiers],
              default: 'none',
              required: false,
            },
          } : {}),
          dry_run: {
            description: 'Show the version and changelog without releasing',
            type: 'boolean',
            default: 'false',
            required: false,
          },
        },
      },
    });
    workflow.addJob('tag', {
      name: `Tag the next ${branch} release`,
      ...gh.runsOnConfig(),
      environment: credentials.environment,
      permissions: { contents: github.workflows.JobPermission.READ },
      env: { CI: 'true' },
      steps: [
        ...credentials.setupSteps,
        github.WorkflowSteps.checkout({
          with: { ref: branch, fetchDepth: 0, token: credentials.tokenRef },
        }),
        github.WorkflowSteps.setupGitIdentity({
          gitIdentity: { name: 'github-actions[bot]', email: '41898282+github-actions[bot]@users.noreply.github.com' },
        }),
        ...this.project.renderWorkflowSetup(),
        {
          name: 'Check last commit',
          id: 'last_commit',
          env: { SKIP_RELEASE_PATTERN: this.skipReleasePattern },
          run: `if ${this.lastCommitMatches('"$SKIP_RELEASE_PATTERN"')}; then echo "skip=true" >> $GITHUB_OUTPUT; fi`,
        },
        {
          name: 'Bump version',
          if: shouldRelease,
          env: {
            ...this.versionEnv(branch),
            // scheduled runs have no inputs and make a full release
            ...(choosePrerelease ? { PRERELEASE: "${{ inputs.prerelease != 'none' && inputs.prerelease || '' }}" } : {}),
          },
          run: this.project.runTaskCommand(bump),
        },
        // without releasable changes, the bump keeps the version of the last release
        github.WorkflowSteps.tagExists(`$(cat ${artifacts}/releasetag.txt)`, {
          name: 'Check if version has already been tagged',
          id: 'tag_exists',
          if: shouldRelease,
        }),
        {
          name: 'Push changelog and tag',
          if: `${shouldRelease} && steps.tag_exists.outputs.exists != 'true' && !inputs.dry_run`,
          run: this.project.runTaskCommand(tagRelease),
        },
        {
          name: 'Show the release',
          if: 'inputs.dry_run',
          env: {
            SKIP: '${{ steps.last_commit.outputs.skip }}',
            TAG_EXISTS: '${{ steps.tag_exists.outputs.exists }}',
          },
          run: [
            'if [ "$SKIP" = "true" ]; then',
            '  echo "Nothing to release, the last commit is a release." >> $GITHUB_STEP_SUMMARY',
            'elif [ "$TAG_EXISTS" = "true" ]; then',
            `  echo "Nothing to release, $(cat ${artifacts}/releasetag.txt) is already tagged." >> $GITHUB_STEP_SUMMARY`,
            'else',
            `  cat ${artifacts}/changelog.md >> $GITHUB_STEP_SUMMARY`,
            'fi',
          ].join('\n'),
        },
      ],
    });
  }

  /**
   * Run the release workflow of a branch for its version tags instead of for pushes.
   * The tag already exists when the workflow runs, so the release re-releases the version of that tag.
   */
  private releaseFromTag(workflow: github.GithubWorkflow, branch: string) {
    const job = workflow.getJob('release');
    const task = this.releaseFromTagTask;
    if (!job || !('steps' in job) || !task) {
      return;
    }

    const releaseTask = ['main', 'master'].includes(branch) ? 'release' : `release:${branch}`;
    workflow.file?.patch(JsonPatch.replace('/on', {
      push: { tags: [`v${this.branches[branch].majorVersion}.*`] },
    }));
    workflow.updateJob('release', {
      ...job,
      steps: job.steps
        // the tag that started the workflow always exists
        .filter(step => step.id !== 'check_tag_exists')
        .map(step => {
          if (step.run === `npx projen ${releaseTask}`) {
            return { ...step, env: { ...step.env, ...this.versionEnv(branch), RELEASE_TAG: '${{ github.ref_name }}' }, run: this.project.runTaskCommand(task) };
          }
          if (step.id === 'git_remote') {
            // annotated tags need to be resolved to their commit
            return { ...step, run: 'echo "latest_commit=$(git ls-remote origin "$GITHUB_REF^{}" | cut -f1)" >> $GITHUB_OUTPUT\ncat $GITHUB_OUTPUT' };
          }
          return step;
        }),
    });
  }

  private addReleaseFromTagTask(artifacts: string): Task {
    const bump = this.project.tasks.tryFind('bump');
    const task = this.project.addTask('release:tag', {
      description: 'Prepare a release for the version tag in $RELEASE_TAG',
      env: {
        ...bump?.envVars,
        RELEASE: 'true',
        // re-release the latest version, which is the tag on HEAD
        BUMP_TYPE: 'none',
      },
    });
    task.exec(`rm -fr ${artifacts}`);
    task.addSteps(
      { builtin: 'release/resolve-latest-tag', outputEnv: 'LATEST_TAG' },
      { builtin: 'release/apply-version-bump' },
    );
    task.exec(`[ "$(cat ${artifacts}/releasetag.txt)" = "$RELEASE_TAG" ] || (echo "$RELEASE_TAG is not the latest tag of this major version" && exit 1)`);
    task.spawn(this.project.buildTask);
    const unbump = this.project.tasks.tryFind('unbump');
    if (unbump) {
      task.spawn(unbump);
    }
    task.exec(release.Release.ANTI_TAMPER_CMD);
    return task;
  }

  /**
   * A command that succeeds if the message of the last commit matches the pattern.
   * Squash-merged pull requests end in `(#<number>)` and never match.
   */
  private lastCommitMatches(pattern: string): string {
    return `git log -1 --format=%s | grep -vE '\\(#[0-9]+\\)$' | grep -qE ${pattern}`;
  }

  /**
   * Skip a task after a changelog commit.
   * projen skips it for any commit message with `chore(release):`, which pull requests can have too.
   */
  private skipReleaseCommits(taskName: string) {
    const pattern = `'${this.skipReleasePattern.split("'").join("'\\''")}'`;
    this.project.tryFindObjectFile('.projen/tasks.json')?.patch(
      JsonPatch.replace(`/tasks/${JsonPatch.escapePath(taskName)}/condition`, `! ${this.lastCommitMatches(pattern)}`),
    );
  }

  /**
   * Environment for projen's version tasks to work on the given branch.
   */
  private versionEnv(branch: string): Record<string, string> {
    const { majorVersion, prerelease } = this.branches[branch];
    return {
      MAJOR: majorVersion.toString(),
      ...(prerelease ? { PRERELEASE: prerelease } : {}),
    };
  }

  private latestBranch(): string | undefined {
    if (this.latest) {
      return this.branch;
    }
    return this.supportedBranches
      .filter(branch => !this.branches[branch].prerelease && !(this.latest === false && branch === this.branch))
      .sort((a, b) => this.branches[b].majorVersion - this.branches[a].majorVersion)[0];
  }

  /**
   * Publish the latest major version with `latest`, all others with `latest-v<major>` and prereleases with `next-v<major>`.
   */
  private setNpmDistTag(workflow: github.GithubWorkflow) {
    const job = workflow.getJob('release_npm');
    if (!job || !('steps' in job)) {
      return;
    }

    const { majorVersion } = this.branches[this.branch];
    const own = `latest-v${majorVersion}`;
    const next = `next-v${majorVersion}`;
    const stable = this.latest === undefined
      ? `github.event.repository.default_branch == '${this.branch}' && 'latest' || '${own}'`
      : `'${this.latest ? 'latest' : own}'`;
    const prerelease = this.prereleaseCondition;
    const distTag = renderExpression(
      prerelease === 'false' ? stable
        : prerelease === 'true' ? `'${next}'`
          : `${prerelease} && '${next}' || ${stable}`,
    );
    workflow.updateJob('release_npm', {
      ...job,
      steps: job.steps.map(step => step.env && 'NPM_DIST_TAG' in step.env
        ? { ...step, env: { ...step.env, NPM_DIST_TAG: distTag } }
        : step),
    });
  }

  /**
   * Add the extra dist-tags of this branch to its full releases.
   */
  private addNpmDistTags(workflow: github.GithubWorkflow) {
    const job = workflow.getJob('release_npm');
    const prerelease = this.prereleaseCondition;
    const tags = prerelease === 'true' ? [] : this.branches[this.branch].npmDistTags ?? [];
    if (!job || !('steps' in job) || tags.length === 0) {
      return;
    }

    workflow.updateJob('release_npm', {
      ...job,
      steps: [...job.steps, {
        name: 'Add npm dist-tags',
        ...(prerelease === 'false' ? {} : { if: `!(${prerelease})` }),
        run: [
          'version=$(cat dist/version.txt 2>/dev/null || cat dist.old/version.txt)',
          // dist-tags with trusted publishing need npm 11.21 or later
          ...tags.map(tag => `npx -y npm@latest dist-tag add ${this.project.package.packageName}@$version ${tag}`),
        ].join('\n'),
      }],
    });
  }

  /**
   * A GitHub expression that is true if the release workflow of this branch releases a prerelease.
   */
  private get prereleaseCondition(): string {
    const { prerelease, releaseSchedule } = this.branches[this.branch];
    if (prerelease) {
      return 'true';
    }
    if (releaseSchedule && this.releaseFromTagTask) {
      // the release runs for the version tag, which has the prerelease identifier, e.g. v5.9.0-rc.0
      return "contains(github.ref_name, '-')";
    }
    return 'false';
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
