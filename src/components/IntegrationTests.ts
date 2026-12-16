import { readdirSync, existsSync } from 'fs';
import { basename, join } from 'path';
import type { awscdk } from 'projen';
import { Component, github } from 'projen';
import { GoDotMod } from './private/go-dot-mod';
import { Pipenv } from './private/pipenv';

/**
 * Options for Python integration tests.
 */
export interface PythonIntegrationTestsOptions {
  /**
   * The AWS CDK version the tests run with.
   * `aws-cdk.integ-tests-alpha` must be available for this version.
   * @default - the `cdkVersion` of the project
   */
  readonly cdkVersion?: string;

  /**
   * The pattern of Python integration test files.
   * @default "^integ-.*\\.py$"
   */
  readonly testPattern?: string;
}

/**
 * Options for Go integration tests.
 */
export interface GoIntegrationTestsOptions {
  /**
   * The Go version the tests run with.
   * @default - the latest stable Go version
   */
  readonly goVersion?: string;

  /**
   * The AWS CDK version the tests run with.
   * `awscdkintegtestsalpha` must be available for this version.
   * @default - the `cdkVersion` of the project
   */
  readonly cdkVersion?: string;

  /**
   * The pattern of Go integration test files.
   * @default "^integ_.*\\.go$"
   */
  readonly testPattern?: string;
}

/**
 * Options for integration tests in other jsii languages.
 */
export interface IntegrationTestsOptions {
  /**
   * The directory with the integration tests.
   * @default - the test directory of the project
   */
  readonly testdir?: string;

  /**
   * Options for Python integration tests.
   * @default - default options
   */
  readonly python?: PythonIntegrationTestsOptions;

  /**
   * Options for Go integration tests.
   * @default - default options
   */
  readonly go?: GoIntegrationTestsOptions;

  /**
   * The Node.js version of the integration test jobs.
   * @default - the `workflowNodeVersion` of the project
   */
  readonly nodeVersion?: string;
}

/**
 * Runs integration tests written in the other languages a construct library is published to.
 *
 * A language is only set up if the project publishes to it and the test directory has tests for it.
 * Each test is a CDK app that `integ-runner` synthesizes and compares to its snapshot.
 * Tests run in their own build job, against the packages built by the build job.
 */
export class IntegrationTests extends Component {
  private readonly nodeVersion: string;

  public constructor(public readonly project: awscdk.AwsCdkConstructLibrary, options: IntegrationTestsOptions = {}) {
    super(project);

    this.nodeVersion = options.nodeVersion ?? project.package.minNodeVersion ?? 'lts/*';

    const testdir = join(project.outdir, options.testdir ?? project.testdir);
    const pythonPattern = options.python?.testPattern ?? '^integ-.*\\.py$';
    const goPattern = options.go?.testPattern ?? '^integ_.*\\.go$';
    const targets = project.package.manifest?.jsii?.targets ?? {};

    const python = targets.python && hasTests(testdir, pythonPattern);
    const go = targets.go && hasTests(testdir, goPattern);
    if (!python && !go) {
      return;
    }

    project.addDevDeps('@aws-cdk/integ-runner@latest');
    project.addGitIgnore('cdk-integ.out.*');

    if (python) {
      this.setupPython(options.python ?? {}, pythonPattern, targets.python);
    }
    if (go) {
      this.setupGo(options.go ?? {}, goPattern, targets.go);
    }
  }

  private setupPython(options: PythonIntegrationTestsOptions, pattern: string, target: { distName: string; module: string }) {
    const task = this.project.addTask('integ:python', {
      description: 'Run the Python integration tests',
      exec: `integ-runner --app="pipenv run python {filePath}" --test-regex="${pattern}"`,
      receiveArgs: true,
    });
    task.prependExec('pipenv sync');

    // the lock file needs the wheel built from this commit
    this.project.buildWorkflow?.addPostBuildSteps(
      { uses: github.ActionRefs.ACTIONS_SETUP_PYTHON, with: { 'python-version': '3.x' } },
      { name: 'Update Pipfile.lock', run: ['npx projen package:python', 'pip install pipenv', 'pipenv lock'].join('\n') },
    );
    this.addJob('integ-python', ['pip install pipenv', this.project.runTaskCommand(task)], {
      python: { version: '3.x' },
    });

    this.project.addPackageIgnore('Pipfile');
    this.project.addPackageIgnore('Pipfile.lock');

    const cdkVersion = exactVersion(options.cdkVersion ?? this.project.cdkVersion);
    const pipenv = new Pipenv(this.project);
    pipenv.addPackage(`aws-cdk-lib@==${cdkVersion}`);
    pipenv.addPackage(`aws-cdk.integ-tests-alpha@==${cdkVersion}a0`);
    pipenv.addPackage('constructs@<11.0.0,>=10.0.0');
    pipenv.addPackage(`${target.distName}@{path = "./dist/python/${target.module.replace(/\./g, '_')}-0.0.0-py3-none-any.whl"}`);
  }

  private setupGo(options: GoIntegrationTestsOptions, pattern: string, target: { moduleName: string; packageName?: string }) {
    const cdkVersion = exactVersion(options.cdkVersion ?? this.project.cdkVersion);
    // the same name jsii-pacmak uses
    const packageName = target.packageName ?? this.project.package.packageName.replace(/[^a-z0-9.]/gi, '').toLowerCase();
    const modulePath = `${target.moduleName}/${packageName}`;
    const unpublished = 'v0.0.0-unpublished';

    const goDotMod = new GoDotMod(this.project, {
      goVersion: options.goVersion,
      moduleName: `${packageName}_integ_tests`,
    });
    goDotMod.require(`github.com/aws/aws-cdk-go/awscdk/v2@v${cdkVersion}`);
    goDotMod.require(`github.com/aws/aws-cdk-go/awscdkintegtestsalpha/v2@v${cdkVersion}-alpha.0`);
    goDotMod.require(`${modulePath}@${unpublished}`);
    goDotMod.replace(`${modulePath}@${unpublished}`, `./dist/go/${packageName}`);
    goDotMod.replace(`${modulePath}/jsii@${unpublished}`, `./dist/go/${packageName}/jsii`);
    goDotMod.replace(`${modulePath}/internal@${unpublished}`, `./dist/go/${packageName}/internal`);

    const task = this.project.addTask('integ:go', {
      description: 'Run the Go integration tests',
      exec: `integ-runner --app="go run -mod=mod {filePath}" --test-regex="${pattern}"`,
      receiveArgs: true,
    });

    // go.sum needs the module built from this commit
    const goVersion = options.goVersion ? `^${options.goVersion}` : 'stable';
    this.project.buildWorkflow?.addPostBuildSteps(
      { uses: github.ActionRefs.ACTIONS_SETUP_GO, with: { 'go-version': goVersion } },
      { name: 'Update go.mod', run: ['npx projen package:go', 'go mod tidy'].join('\n') },
    );
    this.addJob('integ-go', [this.project.runTaskCommand(task)], {
      go: { version: goVersion },
    });

    this.project.addPackageIgnore('go.mod');
    this.project.addPackageIgnore('go.sum');
  }

  private addJob(id: string, commands: string[], tools: github.workflows.Tools) {
    this.project.buildWorkflow?.addPostBuildJob(id, {
      ...github.GitHub.of(this.project)?.runsOnConfig(),
      permissions: { contents: github.workflows.JobPermission.READ },
      tools: { ...tools, node: { version: this.nodeVersion } },
      steps: [
        // checking out into the workspace would delete the downloaded build artifacts
        github.WorkflowSteps.checkout({
          with: {
            ref: '${{ github.event.pull_request.head.sha }}',
            repository: '${{ github.event.pull_request.head.repo.full_name }}',
            path: REPO_DIR,
          },
        }),
        { name: 'Move build artifacts', run: `mv ${this.project.artifactsDirectory} ${REPO_DIR}/` },
        { name: 'Install dependencies', workingDirectory: REPO_DIR, run: this.project.package.installCommand },
        { name: 'Run integration tests', workingDirectory: REPO_DIR, run: commands.join('\n') },
      ],
    });
  }
}

const REPO_DIR = '.repo';

/**
 * The version of a range like `^2.100.0`, which is the lowest version the library supports.
 */
function exactVersion(version: string): string {
  return version.replace(/^[\^~>=\s]+/, '');
}

function hasTests(dir: string, pattern: string): boolean {
  const regex = new RegExp(pattern);
  return listFiles(dir).some(file => regex.test(basename(file)));
}

function listFiles(dir: string): string[] {
  if (!existsSync(dir)) {
    return [];
  }
  return readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    const path = join(dir, entry.name);
    return entry.isDirectory() ? listFiles(path) : [path];
  });
}
