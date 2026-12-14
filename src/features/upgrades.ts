import { javascript } from 'projen';
import { DependencyUpgrades } from '../components/DependencyUpgrades';
import type { FeatureMiddleware, OptionsMiddleware } from '../utils';
import { deepMerge } from '../utils';

export interface UpgradesTrait {
  readonly upgrades?: DependencyUpgrades;
  readonly upgradesSchedule?: javascript.UpgradeDependenciesSchedule;
  readonly depsUpgrade?: boolean;
  readonly depsUpgradeOptions?: javascript.UpgradeDependenciesOptions;
  readonly autoApproveUpgrades?: boolean;
}

export const optionsMiddleware: OptionsMiddleware<UpgradesTrait> = (options) => {
  const defaultUpgrades = options.upgradesSchedule
    ? DependencyUpgrades.combined({ schedule: options.upgradesSchedule })
    : DependencyUpgrades.split();

  return {
    ...options,
    // projen's own upgrade is replaced by `upgrades`
    depsUpgrade: false,
    upgrades: options.depsUpgrade === false ? undefined : options.upgrades ?? defaultUpgrades,
  };
};

export const featureMiddleware: FeatureMiddleware<javascript.NodeProject, UpgradesTrait> = (project, options) => {
  const labels = options.autoApproveUpgrades && project.autoApprove?.label ? [project.autoApprove.label] : [];
  for (const upgrade of options.upgrades?.upgrades ?? []) {
    new javascript.UpgradeDependencies(project, deepMerge(upgrade, { workflowOptions: { labels } }, options.depsUpgradeOptions ?? {}));
  }

  return project;
};
