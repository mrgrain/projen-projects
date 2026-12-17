import path from 'path';
import { Stability } from '@jsii/spec';
import { Struct } from '@mrgrain/jsii-struct-builder';
import type { typescript } from 'projen';
import { Component } from 'projen';
import { ExtendedStruct } from './extended-struct';

export class ConstructProjectOptionsBuilder extends Component {
  public constructor(project: typescript.TypeScriptProject) {
    super(project);

    new ExtendedStruct(project, {
      name: 'ConstructProjectOptions',
      filePath: path.join(project.srcdir, 'construct-project-options.ts'),
      outputFileOptions: {
        useTypeImports: true,
      },
    })
      .mixin(Struct.fromFqn('projen.awscdk.AwsCdkConstructLibraryOptions'))
      .forcedDefaults('author', 'authorUrl', 'sampleCode', 'projenrcTs')
      .packageInfo({
        isJsii: true,
      })
      .releaseConfig()
      .majorVersionsConfig('mrpj.components.ConstructMajorVersionsOptions')
      .automationConfig()
      .logoSystem()
      .exportMapConfig()
      .integrationTestsConfig()
      .nodeVersionConfig()
      .latestPeerDependenciesConfig()
      .rosettaConfig()
      .withoutDeprecated()
      .upgradesConfig()
      .omit('upgradesSchedule')
      .update('packageManager', { docs: { default: '- Detected from the calling process or `NPM` if detection fails.' } })
      .update('cdkVersion', {
        optional: true,
        docs: {
          remarks: 'Required, unless the `majorVersions` entry of this branch sets `minCdkVersion`.',
          default: '- the `minCdkVersion` of the `majorVersions` entry of this branch',
        },
      })
      .update('publishToPypi', { docs: { remarks: 'Uses trusted publishing unless `trustedPublishing` is `false`.' } })
      .update('publishToNuget', { docs: { remarks: 'Uses trusted publishing unless `trustedPublishing` is `false`. Trusted publishing needs the NuGet.org username in the `NUGET_USERNAME` secret.' } })
      .withStability(Stability.Stable);
  }
}
