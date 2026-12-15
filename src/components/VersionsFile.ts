import type { javascript } from 'projen';
import { awscdk, Component, TextFile } from 'projen';
import type { MajorVersions } from './MajorVersions';

/**
 * A `VERSIONS.md` file with the supported major versions.
 */
export class VersionsFile extends Component {
  public constructor(project: javascript.NodeProject, majorVersions: MajorVersions) {
    super(project);

    const showCdk = project instanceof awscdk.AwsCdkConstructLibrary;
    const header = [
      'Version',
      ...(showCdk ? ['AWS CDK'] : []),
      'Node.js',
      'npm dist-tags',
      'Support',
    ];

    const rows = Object.entries(majorVersions.branches)
      .sort(([, a], [, b]) => b.majorVersion - a.majorVersion)
      .map(([branch, info]) => {
        const supported = majorVersions.supportedBranches.includes(branch);
        const distTags = [branch === majorVersions.current ? 'latest' : `latest-v${info.majorVersion}`, ...info.npmDistTags ?? []];
        return [
          `v${info.majorVersion}`,
          ...(showCdk ? [info.cdkVersion ? `^${info.cdkVersion}` : ''] : []),
          info.minNodeVersion ? `>= ${info.minNodeVersion}` : '',
          distTags.map(tag => `\`${tag}\``).join(', '),
          support(branch === majorVersions.current, supported, info.supportedUntil),
        ];
      });

    new TextFile(project, 'VERSIONS.md', {
      lines: [
        '# Supported Versions',
        '',
        'Only the latest release of each major version is supported.',
        '',
        tableRow(header),
        tableRow(header.map(() => '---')),
        ...rows.map(tableRow),
        '',
      ],
    });
  }
}

function support(current: boolean, supported: boolean, supportedUntil?: string): string {
  if (!supported) {
    return `:x: Ended on ${supportedUntil}`;
  }
  if (current || !supportedUntil) {
    return ':white_check_mark: Supported';
  }
  return `:white_check_mark: Until ${supportedUntil}`;
}

function tableRow(cells: string[]): string {
  return `| ${cells.join(' | ')} |`;
}
