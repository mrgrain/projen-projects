import { mkdirSync, mkdtempSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import { Testing } from 'projen';
import { ConstructProject } from '../src';

function withTests(...files: string[]): string {
  const outdir = mkdtempSync(join(tmpdir(), 'mrpj-'));
  mkdirSync(join(outdir, 'test', 'integ'), { recursive: true });
  for (const file of files) {
    writeFileSync(join(outdir, 'test', 'integ', file), '');
  }
  return outdir;
}

function snapshot(outdir: string, options: Record<string, any> = {}) {
  return Testing.snapshot(new ConstructProject({
    authorName: 'Test Author',
    repo: 'mrgrain/test',
    cdkVersion: '2.100.0',
    outdir,
    ...options,
  })).files;
}

const PUBLISH_TO_PYTHON = { publishToPypi: { distName: 'mrgrain.test', module: 'mrgrain.test' } };
const PUBLISH_TO_GO = { publishToGo: { moduleName: 'github.com/mrgrain/test-go' } };

test('runs Python integration tests against the built wheel', () => {
  const files = snapshot(withTests('integ-lambda.py'), PUBLISH_TO_PYTHON);
  const job = files['.github/workflows/build.yml'].jobs['integ-python'];

  expect(files['.projen/tasks.json'].tasks['integ:python'].steps).toContainEqual({ exec: 'integ-runner --app="pipenv run python {filePath}" --test-regex="^integ-.*\\.py$"', receiveArgs: true });
  expect(job.steps.at(-1).run).toContain('npx projen integ:python');
  expect(files.Pipfile).toContain('"mrgrain.test" = {path = "./dist/python/mrgrain_test-0.0.0-py3-none-any.whl"}');
  expect(files.Pipfile).toContain('"aws-cdk.integ-tests-alpha" = "==2.100.0a0"');
});

test('runs Go integration tests against the built module', () => {
  const files = snapshot(withTests('integ_lambda.go'), PUBLISH_TO_GO);

  expect(files['.github/workflows/build.yml'].jobs['integ-go'].steps.at(-1).run).toBe('npx projen integ:go');
  expect(files['go.mod']).toContain('replace github.com/mrgrain/test-go/mrgraintest v0.0.0-unpublished => ./dist/go/mrgraintest');
});

test('only runs tests for languages the project is published to', () => {
  const jobs = snapshot(withTests('integ-lambda.py', 'integ_lambda.go'), PUBLISH_TO_PYTHON)['.github/workflows/build.yml'].jobs;

  expect(jobs).toHaveProperty(['integ-python']);
  expect(jobs).not.toHaveProperty(['integ-go']);
});

test('does nothing without integration tests', () => {
  const files = snapshot(withTests(), { ...PUBLISH_TO_PYTHON, ...PUBLISH_TO_GO });

  expect(files['.projen/tasks.json'].tasks).not.toHaveProperty(['integ:python']);
  expect(files).not.toHaveProperty(['Pipfile']);
  expect(files).not.toHaveProperty(['go.mod']);
});
