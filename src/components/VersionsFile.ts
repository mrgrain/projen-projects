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
   * Columns are shown after the major version, in the order they are added, unless `position` is set.
   *
   * @param heading the column heading
   * @param values the cell for each branch, by branch name, shown as written. Use `\n` or `<br>` for a line break.
   * @param position where to insert the column among the other added columns, starting at 0
   */
  public addColumn(heading: string, values: Record<string, string>, position?: number) {
    this.columns.splice(position ?? this.columns.length, 0, { heading, values });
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
      // Markdown table cells can't contain line breaks
      ...this.columns.map(c => (c.values[branch] ?? '').replace(/\r?\n/g, '<br>')),
      support(this.majorVersions.supportedBranches.includes(branch), info.supportedUntil),
    ]);

    for (const line of [
      '# Supported Versions',
      '',
      'Only the latest release of each major version is supported.',
      '',
      ...table(header, rows),
      ...this.content.flatMap(markdown => ['', ...markdown.split('\n')]),
    ]) {
      this.file.addLine(line);
    }
  }
}

function support(supported: boolean, supportedUntil?: Date): string {
  if (!supportedUntil) {
    return ':white_check_mark: Supported';
  }
  const date = formatDate(supportedUntil);
  return supported ? `:white_check_mark: Until ${date}` : `:x: Ended on ${date}`;
}

/**
 * A date like `21 November 2021`.
 */
function formatDate(date: Date): string {
  return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
    .format(date);
}

/**
 * A Markdown table with every column padded to its widest cell, so it also reads well as plain text.
 */
function table(header: string[], rows: string[][]): string[] {
  const widths = header.map((cell, i) => Math.max(cell.length, 3, ...rows.map(row => row[i].length)));
  const line = (cells: string[]) => `| ${cells.map((cell, i) => cell.padEnd(widths[i])).join(' | ')} |`;
  return [
    line(header),
    line(widths.map(width => '-'.repeat(width))),
    ...rows.map(line),
  ];
}
