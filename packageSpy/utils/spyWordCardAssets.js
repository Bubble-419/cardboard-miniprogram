/**
 * 词语 → 交互卡 WebP（文件名与词语对应）。
 * 游戏分词与牌库浏览共用本模块。卡片文件在仓库中，打包时忽略，运行时走 CDN。
 *
 * 约定（webp/ 目录，云上 key 为文件名）：
 * - {词语}3x.webp   → 词语（交互方式卡）
 * - {词语}13x.webp  → 词语1（IxDL 逻辑卡）
 * - 背面3x.webp     → 统一背面
 *
 * 英文版与牌库顺序一一对应，云上 key 保持原文件名：
 * 第 1 类为 1-A…1-I，第 2–4 类为 2-a…4-i。
 * 同一词有两张：无后缀与 `-1`。哪一张是模板卡由画面决定，不能按后缀一刀切。
 */

const { WORD_ENTRIES, SPY_WORD_PAIRS } = require('./spyWordPairs');
const { staticCdnUrl } = require('../../utils/staticCdn');

const ASSET_ROOT = 'packageSpy/assets/interactionCards';
const RAW_DIR = `${ASSET_ROOT}/raw`;
const WEBP_DIR = `${ASSET_ROOT}/webp`;
// 云上 key 仍是文件名。同名覆盖后微信会沿用旧图，换图时改这个参数。
const CARD_ASSET_VERSION = '20261113';

function cardAssetUrl(rel) {
  const url = staticCdnUrl(rel);
  return url ? `${url}?v=${CARD_ASSET_VERSION}` : '';
}

const CARD_BACK_WEBP = cardAssetUrl(`${WEBP_DIR}/背面3x.webp`);
const FILE_WORD_ALIAS = { 晃动: '震动' };
/** 这些编号的模板卡是无后缀文件；其余第 1、2 类模板卡是 `-1` 文件。第 3、4 类全部用无后缀文件做模板卡。 */
const ENGLISH_TEMPLATE_USES_BASE_NAME = {
  '1-B': true,
  '2-f': true,
  '2-g': true,
  '2-h': true,
  '2-i': true
};

/** 旧 PNG 编号映射，仅作 WebP 缺失时的回退（游戏词） */
const WORD_RAW_FALLBACK = {
  开关: { method: 'card-034.png', ixdl: 'card-036.png' },
  单击: { method: 'card-009.png', ixdl: 'card-010.png' },
  按下: { method: 'card-001.png', ixdl: 'card-002.png' },
  滑动切换: { method: 'card-027.png', ixdl: 'card-028.png' },
  轻扫切换: { method: 'card-059.png', ixdl: 'card-046.png' },
  越界切换: { method: 'card-066.png', ixdl: 'card-065.png' },
  快击: { method: 'card-037.png', ixdl: 'card-038.png' },
  点击缓冲: { method: 'card-011.png', ixdl: 'card-012.png' },
  拖拽: { method: 'card-056.png', ixdl: 'card-055.png' },
  甩动: { method: 'card-052.png', ixdl: 'card-047.png' },
  翻动: { method: 'card-022.png', ixdl: 'card-023.png' },
  持续触发: { method: 'card-007.png', ixdl: 'card-008.png' },
  长按: { method: 'card-069.png', ixdl: 'card-067.png' },
  缓冲连发: { method: 'card-032.png', ixdl: 'card-035.png' },
  多点有序点击: { method: 'card-019.png', ixdl: 'card-020.png' },
  异位连触: { method: 'card-061.png', ixdl: 'card-024.png' }
};

/**
 * 牌库四类分组。编号与《交互方式通用手册》第二篇一致（如 1-a、2-d、3-h）。
 * word：资源文件名用词；displayName / blurbWord 可选，用于展示别名与简介来源。
 * 力速调幅对应手册 3-e「速率式滑动」。
 */
const LIBRARY_CATEGORIES = [
  {
    id: 'click',
    title: '点击类',
    cards: [
      { no: '1-a', word: '开关' },
      { no: '1-b', word: '单击' },
      { no: '1-c', word: '按下' },
      { no: '1-d', word: '持续触发' },
      { no: '1-e', word: '长按' },
      { no: '1-f', word: '双击' },
      { no: '1-g', word: '多点开关' },
      { no: '1-h', word: '多点有序点击' },
      { no: '1-i', word: '多点同时点击' }
    ]
  },
  {
    id: 'motion',
    title: '位移类',
    cards: [
      { no: '2-a', word: '拖拽' },
      { no: '2-b', word: '甩动' },
      { no: '2-c', word: '翻动' },
      { no: '2-d', word: '滑动切换' },
      { no: '2-e', word: '越界切换' },
      // 资源文件名为「震动」；对局词库条目为「晃动」
      { no: '2-f', word: '震动', displayName: '晃动/震动', blurbWord: '晃动' },
      { no: '2-g', word: '捏合缩放' },
      { no: '2-h', word: '环绕旋转' },
      { no: '2-i', word: '整体移动' }
    ]
  },
  {
    id: 'multi',
    title: '多维协同',
    cards: [
      { no: '3-a', word: '限位点击' },
      { no: '3-b', word: '长按拖拽' },
      { no: '3-c', word: '双按拖拽' },
      { no: '3-d', word: '轻扫切换' },
      { no: '3-e', word: '力速调幅' },
      { no: '3-f', word: '域控式移动' },
      { no: '3-g', word: '异位连触' },
      { no: '3-h', word: '向量菜单' },
      { no: '3-i', word: '动势点选' }
    ]
  },
  {
    id: 'conflict',
    title: '冲突调和',
    cards: [
      { no: '4-a', word: '快击' },
      { no: '4-b', word: '点击缓冲' },
      { no: '4-c', word: '缓冲连发' },
      { no: '4-d', word: '边缘滑入' },
      { no: '4-e', word: '滑入停留' },
      { no: '4-f', word: '方向解耦' },
      { no: '4-g', word: '轻拨' },
      { no: '4-h', word: '点拖互斥' },
      { no: '4-i', word: '捏合解耦' }
    ]
  }
];

const LIBRARY_WORDS = LIBRARY_CATEGORIES.reduce(
  (all, category) => all.concat(category.cards.map((item) => item.word)),
  []
);

const ENTRY_BLURB = WORD_ENTRIES.reduce((acc, item) => {
  acc[item.word] = item.blurb || '';
  return acc;
}, {});

const GAME_WORD_SET = WORD_ENTRIES.reduce((acc, item) => {
  acc[item.word] = true;
  return acc;
}, {});

function assetWord(word) {
  return FILE_WORD_ALIAS[word] || word;
}

function englishStem(fileWord) {
  for (let groupIndex = 0; groupIndex < LIBRARY_CATEGORIES.length; groupIndex += 1) {
    const card = LIBRARY_CATEGORIES[groupIndex].cards.find((item) => item.word === fileWord);
    if (!card || !card.no) continue;
    // 英文资源文件名：第 1 类大写字母（1-A），其余小写（2-a）
    if (groupIndex === 0) {
      const [group, letter] = card.no.split('-');
      return `${group}-${String(letter || '').toUpperCase()}`;
    }
    return card.no;
  }
  return '';
}

function englishFilePair(fileWord) {
  const stem = englishStem(fileWord);
  if (!stem) return null;
  const groupNo = stem.charAt(0);
  const templateUsesBase = groupNo === '3'
    || groupNo === '4'
    || ENGLISH_TEMPLATE_USES_BASE_NAME[stem] === true;
  const baseName = `${stem}.webp`;
  const altName = `${stem}-1.webp`;
  return templateUsesBase
    ? { template: baseName, logic: altName }
    : { template: altName, logic: baseName };
}

function getWordCardAssets(word, options) {
  const locale = options && options.locale === 'en' ? 'en' : 'zh';
  if (!word) {
    return {
      assignedWordSrc: '',
      assignedWordFallbackSrc: '',
      word1Src: '',
      word1FallbackSrc: '',
      backSrc: CARD_BACK_WEBP
    };
  }

  const fileWord = assetWord(word);
  const raw = WORD_RAW_FALLBACK[word] || WORD_RAW_FALLBACK[fileWord];
  const zh = {
    assignedWordSrc: cardAssetUrl(`${WEBP_DIR}/${fileWord}3x.webp`),
    assignedWordFallbackSrc: raw ? staticCdnUrl(`${RAW_DIR}/${raw.method}`) : '',
    word1Src: cardAssetUrl(`${WEBP_DIR}/${fileWord}13x.webp`),
    word1FallbackSrc: raw ? staticCdnUrl(`${RAW_DIR}/${raw.ixdl}`) : '',
    backSrc: CARD_BACK_WEBP
  };
  if (locale !== 'en') return zh;

  const english = englishFilePair(fileWord);
  if (!english) return zh;
  return {
    assignedWordSrc: cardAssetUrl(`${WEBP_DIR}/${english.template}`),
    assignedWordFallbackSrc: zh.assignedWordSrc,
    word1Src: cardAssetUrl(`${WEBP_DIR}/${english.logic}`),
    word1FallbackSrc: zh.word1Src,
    backSrc: CARD_BACK_WEBP
  };
}

function buildLibraryCard(item, locale) {
  const word = item.word;
  const assets = getWordCardAssets(word, { locale });
  const blurbKey = item.blurbWord || word;
  return {
    no: item.no,
    word,
    displayName: item.displayName || word,
    blurb: ENTRY_BLURB[blurbKey] || ENTRY_BLURB[word] || '',
    coverSrc: assets.assignedWordSrc,
    backSrc: assets.backSrc,
    assignedWordSrc: assets.assignedWordSrc,
    assignedWordFallbackSrc: assets.assignedWordFallbackSrc,
    word1Src: assets.word1Src,
    word1FallbackSrc: assets.word1FallbackSrc,
    inGame: !!(GAME_WORD_SET[blurbKey] || GAME_WORD_SET[word])
  };
}

/** 牌库组数：每词含「词语 + 词语1」视为 1 组 */
function getLibraryGroupCount() {
  return LIBRARY_WORDS.length;
}

/** 对局可用词对数量 */
function getGamePairCount() {
  return (SPY_WORD_PAIRS && SPY_WORD_PAIRS.length) || 0;
}

/**
 * 牌库分类列表（浏览用，不参与抽卡）
 * @returns {Array<{id:string,title:string,count:number,cards:Array}>}
 */
function listLibraryCategories(options) {
  const locale = options && options.locale === 'en' ? 'en' : 'zh';
  return LIBRARY_CATEGORIES.map((category) => ({
    id: category.id,
    title: category.title,
    count: category.cards.length,
    cards: category.cards.map((item) => buildLibraryCard(item, locale))
  }));
}

/**
 * 牌库扁平列表（兼容发言页等查找）
 * @returns {Array}
 */
function listLibraryCards(options) {
  return listLibraryCategories(options).reduce((all, category) => all.concat(category.cards), []);
}

module.exports = {
  WORD_RAW_FALLBACK,
  LIBRARY_CATEGORIES,
  LIBRARY_WORDS,
  getWordCardAssets,
  getLibraryGroupCount,
  getGamePairCount,
  listLibraryCategories,
  listLibraryCards,
  ASSET_ROOT,
  RAW_DIR,
  WEBP_DIR,
  CARD_BACK_WEBP,
  CARD_ASSET_VERSION,
  englishFilePair
};
