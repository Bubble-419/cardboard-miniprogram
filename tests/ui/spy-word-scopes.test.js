'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { SPY_WORD_SCOPES } = require('@cardboard/room-contracts');
const {
  createSpyWordScopeGroups,
  selectedSpyWordScopes,
  selectedSpyWordCount,
  toggleSpyWordCategory,
  toggleSpyWordScope
} = require('../../packageSpy/utils/spyWordScopes');

function read(relativePath) {
  return fs.readFileSync(path.resolve(__dirname, '../..', relativePath), 'utf8');
}

test('Spy 房主词库范围默认全选并按 1/2 类拆分单点与多点', () => {
  const groups = createSpyWordScopeGroups();
  assert.deepEqual(groups.map((group) => ({
    id: group.id,
    title: group.title,
    scopes: group.scopes.map((scope) => scope.label)
  })), [
    { id: 'click', title: '点击类', scopes: ['单点', '多点'] },
    { id: 'motion', title: '位移类', scopes: ['单点', '多点'] },
    { id: 'synergy', title: '多维协同', scopes: ['全部'] },
    { id: 'conflict', title: '冲突调和', scopes: ['全部'] }
  ]);
  assert.equal(selectedSpyWordCount(groups), 36);
  assert.deepEqual(selectedSpyWordScopes(groups), SPY_WORD_SCOPES);
});

test('Spy 词库范围可整类或子类切换，但不允许清空全部范围', () => {
  let groups = createSpyWordScopeGroups();
  let result = toggleSpyWordCategory(groups, 'click');
  assert.equal(result.ok, true);
  groups = result.groups;
  assert.deepEqual(selectedSpyWordScopes(groups), [
    'MOTION_SINGLE', 'MOTION_MULTI', 'SYNERGY', 'CONFLICT'
  ]);

  result = toggleSpyWordScope(groups, 'MOTION_MULTI');
  assert.equal(result.ok, true);
  groups = result.groups;
  assert.equal(selectedSpyWordCount(groups), 24);

  for (const scopeId of ['MOTION_SINGLE', 'SYNERGY']) {
    result = toggleSpyWordScope(groups, scopeId);
    assert.equal(result.ok, true);
    groups = result.groups;
  }
  result = toggleSpyWordScope(groups, 'CONFLICT');
  assert.equal(result.ok, false);
  assert.deepEqual(selectedSpyWordScopes(result.groups), ['CONFLICT']);
});

test('Spy 开局页展示范围选择并将选中值随 START_SPY_GAME 提交', () => {
  const markup = read('packageSpy/pages/modeIndex/index.wxml');
  const pageSource = read('packageSpy/pages/modeIndex/index.js');
  const modeSource = read('packageSpy/utils/spyMode.js');
  assert.match(markup, /词库范围/);
  assert.match(markup, /bindtap="onToggleWordCategory"/);
  assert.match(markup, /bindtap="onToggleWordScope"/);
  assert.match(pageSource, /wordScopes:\s*selectedSpyWordScopes\(this\.data\.wordScopeGroups\)/);
  assert.match(modeSource, /START_SPY_GAME[\s\S]*?payload\s*=\s*\{\s*wordScopes:/);
});
