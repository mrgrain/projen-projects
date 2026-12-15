import type { javascript } from 'projen';
import { Component, TextFile } from 'projen';
import type { MajorVersions } from './MajorVersions';

/**
 * A `VERSIONS.md` file with the supported major versions.
 */
export class VersionsFile extends Component {
  public constructor(project: javascript.NodeProject, majorVersions: MajorVersions) {
    super(project);

    const branches = Object.entries(majorVersions.branches)
      .sort(([, a], [, b]) => b.majorVersion - a.majorVersion);
    // columns in the order they first appear
    const constraints = [...new Set(branches.flatMap(([, info]) => Object.keys(info.constraints ?? {})))];

    const header = ['Version', ...constraints, 'npm dist-tags', 'Support'];
    const rows = branches.map(([branch, info]) => {
      const current = branch === majorVersions.current;
      const distTags = [current ? 'latest' : `latest-v${info.majorVersion}`, ...info.npmDistTags ?? []];
      return [
        `v${info.majorVersion}`,
        ...constraints.map(name => info.constraints?.[name] ?? ''),
        distTags.map(tag => `\`${tag}\``).join(', '),
        support(current, majorVersions.supportedBranches.includes(branch), info.supportedUntil),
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
