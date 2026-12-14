import { DependencyType, javascript } from 'projen';

const PROD_DEPS = [DependencyType.RUNTIME, DependencyType.BUNDLED, DependencyType.OPTIONAL];
const DEV_DEPS = [DependencyType.BUILD, DependencyType.DEVENV, DependencyType.TEST];

/**
 * Options for upgrading prod and dev dependencies in separate pull requests.
 */
export interface SplitDependencyUpgradesOptions {
  /**
   * When to upgrade prod dependencies.
   * @default - Mondays at 05:00 UTC
   */
  readonly prodSchedule?: javascript.UpgradeDependenciesSchedule;

  /**
   * When to upgrade dev dependencies.
   * Run this a few hours after the prod upgrade, so both pull requests don't change the lock file at the same time.
   * @default - Mondays at 08:00 UTC
   */
  readonly devSchedule?: javascript.UpgradeDependenciesSchedule;
}

/**
 * Options for upgrading all dependencies in a single pull request.
 */
export interface CombinedDependencyUpgradesOptions {
  /**
   * When to upgrade dependencies.
   * @default - Mondays at 05:00 UTC
   */
  readonly schedule?: javascript.UpgradeDependenciesSchedule;
}

/**
 * How dependencies are upgraded.
 *
 * Peer dependencies are never upgraded, to keep the widest range of compatibility.
 */
export class DependencyUpgrades {
  /**
   * Upgrade prod and dev dependencies in separate pull requests.
   *
   * Prod upgrades are committed as `fix` and create a release.
   * Dev upgrades are committed as `chore` and don't create a release.
   */
  public static split(options: SplitDependencyUpgradesOptions = {}): DependencyUpgrades {
    return new DependencyUpgrades([{
      types: PROD_DEPS,
      semanticCommit: 'fix',
      workflowOptions: {
        schedule: options.prodSchedule ?? javascript.UpgradeDependenciesSchedule.expressions(['0 5 * * 1']),
      },
    }, {
      taskName: 'upgrade-dev-deps',
      pullRequestTitle: 'upgrade dev dependencies',
      types: DEV_DEPS,
      semanticCommit: 'chore',
      workflowOptions: {
        schedule: options.devSchedule ?? javascript.UpgradeDependenciesSchedule.expressions(['0 8 * * 1']),
      },
    }]);
  }

  /**
   * Upgrade all dependencies in a single pull request, committed as `chore`.
   */
  public static combined(options: CombinedDependencyUpgradesOptions = {}): DependencyUpgrades {
    return new DependencyUpgrades([{
      types: [...PROD_DEPS, ...DEV_DEPS],
      semanticCommit: 'chore',
      workflowOptions: {
        schedule: options.schedule ?? javascript.UpgradeDependenciesSchedule.expressions(['0 5 * * 1']),
      },
    }]);
  }

  /**
   * Each entry creates an `UpgradeDependencies` component.
   */
  public readonly upgrades: javascript.UpgradeDependenciesOptions[];

  private constructor(upgrades: javascript.UpgradeDependenciesOptions[]) {
    this.upgrades = upgrades;
  }
}
