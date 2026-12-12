/**
 * Behaviour the registry schema cannot express (for example what a failed
 * history purge leaves behind) lives in TOOL_NOTES, so regenerating
 * docs/mcp/tools.md keeps it.
 *
 *   node --test scripts/__tests__/render-doc-tool-notes.test.mjs
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { renderDoc } from '../generate-mcp-tools-doc.mjs';

const tool = (name) => ({
  name,
  description: 'Does a thing.',
  inputProperties: [{ name: 'id', type: 'string', required: true, enumValues: [], description: 'Memory ID' }],
});

test('update_memory documents the failed history purge and how to retry', () => {
  const doc = renderDoc([tool('update_memory')]);
  const section = doc.slice(doc.indexOf('### update_memory'), doc.indexOf('## Platform Tools'));
  assert.match(section, /history_purge_failed/);
  assert.match(section, /not rolled back/);
  assert.match(section, /"forget_history": true/);
  assert.ok(section.indexOf('history_purge_failed') > section.indexOf('| `id` |'), 'notes follow the parameter table');
});

test('a tool without notes renders none', () => {
  const doc = renderDoc([tool('get_memory')]);
  assert.ok(!doc.includes('history_purge_failed'));
});
