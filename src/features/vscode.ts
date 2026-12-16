import type { typescript } from 'projen';
import type { FeatureMiddleware } from '../utils';

/**
 * Recommend the extensions for the project's tools, and format TypeScript and JavaScript with eslint.
 * Nothing is added when VS Code integration is turned off with `vscode: false`.
 */
export const featureMiddleware: FeatureMiddleware<typescript.TypeScriptProject> = (project) => {
  const vscode = project.vscode;
  if (!vscode) {
    return project;
  }

  if (project.eslint) {
    vscode.extensions.addRecommendations('dbaeumer.vscode-eslint');
    vscode.settings.addSetting('eslint.format.enable', true);
    vscode.settings.addSettings({
      'editor.formatOnSave': true,
      'editor.defaultFormatter': 'dbaeumer.vscode-eslint',
    }, ['typescript', 'javascript']);
  }
  if (project.jest) {
    vscode.extensions.addRecommendations('orta.vscode-jest');
  }

  return project;
};
