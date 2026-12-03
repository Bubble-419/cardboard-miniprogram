'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

function read(relativePath) {
  return fs.readFileSync(path.resolve(__dirname, '../..', relativePath), 'utf8');
}

test('Spy 开局页玩法说明正文与发言页使用相同基准字号', () => {
  const introStyles = read('packageSpy/pages/modeIndex/index.wxss');
  const speakStyles = read('packageSpy/pages/speak/index.wxss');

  assert.match(
    introStyles,
    /\.section-rules \.rules-item\s*\{[^}]*font-size:\s*26rpx;/s
  );
  assert.match(
    speakStyles,
    /\.rules-item\s*\{[^}]*font-size:\s*26rpx;/s
  );
});
