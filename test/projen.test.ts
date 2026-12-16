import { Testing } from 'projen';
import { ProjenProject } from '../src';

test('default snapshot', () => {
  const project = new ProjenProject({
    authorName: 'Test Author',
    repo: 'mrgrain/test',
    release: true,
  });

  expect(Testing.snapshot(project).text).toMatchSnapshot();
});

test('does have a projen peer dep', () => {
  const project = new ProjenProject({
    authorName: 'Test Author',
    repo: 'mrgrain/test',
  });

  expect(Testing.snapshot(project).files['package.json'].peerDependencies).toHaveProperty('projen', '0.x >=0.105.0');
});

test('exports the jsii assembly', () => {
  const project = new ProjenProject({
    authorName: 'Test Author',
    repo: 'mrgrain/test',
  });

  expect(Testing.snapshot(project).files['package.json'].exports).toHaveProperty(['./.jsii'], './.jsii');
});
