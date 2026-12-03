'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.join(__dirname, '../..');

function read(rel) {
  return fs.readFileSync(path.join(ROOT, rel), 'utf8');
}

function loadPageFactory() {
  const source = read('pages/main-pages/halliGalli/gamepage/index.js');
  let pageDef = null;
  const sandbox = {
    module: { exports: {} },
    exports: {},
    require(id) {
      if (id.endsWith('utils/goRoomPage')) return { goRoomPage: async () => {} };
      if (id.endsWith('utils/avatars')) {
        return { prepareMembersForDisplay: async (members) => members };
      }
      if (id.endsWith('utils/pageInteractionLock')) {
        return {
          runPageInteraction: async (_page, fn) => fn(),
          runPageNavigation: async (_page, fn) => fn(),
          withPageInteractionLock: (definition) => definition
        };
      }
      if (id.endsWith('modules/room-session/index')) {
        return {
          bindPageToRoomSession: async () => {},
          dispatchRoomCommand: async () => ({ ok: true }),
          followRoomRouteAfterCommand: async () => {},
          getRoomPageSnapshot: async () => ({ ok: false }),
          unbindPageFromRoomSession: () => {}
        };
      }
      if (id.endsWith('utils/pageNavigate')) return { clearPendingNavigation: () => {} };
      if (id.endsWith('utils/staticCdn')) {
        return { staticCdnUrl: (rel) => `/cdn/${rel}` };
      }
      throw new Error(`unexpected require: ${id}`);
    },
    Page(definition) {
      pageDef = definition;
      return definition;
    },
    getApp() {
      return { globalData: {} };
    },
    wx: {
      showToast() {},
      createInnerAudioContext() {
        return {
          src: '',
          obeyMuteSwitch: true,
          stop() {},
          seek() {},
          play() {},
          destroy() {}
        };
      },
      vibrateShort() {},
      nextTick(fn) { fn(); },
      createSelectorQuery: undefined
    },
    console,
    setTimeout,
    clearTimeout
  };
  vm.runInNewContext(source, sandbox, { filename: 'halli-gamepage.js' });
  assert.ok(pageDef, 'Page() 未注册');
  return pageDef;
}

function createPage(overrides = {}) {
  const definition = loadPageFactory();
  const page = Object.assign(Object.create(definition), definition, {
    data: { ...definition.data, ...overrides.data },
    setData(patch) {
      Object.assign(this.data, patch);
      if (typeof overrides.onSetData === 'function') overrides.onSetData(patch);
    },
    createSelectorQuery() {
      return {
        select() { return this; },
        boundingClientRect() { return this; },
        exec(cb) {
          cb([
            { width: 300 },
            { width: 42 }
          ]);
        }
      };
    }
  });
  return page;
}

test('说明书标签为玩法1/玩法2，不再使用图示', () => {
  const js = read('pages/main-pages/halliGalli/gamepage/index.js');
  const wxml = read('pages/main-pages/halliGalli/gamepage/index.wxml');
  assert.match(js, /label:\s*`玩法\$\{index \+ 1\}`/);
  assert.doesNotMatch(js, /图示/);
  assert.match(wxml, /左右滑动切换玩法版本/);
  assert.doesNotMatch(wxml, /图示版本/);
});

test('德国心脏病房主通过说明书抢铃步骤进入全屏铃铛，干瞪眼不可见', async () => {
  const wxml = read('pages/main-pages/halliGalli/gamepage/index.wxml');
  const wxss = read('pages/main-pages/halliGalli/gamepage/index.wxss');
  assert.match(wxml, /canOpenFullscreenBell/);
  assert.match(wxml, /handleStepCardTap/);
  assert.match(wxml, /is-bell-entry/);
  assert.match(wxml, /class="bell-entry-hint"[\s\S]*点按铃铛打开全屏响铃/);
  assert.match(wxml, /点按铃铛打开全屏响铃<\/text>[\s\S]*<view class="step-img-wrap">/);
  assert.match(wxml, /点按铃铛打开全屏响铃[\s\S]*<text class="step-desc">\{\{step\.desc\}\}<\/text>/);
  assert.doesNotMatch(wxml, /\? '点按铃铛打开全屏响铃' : step\.desc/);
  assert.match(wxml, /fullscreen-bell-mask/);
  assert.match(wxml, /catchtouchstart="handleRingBell"/);
  assert.doesNotMatch(wxml, /bindtap="handleRingBell"/);
  assert.match(wxml, /fullscreen-bell-icon" src="\/assets\/halliGalli\/bell-cutout\.png"/);
  assert.doesNotMatch(wxml, /fullscreen-bell-icon" src="\/assets\/halliGalli\/icon-bell\.svg"/);
  assert.doesNotMatch(wxml, /fullscreen-bell-icon" src="\/assets\/halliGalli\/step-ring\.png"/);
  assert.match(wxml, /滑动以返回/);
  assert.doesNotMatch(wxml, /bell-entry-btn/);
  assert.doesNotMatch(wxml, />全屏铃铛</);
  assert.match(wxss, /\.step-wrap\.is-bell-entry/);
  assert.match(wxss, /\.bell-entry-hint\s*\{[\s\S]*position:\s*absolute[\s\S]*top:\s*12rpx[\s\S]*left:\s*12rpx[\s\S]*right:\s*64rpx[\s\S]*color:\s*#45AD59[\s\S]*text-align:\s*left/);
  assert.match(wxss, /bell-entry-breathe/);
  assert.match(wxss, /bell-entry-glow/);
  assert.match(wxss, /@keyframes\s+bell-entry-breathe/);
  assert.match(wxss, /@keyframes\s+bell-entry-glow/);

  const page = createPage();
  await page._applySnapshot({
    ok: true,
    isHost: true,
    selectedModeId: 'halliGalli',
    members: [{ playerIndex: 1, nickName: '房主', isMe: true }],
    roomState: { currentPlayerIndex: 1 },
    view: { actor: { capabilities: { END_HALLI_ACTIVITY: { allowed: true } } } }
  });
  assert.equal(page.data.canOpenFullscreenBell, true);
  assert.equal(page.data.isGanDengYan, false);

  await page._applySnapshot({
    ok: true,
    isHost: true,
    selectedModeId: 'ganDengYan',
    members: [{ playerIndex: 1, nickName: '房主', isMe: true }],
    roomState: { currentPlayerIndex: 1 },
    view: { actor: { capabilities: { END_HALLI_ACTIVITY: { allowed: true } } } }
  });
  assert.equal(page.data.canOpenFullscreenBell, false);
  assert.equal(page.data.isGanDengYan, true);

  await page._applySnapshot({
    ok: true,
    isHost: false,
    selectedModeId: 'halliGalli',
    members: [{ playerIndex: 2, nickName: '玩家2', isMe: true }],
    roomState: { currentPlayerIndex: 1 },
    view: { actor: { capabilities: {} } }
  });
  assert.equal(page.data.canOpenFullscreenBell, false);
});

test('全屏铃铛为本地叠层：点抢铃打开、响铃、滑动返回关闭', async () => {
  const plays = [];
  const page = createPage();
  page._bellAudio = {
    src: '/assets/halliGalli/bell-ring.wav',
    stop() {},
    seek() {},
    play() { plays.push('play'); },
    destroy() {}
  };
  page.data.canOpenFullscreenBell = true;

  page.handleStepCardTap({ currentTarget: { dataset: { key: 'deal' } } });
  assert.equal(page.data.fullscreenBellOpen, false);

  page.handleStepCardTap({ currentTarget: { dataset: { key: 'ring' } } });
  assert.equal(page.data.fullscreenBellOpen, true);
  assert.equal(page.data.slideProgress, 0);

  page.handleRingBell();
  assert.equal(page.data.bellPressed, true);
  assert.equal(plays.length, 1);

  page._slideInsetPx = 4;
  page._slideMaxTravelPx = 200;
  page.setData({ slideThumbLeftPx: 4, slideProgress: 0 });
  page.onSlideTouchStart({ touches: [{ clientX: 10 }] });
  page.onSlideTouchMove({ touches: [{ clientX: 190 }] });
  assert.ok(page.data.slideProgress >= 0.82);
  page.onSlideTouchEnd();
  assert.equal(page.data.fullscreenBellOpen, false);
});

test('铃声与说明书同款铃铛抠图资源随包存在', () => {
  assert.ok(fs.existsSync(path.join(ROOT, 'assets/halliGalli/bell-ring.wav')));
  assert.ok(fs.existsSync(path.join(ROOT, 'assets/halliGalli/bell-cutout.png')));
});
