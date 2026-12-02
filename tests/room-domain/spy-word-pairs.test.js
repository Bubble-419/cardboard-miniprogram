'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { SPY_WORD_SCOPE } = require('@cardboard/room-contracts');
const {
  SPY_WORD_PAIRS,
  WORD_ENTRIES,
  CONTRAST_PICK_RATE,
  RECENT_PAIR_COOLDOWN,
  pickRandomWordPair,
  pairIdentityKey
} = require('../../packages/room-domain/spyWordPairs');

function sequenceRandom(values) {
  let i = 0;
  return () => {
    if (i >= values.length) {
      throw new Error(`random sequence exhausted at call ${i}`);
    }
    const value = values[i];
    i += 1;
    return value;
  };
}

function contrastKeySet() {
  return new Set(
    SPY_WORD_PAIRS.map((pair) => [pair.wordA, pair.wordB].sort().join('|'))
  );
}

describe('pickRandomWordPair 80/20', () => {
  it('exports contrast pick rate 0.8', () => {
    assert.equal(CONTRAST_PICK_RATE, 0.8);
  });

  it('uses contrast pairs when mode roll is below 0.8', () => {
    const keys = contrastKeySet();
    // mode < 0.8, pair index 0, swap=false (roll >= 0.5)
    const result = pickRandomWordPair(sequenceRandom([0.1, 0, 0.6]));
    assert.ok(result);
    assert.equal(result.id, SPY_WORD_PAIRS[0].id);
    assert.equal(result.civilianWord, SPY_WORD_PAIRS[0].wordA);
    assert.equal(result.spyWord, SPY_WORD_PAIRS[0].wordB);
    assert.ok(keys.has([result.civilianWord, result.spyWord].sort().join('|')));
  });

  it('swaps civilian/spy words when swap roll is below 0.5', () => {
    // mode < 0.8, pair index 0, swap=true
    const result = pickRandomWordPair(sequenceRandom([0.1, 0, 0.2]));
    assert.equal(result.civilianWord, SPY_WORD_PAIRS[0].wordB);
    assert.equal(result.spyWord, SPY_WORD_PAIRS[0].wordA);
    assert.equal(result.id, SPY_WORD_PAIRS[0].id);
  });

  it('picks two distinct WORD_ENTRIES when mode roll is at or above 0.8', () => {
    const words = new Set(WORD_ENTRIES.map((item) => item.word));
    // mode >= 0.8, i=0, j mapped to 1, swap=false
    const result = pickRandomWordPair(sequenceRandom([0.8, 0, 0, 0.6]));
    assert.ok(result);
    assert.equal(result.id, `random-${WORD_ENTRIES[0].word}-${WORD_ENTRIES[1].word}`);
    assert.equal(result.civilianWord, WORD_ENTRIES[0].word);
    assert.equal(result.spyWord, WORD_ENTRIES[1].word);
    assert.notEqual(result.civilianWord, result.spyWord);
    assert.ok(words.has(result.civilianWord));
    assert.ok(words.has(result.spyWord));
    assert.equal(result.civilianBlurb, WORD_ENTRIES[0].blurb);
    assert.equal(result.spyBlurb, WORD_ENTRIES[1].blurb);
  });

  it('keeps free-pair id stable across role swap', () => {
    // mode >= 0.8, i=0, j->1, swap=true
    const result = pickRandomWordPair(sequenceRandom([0.85, 0, 0, 0.2]));
    assert.equal(result.id, `random-${WORD_ENTRIES[0].word}-${WORD_ENTRIES[1].word}`);
    assert.equal(result.civilianWord, WORD_ENTRIES[1].word);
    assert.equal(result.spyWord, WORD_ENTRIES[0].word);
  });

  it('exports recent pair cooldown of 5 games', () => {
    assert.equal(RECENT_PAIR_COOLDOWN, 5);
  });

  it('pairIdentityKey ignores civilian/spy role order', () => {
    assert.equal(
      pairIdentityKey({ civilianWord: '开关', spyWord: '单击' }),
      pairIdentityKey({ civilianWord: '单击', spyWord: '开关' })
    );
    assert.equal(pairIdentityKey('开关', '单击'), pairIdentityKey('单击', '开关'));
  });

  it('skips excluded contrast pairs within cooldown window', () => {
    const blocked = SPY_WORD_PAIRS.slice(0, 3).map((pair) => pairIdentityKey(pair.wordA, pair.wordB));
    // mode < 0.8, first remaining index 0 in filtered pool (= original [3]), swap=false
    const result = pickRandomWordPair(sequenceRandom([0.1, 0, 0.6]), { excludeKeys: blocked });
    assert.ok(result);
    assert.equal(result.id, SPY_WORD_PAIRS[3].id);
    assert.equal(blocked.includes(pairIdentityKey(result)), false);
  });

  it('为 36 个词条标注可筛选的六个范围', () => {
    const counts = WORD_ENTRIES.reduce((result, entry) => {
      result[entry.scope] = (result[entry.scope] || 0) + 1;
      return result;
    }, {});
    assert.deepEqual(counts, {
      [SPY_WORD_SCOPE.CLICK_SINGLE]: 6,
      [SPY_WORD_SCOPE.CLICK_MULTI]: 3,
      [SPY_WORD_SCOPE.MOTION_SINGLE]: 6,
      [SPY_WORD_SCOPE.MOTION_MULTI]: 3,
      [SPY_WORD_SCOPE.SYNERGY]: 9,
      [SPY_WORD_SCOPE.CONFLICT]: 9
    });
  });

  it('预设对比词对的两个词都必须位于已选范围', () => {
    const result = pickRandomWordPair(sequenceRandom([0.1, 0, 0.6]), {
      selectedScopes: [SPY_WORD_SCOPE.CLICK_MULTI]
    });
    const scopeByWord = Object.fromEntries(WORD_ENTRIES.map((entry) => [entry.word, entry.scope]));
    assert.match(result.id, /^ixdl-/);
    assert.equal(scopeByWord[result.civilianWord], SPY_WORD_SCOPE.CLICK_MULTI);
    assert.equal(scopeByWord[result.spyWord], SPY_WORD_SCOPE.CLICK_MULTI);
  });

  it('自由随机词对也只从已选范围内取两个不同词', () => {
    const result = pickRandomWordPair(sequenceRandom([0.8, 0, 0, 0.6]), {
      selectedScopes: [SPY_WORD_SCOPE.SYNERGY]
    });
    const scopeByWord = Object.fromEntries(WORD_ENTRIES.map((entry) => [entry.word, entry.scope]));
    assert.match(result.id, /^random-/);
    assert.notEqual(result.civilianWord, result.spyWord);
    assert.equal(scopeByWord[result.civilianWord], SPY_WORD_SCOPE.SYNERGY);
    assert.equal(scopeByWord[result.spyWord], SPY_WORD_SCOPE.SYNERGY);
  });
});
