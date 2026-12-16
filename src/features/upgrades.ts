import { javascript } from 'projen';
import type { AutomationOptionsTrait } from './automation';
import { kodiakAutoApproveLabel } from './automation';
import { DependencyUpgrades } from '../components/DependencyUpgrades';
import type { FeatureMiddleware, OptionsMiddleware } from '../utils';
import { deepMerge } from '../utils';

export interface UpgradesTrait extends Pick<AutomationOptionsTrait, 'githubOptions' | 'ownerCanSelfApprovePRs'> {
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
  const label = project.autoApprove ? (options.autoApproveUpgrades ? project.autoApprove.label : undefined) : kodiakAutoApproveLabel(options);
  const labels = label ? [label] : [];
  for (const upgrade of options.upgrades?.upgrades ?? []) {
    new javascript.UpgradeDependencies(project, deepMerge(upgrade, { workflowOptions: { labels } }, options.depsUpgradeOptions ?? {}));
  }

  return project;
};
