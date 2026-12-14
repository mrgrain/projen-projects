import type { typescript } from 'projen';
import type { FeatureMiddleware } from '../utils';

export const featureMiddleware: FeatureMiddleware<typescript.TypeScriptProject> = (project) => {
  project.eslint?.addRules({
    '@stylistic/eol-last': ['error', 'always'],
    '@stylistic/space-in-parens': ['error', 'never'],
    '@typescript-eslint/consistent-type-imports': 'error',
  });

  return project;
};
