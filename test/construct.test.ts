import { Testing } from 'projen';
import { ConstructProject } from '../src';

test('default snapshot', () => {
  const project = new ConstructProject({
    authorName: 'Test Author',
    repo: 'mrgrain/test',
    cdkVersion: '2.1.0',
    release: true,
  });

  expect(Testing.synth(project)).toMatchSnapshot();
});

test('exports the jsii assembly', () => {
  const project = new ConstructProject({
    authorName: 'Test Author',
    repo: 'mrgrain/test',
    cdkVersion: '2.1.0',
  });

  expect(Testing.synth(project)['package.json'].exports).toHaveProperty(['./.jsii'], './.jsii');
});
