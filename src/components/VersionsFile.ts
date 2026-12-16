import type { IConstruct } from 'constructs';
import type { Project } from 'projen';
import { Component, TextFile } from 'projen';
import type { MajorVersions } from './MajorVersions';

/**
 * A `VERSIONS.md` file with the supported major versions.
 *
 * Lists every major version and how long it is supported.
 * Use `addColumn()` to show more information for each major version,
 * and `addContent()` to add more content after the table.
 */
export class VersionsFile extends Component {
  /**
   * The `VERSIONS.md` file of a project, if it has one.
   */
  public static of(project: Project): VersionsFile | undefined {
    return project.components.find((c): c is VersionsFile => c instanceof VersionsFile);
  }

  private readonly columns: Array<{ heading: string; values: Record<string, string> }> = [];
  private readonly content: string[] = [];
  private readonly file: TextFile;

  public constructor(scope: IConstruct, private readonly majorVersions: MajorVersions) {
    super(scope);

    this.file = new TextFile(this, 'VERSIONS.md');
  }

  /**
   * Add a column to the table.
   * Columns are shown after the major version, in the order they are added.
   *
   * @param heading the column heading
   * @param values the cell for each branch, by branch name, shown as written
   */
  public addColumn(heading: string, values: Record<string, string>) {
    this.columns.push({ heading, values });
  }

  /**
   * Add content after the table, for example a section about npm dist-tags.
   * Content is added in the order of the calls, separated by a blank line.
   *
   * @param markdown the content, as Markdown
   */
  public addContent(markdown: string) {
    this.content.push(markdown.trim());
  }

  public preSynthesize(): void {
    const branches = Object.entries(this.majorVersions.branches)
      .sort(([, a], [, b]) => b.majorVersion - a.majorVersion);

    const header = ['Version', ...this.columns.map(c => c.heading), 'Support'];
    const rows = branches.map(([branch, info]) => [
      `v${info.majorVersion}`,
      ...this.columns.map(c => c.values[branch] ?? ''),
      support(this.majorVersions.supportedBranches.includes(branch), info.supportedUntil),
    ]);

    for (const line of [
      '# Supported Versions',
      '',
      'Only the latest release of each major version is supported.',
      '',
      tableRow(header),
      tableRow(header.map(() => '---')),
      ...rows.map(tableRow),
      ...this.content.flatMap(markdown => ['', ...markdown.split('\n')]),
    ]) {
      this.file.addLine(line);
    }
  }
}

function support(supported: boolean, supportedUntil?: string): string {
  if (!supported) {
    return `:x: Ended on ${supportedUntil}`;
  }
  if (!supportedUntil) {
    return ':white_check_mark: Supported';
  }
  return `:white_check_mark: Until ${supportedUntil}`;
}

function tableRow(cells: string[]): string {
  return `| ${cells.join(' | ')} |`;
}
