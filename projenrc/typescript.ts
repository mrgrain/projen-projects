import path from 'path';
import { Stability } from '@jsii/spec';
import { Struct } from '@mrgrain/jsii-struct-builder';
import type { typescript } from 'projen';
import { Component } from 'projen';
import { ExtendedStruct } from './extended-struct';


export class TypeScriptProjectOptionsBuilder extends Component {
  public constructor(project: typescript.TypeScriptProject) {
    super(project);

    new ExtendedStruct(project, {
      name: 'TypeScriptProjectOptions',
      filePath: path.join(project.srcdir, 'typescript-project-options.ts'),
      outputFileOptions: {
        useTypeImports: true,
      },
    })
      .mixin(Struct.fromFqn('projen.typescript.TypeScriptProjectOptions'))
      .forcedDefaults('projenrcTs', 'sampleCode')
      .packageInfo()
      .releaseConfig()
      .majorVersionsConfig()
      .automationConfig()
      .logoSystem()
      .exportMapConfig()
      .nodeVersionConfig()
      .latestPeerDependenciesConfig()
      .withoutDeprecated()
      .upgradesConfig()
      .update('packageManager', { docs: { default: '- Detected from the calling process or `NPM` if detection fails.' } })
      .withStability(Stability.Stable);
  }
}

