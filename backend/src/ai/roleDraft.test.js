import test from 'node:test';
import assert from 'node:assert/strict';
import { draftRoleField } from './roleDraft.js';

const title = 'Robotics Engineer';
const mock = (data) => ({
  apiKey: 'test',
  async generate(options) {
    assert.deepEqual(JSON.parse(options.messages[0].text), { title });
    return { text: JSON.stringify(data) };
  },
});

test('formats only the requested field as editable text', async () => {
  const skills = ['Motion planning', 'Embedded systems', 'Robot calibration'];
  const description =
    'Design control systems and test robot behaviour under real operating conditions.';
  const provider = mock({ skills, description });
  assert.equal(await draftRoleField(provider, { title, field: 'skills' }), skills.join(', '));
  assert.equal(await draftRoleField(provider, { title, field: 'description' }), description);
});

test('validates title and field before generation', async () => {
  for (const input of [
    { title: ' ', field: 'skills' },
    { title, field: 'other' },
    { title: 'x'.repeat(161), field: 'description' },
  ]) {
    await assert.rejects(draftRoleField({}, input), { status: 400 });
  }
});

test('rejects unavailable providers, unrelated questions and malformed output', async () => {
  for (const provider of [
    {},
    mock({ question: 'What is robotics?' }),
    mock({ skills: ['one', null] }),
    { apiKey: 'test', generate: async () => ({ model: 'adaptive-engine', text: '{}' }) },
  ]) {
    await assert.rejects(draftRoleField(provider, { title, field: 'skills' }));
  }
});
