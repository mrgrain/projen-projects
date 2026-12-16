import { github, javascript, JsonPatch } from 'projen';
import type { RepoInfoTrait } from './package-info';
import { githubUser } from './package-info';
import { RELEASABLE_COMMIT_TYPES_DEFAULT } from './release';
import type { FeatureMiddleware, OptionsMiddleware } from '../utils';
import { deepMerge, ifSet, noEmpties } from '../utils';

export interface AutomationOptionsTrait extends RepoInfoTrait {
  readonly githubOptions?: github.GitHubOptions;
  readonly automationAppName?: string;
  readonly automationEnvironment?: string;
  readonly ownerCanSelfApprovePRs?: boolean;
  readonly allowedCommitTypes?: string[];
  readonly releasableCommitTypes?: string[];
}

/**
 * The label that gets a pull request approved by Kodiak, if Kodiak approves pull requests.
 */
export function kodiakAutoApproveLabel(options: Pick<AutomationOptionsTrait, 'githubOptions' | 'ownerCanSelfApprovePRs'>): string | undefined {
  const kodiak = options.githubOptions?.kodiak ?? true;
  return ifSet(kodiak && (options.ownerCanSelfApprovePRs ?? true), AUTO_APPROVE_LABEL);
}

const AUTO_APPROVE_LABEL = 'auto-approve';

export const optionsMiddleware: OptionsMiddleware<AutomationOptionsTrait> = (options) => {
  const automationEnvironment = options.automationEnvironment ?? 'automation';
  const kodiak = options.githubOptions?.kodiak ?? true;

  // Kodiak approves pull requests itself, the auto-approve workflow is only needed without it
  const approval = kodiak ? {
    githubOptions: {
      kodiakOptions: {
        approve: {
          // Kodiak expects bot users without the [bot] suffix
          autoApproveUsernames: noEmpties([options.automationAppName, 'dependabot']),
        },
      },
    },
  } : {
    autoApproveUpgrades: true,
    autoApproveOptions: {
      label: AUTO_APPROVE_LABEL,
      allowedUsernames: noEmpties([
        ifSet(options.automationAppName, `${options.automationAppName}[bot]`),
        'dependabot[bot]',
        ifSet(options.ownerCanSelfApprovePRs ?? true, githubUser(options)),
      ]),
    },
  };

  return deepMerge({
    automationEnvironment,
    buildWorkflowOptions: {
      mutableBuildOptions: {
        allowFromForks: true,
      },
    },
    githubOptions: {
      mergify: false,
      kodiak: true,
      kodiakOptions: {
        merge: {
          requireAutomergeLabel: false,
          method: github.MergeMethod.SQUASH,
        },
      },
      projenCredentials: ifSet(options.automationAppName, github.GithubCredentials.fromApp({
        environment: automationEnvironment,
        // the Client ID replaces the deprecated App ID
        clientIdSecret: 'PROJEN_APP_CLIENT_ID',
      })),
      pullRequestLintOptions: {
        semanticTitleOptions: {
          types: Array.from(new Set([
            ...options.allowedCommitTypes ?? ALLOWED_COMMIT_TYPES_DEFAULT,
            ...options.releasableCommitTypes ?? RELEASABLE_COMMIT_TYPES_DEFAULT,
          ])).sort(),
        },
      },
    },
  }, approval, options);
};

export const ALLOWED_COMMIT_TYPES_DEFAULT = ['feat', 'fix', 'chore', 'revert', 'docs', 'ci'];

/**
 * Let Kodiak approve pull requests with the auto-approve label.
 */
export const kodiakAutoApproveLabels: FeatureMiddleware<javascript.NodeProject, AutomationOptionsTrait> = (project, options) => {
  const label = kodiakAutoApproveLabel(options);
  if (label) {
    // projen's Kodiak options don't support labels yet
    project.tryFindObjectFile('.kodiak.toml')?.addOverride('approve.auto_approve_labels', [label]);
  }

  return project;
};

export const protectAutomationCredentials: FeatureMiddleware<javascript.NodeProject, AutomationOptionsTrait> = (project, options) => {
  if (options.automationEnvironment) {
    for (const wf of project.components.filter(c => c instanceof javascript.UpgradeDependencies).flatMap(c => c.workflows)) {
      wf.file?.patch(JsonPatch.add('/jobs/pr/environment', options.automationEnvironment));
    }
  }

  return project;
};
