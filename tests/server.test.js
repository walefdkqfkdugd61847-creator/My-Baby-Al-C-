import test from 'node:test';
import assert from 'node:assert/strict';
import { toClaudeMessages, parseReply } from '../server/index.js';

test('server: roles alternate and start with user', () => {
  const m = toClaudeMessages([{ from: 'avatar', text: 'hi' }, { from: 'user', text: 'a' }, { from: 'user', text: 'b' }, { from: 'avatar', text: 'c' }]);
  assert.deepEqual(m.map((x) => x.role), ['user', 'assistant']);
  assert.equal(m[0].content, 'a\nb');
});
test('server: parses fenced JSON and falls back to plain text', () => {
  assert.deepEqual(parseReply('```json\n{"text":"Hi","mood":"Shy","action":"hug"}\n```'), { text: 'Hi', mood: 'Shy', action: 'hug' });
  assert.deepEqual(parseReply('just text'), { text: 'just text' });
  assert.equal(parseReply('{"text":"x","mood":"Evil","action":"explode"}').mood, undefined);
});
