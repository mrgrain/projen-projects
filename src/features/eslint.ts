import type { typescript } from 'projen';
import type { FeatureMiddleware } from '../utils';

export const featureMiddleware: FeatureMiddleware<typescript.TypeScriptProject, Pick<typescript.TypeScriptProjectOptions, 'projenrcTsOptions'>> = (project, options) => {
  project.eslint?.addRules({
    '@stylistic/eol-last': ['error', 'always'],
    '@stylistic/space-in-parens': ['error', 'never'],
    '@typescript-eslint/consistent-type-imports': 'error',
    'no-console': 'error',
  });

  // tests and projen scripts may print to the console
  project.eslint?.addOverride({
    files: [
      `${project.testdir}/**`,
      `${options.projenrcTsOptions?.projenCodeDir ?? 'projenrc'}/**`,
      options.projenrcTsOptions?.filename ?? '.projenrc.ts',
    ],
    rules: {
      'no-console': 'off',
    },
  });

  return project;
};
