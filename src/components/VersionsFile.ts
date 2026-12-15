import type { javascript } from 'projen';
import { Component, TextFile } from 'projen';
import type { MajorVersions } from './MajorVersions';

/**
 * A `VERSIONS.md` file with the supported major versions.
 */
export class VersionsFile extends Component {
  public constructor(project: javascript.NodeProject, majorVersions: MajorVersions, showCdkVersion: boolean) {
    super(project);

    const branches = Object.entries(majorVersions.branches)
      .sort(([, a], [, b]) => b.majorVersion - a.majorVersion);
    const latest = branches[0]?.[0];

    // the same constraints projen writes into package.json
    const header = ['Version', ...(showCdkVersion ? ['AWS CDK'] : []), 'Node.js', 'npm dist-tags', 'Support'];
    const rows = branches.map(([branch, info]) => {
      const distTags = [branch === latest ? 'latest' : `latest-v${info.majorVersion}`, ...info.npmDistTags ?? []];
      return [
        `v${info.majorVersion}`,
        ...(showCdkVersion ? [info.cdkVersion ? `^${info.cdkVersion}` : ''] : []),
        info.minNodeVersion ? `>= ${info.minNodeVersion}` : '',
        distTags.map(tag => `\`${tag}\``).join(', '),
        support(branch === latest, majorVersions.supportedBranches.includes(branch), info.supportedUntil),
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

function support(latest: boolean, supported: boolean, supportedUntil?: string): string {
  if (!supported) {
    return `:x: Ended on ${supportedUntil}`;
  }
  if (latest || !supportedUntil) {
    return ':white_check_mark: Supported';
  }
  return `:white_check_mark: Until ${supportedUntil}`;
}

function tableRow(cells: string[]): string {
  return `| ${cells.join(' | ')} |`;
}
