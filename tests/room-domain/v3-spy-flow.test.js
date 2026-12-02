'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { createHarness } = require('../helpers/room-v3');
const { SPY_WORD_SCOPE } = require('@cardboard/room-contracts');
const { reduceCommand } = require('@cardboard/room-domain');
const { applyProjectedEvent } = require('@cardboard/room-projection');
const { projectPageSnapshot } = require('../../modules/room-session/page-model');
const { isTieReturnPending, markTiePromptAcked } = require('../../packageSpy/utils/spyTiePrompt');

async function seedSpy(playerCount = 3) {
  const h = createHarness({ wordPairPicker: () => ({ id: 'fixed', civilianWord: '苹果', civilianBlurb: '水果', spyWord: '梨', spyBlurb: '另一种水果' }) });
  await h.seedMembers(playerCount);
  await h.command('host', 'START_WORKSHOP_SESSION', { payload: { mode: 'SPY' } });
  let snapshot = await h.snapshot('host');
  const sessionId = snapshot.view.session.sessionId;
  const started = await h.command('host', 'START_SPY_GAME', { context: { sessionId } });
  assert.equal(started.ok, true);
  snapshot = await h.snapshot('host');
  return { h, sessionId, gameId: snapshot.view.session.publicModeState.gameId };
}

function userForMember(snapshot, memberId) {
  const member = snapshot.view.room.members.find((item) => item.memberId === memberId);
  if (member.nickName === '房主') return 'host';
  return `u${member.seatNo}`;
}

async function finishSpeaking(h, sessionId, gameId) {
  while (true) {
    const snapshot = await h.snapshot('host');
    if (snapshot.view.session.workflow.step === 'SPY_VOTE') return snapshot;
    const publicSpy = snapshot.view.session.publicModeState;
    const userId = userForMember(snapshot, publicSpy.currentSpeakerMemberId);
    const result = await h.command(userId, 'ADVANCE_SPY_SPEAKER', {
      context: { sessionId, gameId, speakerTurnId: publicSpy.speakerTurnId }
    });
    assert.equal(result.ok, true);
  }
}

test('Spy 分牌仅进入本人 Actor View，公开状态和结算前事件不泄密', async () => {
  const { h, sessionId, gameId } = await seedSpy();
  const cards = [];
  for (const userId of ['host', 'u2', 'u3']) {
    const snapshot = await h.snapshot(userId);
    cards.push(snapshot.view.actor.privateModeState);
    const publicOnly = { room: snapshot.view.room, session: snapshot.view.session };
    assert.equal(JSON.stringify(publicOnly).includes('苹果'), false);
    assert.equal(JSON.stringify(publicOnly).includes('"梨"'), false);
  }
  assert.equal(cards.filter((item) => item.role === 'spy').length, 1);
  assert.equal(cards.filter((item) => item.role === 'civilian').length, 2);
  assert.equal(new Set(cards.map((item) => item.gameId)).size, 1);
  const preSettleEvents = (await h.app.sync('12345678', 0, { userId: 'host' })).events;
  const publicProjection = preSettleEvents.map((item) => ({
    publicEvents: item.publicEvents,
    publicPatch: item.publicPatch
  }));
  assert.equal(JSON.stringify(publicProjection).includes('苹果'), false);
  assert.equal(JSON.stringify(publicProjection).includes('"梨"'), false);
  assert.equal(preSettleEvents.some((item) => Object.prototype.hasOwnProperty.call(item, 'rawEvents')), false);
  assert.equal(preSettleEvents.some((item) => Object.prototype.hasOwnProperty.call(item, 'actorProjections')), false);
  assert.equal(gameId.length > 0 && sessionId.length > 0, true);
});

test('Spy 发言、投票、淘汰与两侧胜负自动推进', async () => {
  const { h, sessionId, gameId } = await seedSpy();
  let snapshot = await finishSpeaking(h, sessionId, gameId);
  const voteSessionId = snapshot.view.session.publicModeState.voteSessionId;
  const actorCards = {};
  for (const userId of ['host', 'u2', 'u3']) actorCards[userId] = (await h.snapshot(userId)).view.actor.privateModeState;
  const spyUser = Object.keys(actorCards).find((userId) => actorCards[userId].role === 'spy');
  const spyMemberId = (await h.snapshot(spyUser)).view.actor.memberId;
  for (const userId of ['host', 'u2', 'u3']) {
    const payload = userId === spyUser ? { abstain: true } : { targetMemberId: spyMemberId };
    await h.command(userId, 'SUBMIT_SPY_VOTE', { context: { sessionId, gameId, voteSessionId }, payload });
  }
  snapshot = await h.snapshot('host');
  assert.equal(snapshot.view.session.workflow.step, 'SPY_SETTLED');
  assert.equal(snapshot.view.session.publicModeState.winnerSide, 'civilian');
  assert.equal(snapshot.view.session.publicModeState.reveal.length, 3);
  assert.equal(snapshot.view.session.publicModeState.reveal.some((item) => item.role === 'spy'), true);

  await h.command('host', 'RESTART_SPY_GAME', { context: { sessionId, gameId } });
  snapshot = await h.snapshot('host');
  assert.notEqual(snapshot.view.session.publicModeState.gameId, gameId);
  assert.equal(snapshot.view.session.workflow.step, 'SPY_SPEAK');
  const stored = h.repo.rooms.get('12345678').facts;
  assert.equal(Object.values(stored.secrets).some((item) => item.gameId === gameId), false);
});

test('Spy 全员弃票产生无淘汰轮结果，并可开始下一轮', async () => {
  const { h, sessionId, gameId } = await seedSpy();
  let snapshot = await finishSpeaking(h, sessionId, gameId);
  const voteSessionId = snapshot.view.session.publicModeState.voteSessionId;
  for (const userId of ['host', 'u2', 'u3']) {
    await h.command(userId, 'SUBMIT_SPY_VOTE', { context: { sessionId, gameId, voteSessionId }, payload: { abstain: true } });
  }
  snapshot = await h.snapshot('host');
  assert.equal(snapshot.view.session.workflow.step, 'SPY_RESULT');
  assert.equal(snapshot.view.session.publicModeState.lastResult.eliminatedMemberId, null);
  await h.command('u2', 'START_NEXT_SPY_ROUND', {
    context: { sessionId, gameId, roundNo: snapshot.view.session.publicModeState.roundNo }
  });
  snapshot = await h.snapshot('host');
  assert.equal(snapshot.view.session.publicModeState.roundNo, 2);
  assert.equal(snapshot.view.session.workflow.step, 'SPY_SPEAK');
});

test('Spy 无人淘汰时下一轮使用新的随机发言顺序', async () => {
  const { h, sessionId, gameId } = await seedSpy(4);
  let snapshot = await finishSpeaking(h, sessionId, gameId);
  const voteSessionId = snapshot.view.session.publicModeState.voteSessionId;
  for (const userId of ['host', 'u2', 'u3', 'u4']) {
    await h.command(userId, 'SUBMIT_SPY_VOTE', {
      context: { sessionId, gameId, voteSessionId }, payload: { abstain: true }
    });
  }
  snapshot = await h.snapshot('host');
  assert.equal(snapshot.view.session.workflow.step, 'SPY_RESULT');
  const members = snapshot.view.room.members;
  const expectedOrder = [members[1].memberId, members[2].memberId, members[3].memberId, members[0].memberId];
  const domain = reduceCommand({
    aggregate: h.repo.rooms.get('12345678'),
    actorUserId: 'u2',
    command: {
      type: 'START_NEXT_SPY_ROUND',
      context: { sessionId, gameId, roundNo: 1 },
      payload: {}
    },
    deps: {
      now: 5000,
      idFactory: (prefix) => `${prefix}-next-round`,
      // Fisher-Yates 在四人队列上连续取 0，预期顺序是 2、3、4、1号位。
      random: () => 0
    }
  });
  assert.equal(domain.ok, true);
  assert.deepEqual(domain.aggregate.currentSession.modeState.spy.speakOrder, expectedOrder);
});

test('Spy 有人淘汰时保留上轮随机顺序并从淘汰者之后继续', async () => {
  const { h, sessionId, gameId } = await seedSpy(4);
  let snapshot = await finishSpeaking(h, sessionId, gameId);
  const previousOrder = snapshot.view.session.publicModeState.speakOrder.slice();
  const voteSessionId = snapshot.view.session.publicModeState.voteSessionId;
  const users = ['host', 'u2', 'u3', 'u4'];
  const cards = {};
  for (const userId of users) cards[userId] = (await h.snapshot(userId)).view.actor.privateModeState;
  const targetUser = users.find((userId) => cards[userId].role === 'civilian');
  const targetMemberId = (await h.snapshot(targetUser)).view.actor.memberId;
  for (const userId of users) {
    await h.command(userId, 'SUBMIT_SPY_VOTE', {
      context: { sessionId, gameId, voteSessionId },
      payload: userId === targetUser ? { abstain: true } : { targetMemberId }
    });
  }

  snapshot = await h.snapshot('host');
  assert.equal(snapshot.view.session.workflow.step, 'SPY_RESULT');
  const eliminatedIndex = previousOrder.indexOf(targetMemberId);
  const expectedOrder = [];
  for (let offset = 1; offset <= previousOrder.length; offset += 1) {
    const memberId = previousOrder[(eliminatedIndex + offset) % previousOrder.length];
    if (memberId !== targetMemberId) expectedOrder.push(memberId);
  }
  await h.command('u2', 'START_NEXT_SPY_ROUND', {
    context: { sessionId, gameId, roundNo: snapshot.view.session.publicModeState.roundNo }
  });
  snapshot = await h.snapshot('host');
  assert.deepEqual(snapshot.view.session.publicModeState.speakOrder, expectedOrder);

  // 下一轮开票：应投票人数不含已出局者；出局者不能再投
  snapshot = await finishSpeaking(h, sessionId, gameId);
  assert.equal(snapshot.view.session.workflow.step, 'SPY_VOTE');
  assert.equal(snapshot.view.session.publicModeState.requiredVoteCount, 3);
  const eliminatedSnap = await h.snapshot(targetUser);
  assert.equal(eliminatedSnap.view.actor.capabilities.SUBMIT_SPY_VOTE.allowed, false);
  const rejected = await h.command(targetUser, 'SUBMIT_SPY_VOTE', {
    context: {
      sessionId,
      gameId,
      voteSessionId: snapshot.view.session.publicModeState.voteSessionId
    },
    payload: { abstain: true }
  });
  assert.equal(rejected.ok, false);
});

test('Spy 平票加时只能投首轮并列成员，且并列本人不参与投票', async () => {
  const { h, sessionId, gameId } = await seedSpy();
  let snapshot = await finishSpeaking(h, sessionId, gameId);
  const firstVoteSessionId = snapshot.view.session.publicModeState.voteSessionId;
  const hostMemberId = snapshot.view.actor.memberId;
  const u2MemberId = (await h.snapshot('u2')).view.actor.memberId;

  await h.command('host', 'SUBMIT_SPY_VOTE', {
    context: { sessionId, gameId, voteSessionId: firstVoteSessionId }, payload: { targetMemberId: u2MemberId }
  });
  await h.command('u2', 'SUBMIT_SPY_VOTE', {
    context: { sessionId, gameId, voteSessionId: firstVoteSessionId }, payload: { targetMemberId: hostMemberId }
  });
  await h.command('u3', 'SUBMIT_SPY_VOTE', {
    context: { sessionId, gameId, voteSessionId: firstVoteSessionId }, payload: { abstain: true }
  });

  snapshot = await h.snapshot('host');
  assert.equal(snapshot.view.session.workflow.step, 'SPY_TIE_SPEAK');
  assert.deepEqual(new Set(snapshot.view.session.publicModeState.lastResult.tiedMemberIds), new Set([hostMemberId, u2MemberId]));

  snapshot = await finishSpeaking(h, sessionId, gameId);
  const tieVoteSessionId = snapshot.view.session.publicModeState.voteSessionId;
  const u3MemberId = (await h.snapshot('u3')).view.actor.memberId;
  assert.equal(snapshot.view.session.publicModeState.requiredVoteCount, 1);
  assert.equal(snapshot.view.actor.capabilities.SUBMIT_SPY_VOTE.allowed, false, '并列 host 不能投');
  assert.equal((await h.snapshot('u2')).view.actor.capabilities.SUBMIT_SPY_VOTE.allowed, false, '并列 u2 不能投');
  assert.equal((await h.snapshot('u3')).view.actor.capabilities.SUBMIT_SPY_VOTE.allowed, true, '非并列 u3 可投');

  const tiedCannotVote = await h.command('host', 'SUBMIT_SPY_VOTE', {
    context: { sessionId, gameId, voteSessionId: tieVoteSessionId }, payload: { targetMemberId: u2MemberId }
  });
  assert.equal(tiedCannotVote.ok, false);
  assert.equal(tiedCannotVote.errCode, 'NOT_PARTICIPANT');

  const invalid = await h.command('u3', 'SUBMIT_SPY_VOTE', {
    context: { sessionId, gameId, voteSessionId: tieVoteSessionId }, payload: { targetMemberId: u3MemberId }
  });

  assert.equal(invalid.ok, false);
  assert.equal(invalid.errCode, 'INVALID_ARGUMENT');
  assert.equal((await h.snapshot('u3')).view.actor.voteStatus.submitted, false);

  const resolved = await h.command('u3', 'SUBMIT_SPY_VOTE', {
    context: { sessionId, gameId, voteSessionId: tieVoteSessionId }, payload: { targetMemberId: hostMemberId }
  });
  assert.equal(resolved.ok, true);
  snapshot = await h.snapshot('host');
  assert.ok(
    ['SPY_RESULT', 'SPY_SETTLED'].includes(snapshot.view.session.workflow.step),
    '非并列一人表决后应收束本轮'
  );
  assert.equal(snapshot.view.session.publicModeState.lastResult.eliminatedMemberId, hostMemberId);
});

test('Spy 剩余全员平票时本轮不再投票，直接进入下一轮发言', async () => {
  const { h, sessionId, gameId } = await seedSpy();
  let snapshot = await finishSpeaking(h, sessionId, gameId);
  const voteSessionId = snapshot.view.session.publicModeState.voteSessionId;
  const hostId = snapshot.view.actor.memberId;
  const u2Id = (await h.snapshot('u2')).view.actor.memberId;
  const u3Id = (await h.snapshot('u3')).view.actor.memberId;
  assert.equal(snapshot.view.session.publicModeState.roundNo, 1);

  // 三人互投，最高票三人并列
  assert.equal((await h.command('host', 'SUBMIT_SPY_VOTE', {
    context: { sessionId, gameId, voteSessionId }, payload: { targetMemberId: u2Id }
  })).ok, true);
  assert.equal((await h.command('u2', 'SUBMIT_SPY_VOTE', {
    context: { sessionId, gameId, voteSessionId }, payload: { targetMemberId: u3Id }
  })).ok, true);
  assert.equal((await h.command('u3', 'SUBMIT_SPY_VOTE', {
    context: { sessionId, gameId, voteSessionId }, payload: { targetMemberId: hostId }
  })).ok, true);

  snapshot = await h.snapshot('host');
  assert.equal(snapshot.view.session.workflow.step, 'SPY_SPEAK');
  assert.equal(snapshot.view.session.publicModeState.roundNo, 2);
  assert.equal(snapshot.view.session.publicModeState.tieBreak, false);
  assert.equal(snapshot.view.session.publicModeState.voteSessionId, null);
  assert.equal(snapshot.view.session.publicModeState.lastResult, null);
  assert.equal(
    snapshot.view.session.publicModeState.players.filter((player) => player.alive).length,
    3,
    '全员并列不得淘汰任何人'
  );
});

test('Spy 平票加时后开启提问不重复提示平票，新的真实平票仍需确认', async () => {
  const { h, sessionId, gameId } = await seedSpy();
  const users = ['host', 'u2', 'u3'];
  const hostId = (await h.snapshot('host')).view.actor.memberId;
  const u2Id = (await h.snapshot('u2')).view.actor.memberId;
  const pageState = (view) => projectPageSnapshot(view).roomState.spyGame;
  async function castTie() {
    const snapshot = await finishSpeaking(h, sessionId, gameId);
    const context = { sessionId, gameId, voteSessionId: snapshot.view.session.publicModeState.voteSessionId };
    for (const [userId, payload] of [
      ['host', { targetMemberId: u2Id }],
      ['u2', { targetMemberId: hostId }],
      ['u3', { abstain: true }]
    ]) {
      assert.equal((await h.command(userId, 'SUBMIT_SPY_VOTE', { context, payload })).ok, true);
    }
    return h.snapshot('host');
  }

  const firstTie = await castTie();
  assert.equal(isTieReturnPending(pageState(firstTie.view)), true);
  markTiePromptAcked(pageState(firstTie.view));
  const vote = await finishSpeaking(h, sessionId, gameId);
  const before = await Promise.all(users.map((userId) => h.snapshot(userId)));
  assert.equal((await h.command('host', 'START_SPY_QUESTION_ROUND', {
    context: { sessionId, gameId, voteSessionId: vote.view.session.publicModeState.voteSessionId }
  })).ok, true);

  for (let index = 0; index < users.length; index += 1) {
    const snapshot = await h.snapshot(users[index]);
    const sync = await h.app.sync('12345678', before[index].seq, { userId: users[index] });
    const reduced = sync.events.reduce(applyProjectedEvent, before[index].view);
    assert.deepEqual(reduced, snapshot.view);
    assert.equal(snapshot.view.session.workflow.step, 'SPY_QUESTION');
    assert.equal(pageState(snapshot.view).tieBreak, true, '提问不应清除加时的投票约束');
    assert.equal(isTieReturnPending(pageState(snapshot.view)), false, 'Snapshot 恢复提问时不能误弹加时提示');
    assert.equal(isTieReturnPending(pageState(reduced)), false, 'Event 进入提问时不能误弹加时提示');
  }

  // 提问后重开票：仅非并列玩家投票；弃票无人出局，进入下一轮后再造真实平票
  const afterQuestion = await finishSpeaking(h, sessionId, gameId);
  assert.equal(afterQuestion.view.session.publicModeState.requiredVoteCount, 1);
  assert.equal((await h.command('u3', 'SUBMIT_SPY_VOTE', {
    context: {
      sessionId,
      gameId,
      voteSessionId: afterQuestion.view.session.publicModeState.voteSessionId
    },
    payload: { abstain: true }
  })).ok, true);
  const resultSnap = await h.snapshot('host');
  assert.equal(resultSnap.view.session.workflow.step, 'SPY_RESULT');
  assert.equal((await h.command('host', 'START_NEXT_SPY_ROUND', {
    context: { sessionId, gameId, roundNo: resultSnap.view.session.publicModeState.roundNo }
  })).ok, true);

  const nextTie = await castTie();
  assert.equal(nextTie.view.session.workflow.step, 'SPY_TIE_SPEAK');
  assert.equal(isTieReturnPending(pageState(nextTie.view)), true, '再次真实平票必须重新确认');
});

test('Spy 开票仅在全员发言完成后自动触发，房主不能手动开票', async () => {
  const { h, sessionId, gameId } = await seedSpy();
  let snapshot = await h.snapshot('host');
  assert.equal(snapshot.view.actor.capabilities.OPEN_SPY_VOTE.allowed, false);
  const rejected = await h.command('host', 'OPEN_SPY_VOTE', {
    context: {
      sessionId,
      gameId,
      speakerTurnId: snapshot.view.session.publicModeState.speakerTurnId
    }
  });
  assert.equal(rejected.ok, false);
  assert.equal(rejected.errCode, 'INVALID_TRANSITION');
  assert.equal((await h.snapshot('host')).view.session.workflow.step, 'SPY_SPEAK');

  snapshot = await finishSpeaking(h, sessionId, gameId);
  assert.equal(snapshot.view.session.workflow.step, 'SPY_VOTE');
  assert.ok(snapshot.view.session.publicModeState.voteSessionId);
});

test('Spy 投票中房主可开启一轮提问，全员问完后自动回到投票', async () => {
  const { h, sessionId, gameId } = await seedSpy();
  let snapshot = await finishSpeaking(h, sessionId, gameId);
  assert.equal(snapshot.view.session.workflow.step, 'SPY_VOTE');
  assert.equal(snapshot.view.actor.capabilities.START_SPY_QUESTION_ROUND.allowed, true);
  const voteSessionId = snapshot.view.session.publicModeState.voteSessionId;

  const started = await h.command('host', 'START_SPY_QUESTION_ROUND', {
    context: { sessionId, gameId, voteSessionId }
  });
  assert.equal(started.ok, true);
  snapshot = await h.snapshot('host');
  assert.equal(snapshot.view.session.workflow.step, 'SPY_QUESTION');
  assert.equal(snapshot.view.route.name, 'spySpeak');
  assert.equal(snapshot.view.session.publicModeState.questionRound, true);
  assert.equal(snapshot.view.actor.capabilities.START_SPY_QUESTION_ROUND.allowed, false);

  while ((await h.snapshot('host')).view.session.workflow.step === 'SPY_QUESTION') {
    snapshot = await h.snapshot('host');
    const state = snapshot.view.session.publicModeState;
    const userId = userForMember(snapshot, state.currentSpeakerMemberId);
    const advanced = await h.command(userId, 'ADVANCE_SPY_SPEAKER', {
      context: { sessionId, gameId, speakerTurnId: state.speakerTurnId }
    });
    assert.equal(advanced.ok, true);
  }

  snapshot = await h.snapshot('host');
  assert.equal(snapshot.view.session.workflow.step, 'SPY_VOTE');
  assert.ok(snapshot.view.session.publicModeState.voteSessionId);
  assert.notEqual(snapshot.view.session.publicModeState.voteSessionId, voteSessionId);
  assert.equal(snapshot.view.session.publicModeState.questionRoundUsed, true);
  assert.equal(snapshot.view.actor.capabilities.START_SPY_QUESTION_ROUND.allowed, false);

  const again = await h.command('host', 'START_SPY_QUESTION_ROUND', {
    context: {
      sessionId,
      gameId,
      voteSessionId: snapshot.view.session.publicModeState.voteSessionId
    }
  });
  assert.equal(again.ok, false);
  assert.equal(again.errCode, 'INVALID_TRANSITION');
});

test('Spy 中途淘汰只公开淘汰者身份，不公开任何词语或其他身份', async () => {
  const { h, sessionId, gameId } = await seedSpy(4);
  let snapshot = await finishSpeaking(h, sessionId, gameId);
  const voteSessionId = snapshot.view.session.publicModeState.voteSessionId;
  const cards = {};
  for (const userId of ['host', 'u2', 'u3', 'u4']) {
    cards[userId] = (await h.snapshot(userId)).view.actor.privateModeState;
  }
  const targetUser = Object.keys(cards).find((userId) => cards[userId].role === 'civilian');
  const targetMemberId = (await h.snapshot(targetUser)).view.actor.memberId;
  for (const userId of ['host', 'u2', 'u3', 'u4']) {
    const payload = userId === targetUser ? { abstain: true } : { targetMemberId };
    await h.command(userId, 'SUBMIT_SPY_VOTE', { context: { sessionId, gameId, voteSessionId }, payload });
  }

  snapshot = await h.snapshot('host');
  assert.equal(snapshot.view.session.workflow.step, 'SPY_RESULT');
  assert.equal(snapshot.view.session.publicModeState.lastResult.eliminatedRole, 'civilian');
  assert.equal(snapshot.view.session.publicModeState.reveal.length, 0);
  const publicJson = JSON.stringify(snapshot.view.session);
  assert.equal(publicJson.includes('苹果'), false);
  assert.equal(publicJson.includes('"梨"'), false);
});

test('Spy 超时后的目标票由服务端强制记为弃票', async () => {
  const { h, sessionId, gameId } = await seedSpy();
  let snapshot = await finishSpeaking(h, sessionId, gameId);
  const state = snapshot.view.session.publicModeState;
  const voteSessionId = state.voteSessionId;
  const targetMemberId = state.players.find((item) => item.memberId !== snapshot.view.actor.memberId).memberId;
  h.advanceTime(2 * 60 * 1000 + 1);
  const result = await h.command('host', 'SUBMIT_SPY_VOTE', {
    context: { sessionId, gameId, voteSessionId }, payload: { targetMemberId }
  });
  assert.equal(result.ok, true);
  snapshot = await h.snapshot('host');
  assert.equal(snapshot.view.actor.voteStatus.vote, 'abstain');
  assert.equal(snapshot.view.actor.voteStatus.targetMemberId, null);
});

test('Spy 已投票成员离开后从当轮进度移除，其他成员仍需完成投票', async () => {
  const { h, sessionId, gameId } = await seedSpy(4);
  let snapshot = await finishSpeaking(h, sessionId, gameId);
  const voteSessionId = snapshot.view.session.publicModeState.voteSessionId;
  const cards = {};
  for (const userId of ['host', 'u2', 'u3', 'u4']) {
    cards[userId] = (await h.snapshot(userId)).view.actor.privateModeState;
  }
  const leavingUser = ['u2', 'u3', 'u4'].find((userId) => cards[userId].role === 'civilian');
  const remainingUsers = ['u2', 'u3', 'u4'].filter((userId) => userId !== leavingUser);

  await h.command('host', 'SUBMIT_SPY_VOTE', {
    context: { sessionId, gameId, voteSessionId }, payload: { abstain: true }
  });
  await h.command(leavingUser, 'SUBMIT_SPY_VOTE', {
    context: { sessionId, gameId, voteSessionId }, payload: { abstain: true }
  });
  await h.command(leavingUser, 'LEAVE_ROOM');
  await h.command(remainingUsers[0], 'SUBMIT_SPY_VOTE', {
    context: { sessionId, gameId, voteSessionId }, payload: { abstain: true }
  });
  snapshot = await h.snapshot('host');
  assert.equal(snapshot.view.session.workflow.step, 'SPY_VOTE');
  await h.command(remainingUsers[1], 'SUBMIT_SPY_VOTE', {
    context: { sessionId, gameId, voteSessionId }, payload: { abstain: true }
  });
  assert.equal((await h.snapshot('host')).view.session.workflow.step, 'SPY_RESULT');
});

test('Spy 离房成员已经提交的票不再参与当轮淘汰', async () => {
  const { h, sessionId, gameId } = await seedSpy(5);
  let snapshot = await finishSpeaking(h, sessionId, gameId);
  const voteSessionId = snapshot.view.session.publicModeState.voteSessionId;
  const cards = {};
  for (const userId of ['host', 'u2', 'u3', 'u4', 'u5']) {
    cards[userId] = (await h.snapshot(userId)).view.actor.privateModeState;
  }
  const leavingUser = ['u2', 'u3', 'u4', 'u5'].find((userId) => cards[userId].role === 'civilian');
  const targetUser = ['host', 'u2', 'u3', 'u4', 'u5']
    .find((userId) => userId !== leavingUser && cards[userId].role === 'civilian');
  const targetMemberId = (await h.snapshot(targetUser)).view.actor.memberId;

  await h.command(leavingUser, 'SUBMIT_SPY_VOTE', {
    context: { sessionId, gameId, voteSessionId }, payload: { targetMemberId }
  });
  await h.command(leavingUser, 'LEAVE_ROOM');
  for (const userId of ['host', 'u2', 'u3', 'u4', 'u5'].filter((id) => id !== leavingUser)) {
    await h.command(userId, 'SUBMIT_SPY_VOTE', {
      context: { sessionId, gameId, voteSessionId }, payload: { abstain: true }
    });
  }
  snapshot = await h.snapshot('host');
  assert.equal(snapshot.view.session.workflow.step, 'SPY_RESULT');
  assert.equal(snapshot.view.session.publicModeState.lastResult.eliminatedMemberId, null);
});

test('Spy 连续至少5局内同一词对不再一同出现', async () => {
  const pool = [
    { id: 'p1', civilianWord: '开关', civilianBlurb: 'a', spyWord: '单击', spyBlurb: 'b' },
    { id: 'p2', civilianWord: '拖拽', civilianBlurb: 'a', spyWord: '甩动', spyBlurb: 'b' },
    { id: 'p3', civilianWord: '长按', civilianBlurb: 'a', spyWord: '快击', spyBlurb: 'b' },
    { id: 'p4', civilianWord: '缩放', civilianBlurb: 'a', spyWord: '旋转', spyBlurb: 'b' },
    { id: 'p5', civilianWord: '滑动', civilianBlurb: 'a', spyWord: '轻扫', spyBlurb: 'b' },
    { id: 'p6', civilianWord: '双击', civilianBlurb: 'a', spyWord: '按下', spyBlurb: 'b' }
  ];
  const pairKey = (pair) => [pair.civilianWord, pair.spyWord].sort().join('|');
  const seenExcludeSizes = [];
  const seenSelectedScopes = [];
  const h = createHarness({
    wordPairPicker: (_random, options) => {
      const exclude = new Set((options && options.excludeKeys) || []);
      seenExcludeSizes.push(exclude.size);
      seenSelectedScopes.push((options && options.selectedScopes || []).slice());
      const next = pool.find((pair) => !exclude.has(pairKey(pair)));
      assert.ok(next, '排除近5局后仍应抽到新词对');
      return { ...next };
    }
  });
  await h.seedMembers(3);
  await h.command('host', 'START_WORKSHOP_SESSION', { payload: { mode: 'SPY' } });
  let snapshot = await h.snapshot('host');
  const sessionId = snapshot.view.session.sessionId;
  const keys = [];
  for (let i = 0; i < 6; i += 1) {
    const prevGameId = snapshot.view.session.publicModeState && snapshot.view.session.publicModeState.gameId;
    const started = await h.command('host', i === 0 ? 'START_SPY_GAME' : 'RESTART_SPY_GAME', {
      context: i === 0 ? { sessionId } : { sessionId, gameId: prevGameId },
      payload: i === 0 ? {
        wordScopes: [SPY_WORD_SCOPE.CLICK_SINGLE, SPY_WORD_SCOPE.SYNERGY]
      } : {}
    });
    assert.equal(started.ok, true);
    snapshot = await h.snapshot('host');
    const gameId = snapshot.view.session.publicModeState.gameId;
    const words = [];
    for (const userId of ['host', 'u2', 'u3']) {
      words.push((await h.snapshot(userId)).view.actor.privateModeState.word);
    }
    const unique = [...new Set(words)];
    assert.equal(unique.length, 2);
    keys.push([unique[0], unique[1]].sort().join('|'));

    await finishSpeaking(h, sessionId, gameId);
    snapshot = await h.snapshot('host');
    const voteSessionId = snapshot.view.session.publicModeState.voteSessionId;
    const actorCards = {};
    for (const userId of ['host', 'u2', 'u3']) {
      actorCards[userId] = (await h.snapshot(userId)).view.actor.privateModeState;
    }
    const spyUser = Object.keys(actorCards).find((userId) => actorCards[userId].role === 'spy');
    const spyMemberId = (await h.snapshot(spyUser)).view.actor.memberId;
    for (const userId of ['host', 'u2', 'u3']) {
      const payload = userId === spyUser ? { abstain: true } : { targetMemberId: spyMemberId };
      await h.command(userId, 'SUBMIT_SPY_VOTE', {
        context: { sessionId, gameId, voteSessionId },
        payload
      });
    }
    snapshot = await h.snapshot('host');
    assert.equal(snapshot.view.session.workflow.step, 'SPY_SETTLED');
  }
  assert.deepEqual(seenExcludeSizes, [0, 1, 2, 3, 4, 5]);
  assert.deepEqual(seenSelectedScopes, Array.from({ length: 6 }, () => [
    SPY_WORD_SCOPE.CLICK_SINGLE,
    SPY_WORD_SCOPE.SYNERGY
  ]), '重开同一场次时应沿用首局的词库范围');
  for (let i = 0; i < keys.length; i += 1) {
    for (let j = Math.max(0, i - 5); j < i; j += 1) {
      assert.notEqual(keys[i], keys[j], `第${i + 1}局与第${j + 1}局不应重复同一词对`);
    }
  }
  assert.deepEqual(
    h.repo.rooms.get('12345678').room.spyRecentPairKeys,
    keys.slice().reverse().slice(0, 5)
  );
});
