import { Testing, javascript } from 'projen';
import { parse } from 'yaml';
import { ConstructProject, TypeScriptProject, components } from '../src';

function upgradeWorkflow(files: Record<string, any>, name: string) {
  const workflow = parse(files[`.github/workflows/${name}.yml`]);
  const createPr = workflow.jobs.pr.steps.find((step: any) => step.id === 'create-pr');
  return {
    cron: workflow.on.schedule.map((s: any) => s.cron),
    title: createPr.with.title,
  };
}

test('upgrades prod dependencies as fix before dev dependencies as chore', () => {
  const files = Testing.synth(new TypeScriptProject({
    authorName: 'Test Author',
    repo: 'mrgrain/test',
    release: true,
  }));

  expect(upgradeWorkflow(files, 'upgrade-main')).toEqual({
    cron: ['0 5 * * 1'],
    title: 'fix(deps): upgrade dependencies',
  });
  expect(upgradeWorkflow(files, 'upgrade-dev-deps-main')).toEqual({
    cron: ['0 8 * * 1'],
    title: 'chore(deps): upgrade dev dependencies',
  });
});

test('can set prod and dev upgrade schedules', () => {
  const files = Testing.synth(new TypeScriptProject({
    authorName: 'Test Author',
    repo: 'mrgrain/test',
    release: true,
    upgrades: components.DependencyUpgrades.split({
      prodSchedule: javascript.UpgradeDependenciesSchedule.DAILY,
      devSchedule: javascript.UpgradeDependenciesSchedule.MONTHLY,
    }),
  }));

  expect(upgradeWorkflow(files, 'upgrade-main').cron).toEqual(['0 0 * * *']);
  expect(upgradeWorkflow(files, 'upgrade-dev-deps-main').cron).toEqual(['0 0 1 * *']);
});

test('can upgrade all dependencies in a single workflow', () => {
  const files = Testing.synth(new TypeScriptProject({
    authorName: 'Test Author',
    repo: 'mrgrain/test',
    release: true,
    upgrades: components.DependencyUpgrades.combined({
      schedule: javascript.UpgradeDependenciesSchedule.DAILY,
    }),
  }));

  expect(upgradeWorkflow(files, 'upgrade-main')).toEqual({
    cron: ['0 0 * * *'],
    title: 'chore(deps): upgrade dependencies',
  });
  expect(files).not.toHaveProperty(['.github/workflows/upgrade-dev-deps-main.yml']);
});

test('construct projects split upgrades', () => {
  const files = Testing.synth(new ConstructProject({
    author: 'Test Author',
    authorAddress: 'test@example.com',
    cdkVersion: '2.1.0',
    defaultReleaseBranch: 'main',
    name: 'test',
    repositoryUrl: 'https://github.com/mrgrain/test.git',
  }));

  expect(upgradeWorkflow(files, 'upgrade-main').title).toBe('fix(deps): upgrade dependencies');
  expect(upgradeWorkflow(files, 'upgrade-dev-deps-main').title).toBe('chore(deps): upgrade dev dependencies');
});
