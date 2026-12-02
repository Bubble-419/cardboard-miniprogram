'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

function read(relativePath) {
  return fs.readFileSync(path.resolve(__dirname, '../..', relativePath), 'utf8');
}

function loadComponent(relativePath) {
  const modulePath = path.resolve(__dirname, '../..', relativePath);
  const original = global.Component;
  let definition;
  global.Component = (value) => { definition = value; };
  delete require.cache[require.resolve(modulePath)];
  require(modulePath);
  delete require.cache[require.resolve(modulePath)];
  global.Component = original;
  return definition;
}

function createFlipCard(overrides = {}) {
  const definition = loadComponent('packageSpy/components/flip-word-card/index.js');
  const events = [];
  const component = {
    data: {
      ...(definition.data || {}),
      cardState: 'back',
      showBackFace: true,
      animating: false,
      flipClass: '',
      ...(overrides.data || {})
    },
    properties: {},
    events,
    setData(patch) { Object.assign(this.data, patch); },
    triggerEvent(name, detail) { events.push({ name, detail }); },
    ...definition.methods
  };
  Object.assign(component.data, {
    skipBack: false,
    twoFaceOnly: false,
    enableHorizontalSwipe: false,
    landscapeGestures: false,
    assignedWordSrc: 'a.png',
    assignedWordFallbackSrc: '',
    word1Src: 'b.png',
    word1FallbackSrc: '',
    backSrc: 'back.png',
    ...(overrides.data || {})
  });
  return component;
}

test('身份卡使用上下翻 rotateX，不再使用左右翻 rotateY', () => {
  const styles = read('packageSpy/components/flip-word-card/index.wxss');
  const markup = read('packageSpy/components/flip-word-card/index.wxml');

  assert.match(styles, /rotateX\(-90deg\)/);
  assert.match(styles, /rotateX\(90deg\)/);
  assert.match(styles, /\.flip-out-up/);
  assert.match(styles, /\.flip-out-down/);
  assert.doesNotMatch(styles, /rotateY/);
  assert.match(markup, /catchtouchstart="onTouchStart"/);
  assert.match(markup, /catchtouchmove="onTouchMove"/);
  assert.match(markup, /catchtouchend="onTouchEnd"/);
  assert.match(markup, /catchtap="onTap"/);
});

test('切换卡面地址时保持当前翻面并刷新图片', () => {
  const definition = loadComponent('packageSpy/components/flip-word-card/index.js');
  const component = createFlipCard({
    data: {
      cardState: 'assignedWord',
      showBackFace: false,
      displaySrc: 'zh.png',
      assignedWordSrc: 'zh.png',
      word1Src: 'zh-logic.png'
    }
  });
  const observer = definition.observers[
    'assignedWordSrc, word1Src, backSrc, assignedWordFallbackSrc, word1FallbackSrc'
  ];
  component.data.assignedWordSrc = 'en.png';
  component.data.word1Src = 'en-logic.png';
  observer.call(component);
  assert.equal(component.data.cardState, 'assignedWord');
  assert.equal(component.data.displaySrc, 'en.png');
  assert.equal(component.data.imgError, false);
});

test('点击与上滑前进、下滑后退切换卡面', () => {
  const threeFace = createFlipCard({ data: { cardState: 'back' } });
  assert.equal(threeFace._nextState('back'), 'assignedWord');
  assert.equal(threeFace._nextState('assignedWord'), 'word1');
  assert.equal(threeFace._nextState('word1'), 'back');
  assert.equal(threeFace._prevState('assignedWord'), 'back');
  assert.equal(threeFace._prevState('word1'), 'assignedWord');
  assert.equal(threeFace._prevState('back'), 'word1');

  const twoFace = createFlipCard({ data: { cardState: 'back', twoFaceOnly: true } });
  assert.equal(twoFace._nextState('back'), 'assignedWord');
  assert.equal(twoFace._prevState('assignedWord'), 'back');

  const library = createFlipCard({ data: { skipBack: true, cardState: 'assignedWord' } });
  assert.equal(library._nextState('assignedWord'), 'word1');
  assert.equal(library._prevState('word1'), 'assignedWord');
  assert.equal(library._prevState('assignedWord'), 'word1');
});

test('发言页我的交互模板卡使用三面循环并接入背面图', () => {
  const markup = read('packageSpy/pages/speak/index.wxml');
  const styles = read('packageSpy/pages/speak/index.wxss');
  const source = read('packageSpy/pages/speak/index.js');
  assert.match(markup, /my-word-card-wrap[\s\S]*?我的交互模板卡[\s\S]*?my-word-card-frame/);
  assert.match(markup, /bindtap="onToggleMyCard"/);
  assert.match(markup, /bindtap="onToggleCardLocale"/);
  assert.match(markup, /切换为英文卡面/);
  assert.match(markup, /myCardCollapsed \? '展开' : '收起'/);
  assert.match(markup, /wx:if="\{\{!myCardCollapsed\}\}"/);
  assert.match(source, /onToggleMyCard\s*\(/);
  assert.match(source, /onToggleCardLocale\s*\(/);
  assert.match(source, /setSpyCardLocale\(/);
  assert.match(source, /readSpyCardLocale\(\)/);
  assert.match(source, /getWordCardAssets\(myWord,\s*\{\s*locale:\s*cardLocale\s*\}\)/);
  assert.doesNotMatch(markup, /title-row/);
  assert.doesNotMatch(markup, /我的词语卡/);
  assert.match(styles, /\.my-word-label[\s\S]*?text-align:\s*left/);
  assert.match(styles, /\.my-word-collapse-btn/);
  assert.match(styles, /\.my-word-card-frame[\s\S]*?width:\s*100%/);
  assert.match(styles, /\.my-word-card-frame[\s\S]*?aspect-ratio:\s*876\s*\/\s*609/);
  assert.match(styles, /\.my-word-card-frame[\s\S]*?background:\s*transparent/);
  const myCard = markup.match(/my-word-card-frame[\s\S]*?<\/view>\s*<\/view>\s*<\/view>/)[0];
  assert.match(myCard, /<flip-word-card/);
  assert.doesNotMatch(myCard, /imageMode="aspectFill"/);
  assert.match(myCard, /backSrc="\{\{cardBackSrc\}\}"/);
  assert.match(myCard, /assignedWordSrc="\{\{assignedWordSrc\}\}"/);
  assert.match(myCard, /word1Src="\{\{word1Src\}\}"/);
  assert.doesNotMatch(myCard, /twoFaceOnly/);
  assert.doesNotMatch(myCard, /skipBack/);
});

test('竖直滑动超过阈值才翻牌，水平滑动不触发', () => {
  const component = createFlipCard({
    data: {
      cardState: 'back',
      twoFaceOnly: true,
      assignedWordSrc: 'word.png'
    }
  });
  const flips = [];
  component._flipTo = (next, dir) => { flips.push({ next, dir }); };

  component.onTouchStart({
    changedTouches: [{ clientX: 100, clientY: 200 }]
  });
  component.onTouchEnd({
    changedTouches: [{ clientX: 180, clientY: 210 }]
  });
  assert.deepEqual(flips, []);

  component.onTouchStart({
    changedTouches: [{ clientX: 100, clientY: 200 }]
  });
  component.onTouchEnd({
    changedTouches: [{ clientX: 105, clientY: 140 }]
  });
  assert.deepEqual(flips, [{ next: 'assignedWord', dir: 'up' }]);

  flips.length = 0;
  component.data.cardState = 'assignedWord';
  component.onTouchStart({
    changedTouches: [{ clientX: 100, clientY: 120 }]
  });
  component.onTouchEnd({
    changedTouches: [{ clientX: 102, clientY: 180 }]
  });
  assert.deepEqual(flips, [{ next: 'back', dir: 'down' }]);
});

test('开启水平滑动后左右滑派发 horizontalswipe，不翻面', () => {
  const component = createFlipCard({
    data: {
      cardState: 'assignedWord',
      skipBack: true,
      enableHorizontalSwipe: true,
      word: '开关',
      assignedWordSrc: 'word.png'
    }
  });
  const flips = [];
  component._flipTo = (next, dir) => { flips.push({ next, dir }); };

  component.onTouchStart({
    changedTouches: [{ clientX: 200, clientY: 120 }]
  });
  component.onTouchEnd({
    changedTouches: [{ clientX: 120, clientY: 124 }]
  });
  assert.deepEqual(flips, []);
  assert.deepEqual(component.events, [{
    name: 'horizontalswipe',
    detail: { direction: 'left', word: '开关' }
  }]);

  component.events.length = 0;
  component.onTouchStart({
    changedTouches: [{ clientX: 100, clientY: 120 }]
  });
  component.onTouchEnd({
    changedTouches: [{ clientX: 180, clientY: 118 }]
  });
  assert.deepEqual(component.events, [{
    name: 'horizontalswipe',
    detail: { direction: 'right', word: '开关' }
  }]);
});

test('滑动翻牌后忽略紧随其后的 tap，避免连翻', () => {
  const component = createFlipCard({
    data: {
      cardState: 'back',
      twoFaceOnly: true,
      assignedWordSrc: 'word.png'
    }
  });
  const flips = [];
  component._flipTo = (next, dir) => { flips.push({ next, dir }); };

  component.onTouchStart({
    changedTouches: [{ clientX: 40, clientY: 80 }]
  });
  component.onTouchEnd({
    changedTouches: [{ clientX: 40, clientY: 20 }]
  });
  assert.equal(flips.length, 1);

  component.onTap();
  assert.equal(flips.length, 1, '滑动后的 tap 不应再次翻牌');
});

test('小位移点击在 touchend 即翻面，不依赖系统 tap', () => {
  const component = createFlipCard({
    data: {
      cardState: 'back',
      twoFaceOnly: true,
      assignedWordSrc: 'word.png'
    }
  });
  const flips = [];
  component._flipTo = (next, dir) => { flips.push({ next, dir }); };

  component.onTouchStart({
    changedTouches: [{ clientX: 120, clientY: 160 }]
  });
  component.onTouchEnd({
    changedTouches: [{ clientX: 124, clientY: 163 }]
  });
  assert.deepEqual(flips, [{ next: 'assignedWord', dir: 'up' }]);

  component.onTap();
  assert.equal(flips.length, 1, 'touchend 已翻面后的 tap 不应连翻');
});

test('发言页与牌库的放大入口使用可见图标并固定在右下角', () => {
  const speakWxml = read('packageSpy/pages/speak/index.wxml');
  const libraryWxml = read('packageSpy/pages/cardLibrary/index.wxml');
  const speakJson = read('packageSpy/pages/speak/index.json');
  const libraryJson = read('packageSpy/pages/cardLibrary/index.json');
  const speakWxss = read('packageSpy/pages/speak/index.wxss');
  const cardWxml = read('packageSpy/components/flip-word-card/index.wxml');
  const cardWxss = read('packageSpy/components/flip-word-card/index.wxss');

  assert.match(speakWxml, /点击或上下滑动翻页/);
  assert.match(libraryWxml, /点击或上下滑动翻页/);
  assert.match(speakWxml, /右下角图标横屏全屏/);
  assert.match(libraryWxml, /右下角图标横屏全屏/);
  assert.match(cardWxml, /flip-expand-btn/);
  assert.match(cardWxml, /<view class="flip-expand-icon">/);
  assert.doesNotMatch(cardWxml, /icon-expand-diag\.svg/);
  assert.match(speakWxml, /<view class="my-word-expand-icon">/);
  assert.doesNotMatch(speakWxml, /icon-expand-diag\.svg/);
  const speakButtonRule = speakWxss.match(/\.my-word-expand-btn\s*\{[\s\S]*?\}/)[0];
  assert.match(speakButtonRule, /right:\s*16rpx/);
  assert.doesNotMatch(speakButtonRule, /left:/);
  assert.match(speakWxss, /\.my-word-expand-icon::before/);
  assert.match(speakWxss, /\.my-word-expand-icon::after/);
  const buttonRule = cardWxss.match(/\.flip-expand-btn\s*\{[\s\S]*?\}/)[0];
  assert.match(buttonRule, /right:\s*16rpx/);
  assert.doesNotMatch(buttonRule, /left:/);
  assert.match(cardWxss, /\.flip-expand-icon::before/);
  assert.match(cardWxss, /\.flip-expand-icon::after/);
  assert.doesNotMatch(speakJson, /disableSwipeBack/);
  assert.doesNotMatch(libraryJson, /disableSwipeBack/);
});

test('开启全屏后单击立即翻页，放大图标打开全屏', () => {
  const component = createFlipCard({
    data: {
      fullscreenOnAssigned: true,
      cardState: 'assignedWord',
      word: '开关',
      assignedWordSrc: 'word.png',
      word1Src: 'word1.png'
    }
  });
  const flips = [];
  const events = [];
  component._flipTo = (next, dir) => { flips.push({ next, dir }); };
  component.triggerEvent = (name, detail) => { events.push({ name, detail }); };

  component._handleCardTap();
  assert.deepEqual(flips, [{ next: 'word1', dir: 'up' }]);
  assert.deepEqual(events, []);

  flips.length = 0;
  component.onExpandTouchStart({
    changedTouches: [{ clientX: 40, clientY: 40 }]
  });
  component.onExpandTouchEnd();
  assert.equal(events.length, 1);
  assert.equal(events[0].name, 'fullscreen');
  assert.deepEqual(flips, []);
});

test('谁是卧底牌库按四类分组且编号归属正确', () => {
  const {
    listLibraryCategories,
    getLibraryGroupCount
  } = require('../../packageSpy/utils/spyWordCardAssets');

  const categories = listLibraryCategories();
  assert.equal(getLibraryGroupCount(), 36);
  assert.deepEqual(
    categories.map((item) => ({ id: item.id, title: item.title, count: item.count })),
    [
      { id: 'click', title: '点击类', count: 9 },
      { id: 'motion', title: '位移类', count: 9 },
      { id: 'multi', title: '多维协同', count: 9 },
      { id: 'conflict', title: '冲突调和', count: 9 }
    ]
  );
  assert.deepEqual(
    categories.map((item) => item.cards.map((card) => card.displayName)),
    [
      ['开关', '单击', '按下', '持续触发', '长按', '双击', '多点开关', '多点有序点击', '多点同时点击'],
      ['拖拽', '甩动', '翻动', '滑动切换', '越界切换', '晃动/震动', '捏合缩放', '环绕旋转', '整体移动'],
      ['限位点击', '长按拖拽', '双按拖拽', '轻扫切换', '力速调幅', '域控式移动', '异位连触', '向量菜单', '动势点选'],
      ['快击', '点击缓冲', '缓冲连发', '边缘滑入', '滑入停留', '方向解耦', '轻拨', '点拖互斥', '捏合解耦']
    ]
  );
  assert.deepEqual(
    categories.map((item) => item.cards.map((card) => card.no)),
    [
      ['1-a', '1-b', '1-c', '1-d', '1-e', '1-f', '1-g', '1-h', '1-i'],
      ['2-a', '2-b', '2-c', '2-d', '2-e', '2-f', '2-g', '2-h', '2-i'],
      ['3-a', '3-b', '3-c', '3-d', '3-e', '3-f', '3-g', '3-h', '3-i'],
      ['4-a', '4-b', '4-c', '4-d', '4-e', '4-f', '4-g', '4-h', '4-i']
    ]
  );

  const libraryWxml = read('packageSpy/pages/cardLibrary/index.wxml');
  assert.match(libraryWxml, /谁是卧底牌库[\s\S]*?bindtap="onToggleCardLocale"/);
  assert.match(libraryWxml, /切换为英文卡面/);
  assert.match(libraryWxml, /wx:for="\{\{categories\}\}"/);
  assert.match(libraryWxml, /category-title/);
  assert.match(libraryWxml, /bindtap="onToggleCategory"/);
  assert.match(libraryWxml, /wx:if="\{\{!group\.collapsed\}\}"/);

  const speakWxml = read('packageSpy/pages/speak/index.wxml');
  assert.match(speakWxml, /bindtap="onToggleLibraryCategory"/);
  assert.match(speakWxml, /library-category-chevron/);
});
