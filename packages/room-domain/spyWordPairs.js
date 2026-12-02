/**
 * 谁是卧底词库：来自《交互机制的对比》易混淆词对
 * 每项含机制简述，供发言页「交互方式卡」展示
 */

const { SPY_WORD_SCOPE, SPY_WORD_SCOPES } = require('@cardboard/room-contracts');

const WORD_ENTRIES = [
  // ── 点击类：单点 ──
  { word: '开关', scope: SPY_WORD_SCOPE.CLICK_SINGLE, blurb: '控件 0/1 状态直接对应物件状态，状态不变则物件不变，不关心动作过程。' },
  { word: '单击', scope: SPY_WORD_SCOPE.CLICK_SINGLE, blurb: '需完成按下再抬起（0→1→0）才触发一次，不留存状态，抬起时生效。' },
  { word: '按下', scope: SPY_WORD_SCOPE.CLICK_SINGLE, blurb: '捕捉从 0→1 的瞬时变化即触发，不要求抬起，也不留存状态。' },
  { word: '双击', scope: SPY_WORD_SCOPE.CLICK_SINGLE, blurb: '在时间窗口内完成两次 0→1→0 变化才触发，靠节奏区分于单击，不留存状态。' },
  { word: '持续触发', scope: SPY_WORD_SCOPE.CLICK_SINGLE, blurb: '按住即开始，以固定间隔匀速连发，无延时门槛。' },
  { word: '长按', scope: SPY_WORD_SCOPE.CLICK_SINGLE, blurb: '按住超过时间阈值才触发一次，不连发，用延迟降低误触。' },
  // ── 点击类：多点 ──
  { word: '多点开关', scope: SPY_WORD_SCOPE.CLICK_MULTI, blurb: '多个二元控件须同时处于状态1，物件才对应目标状态，强调组合成立的绝对映射。' },
  { word: '多点有序点击', scope: SPY_WORD_SCOPE.CLICK_MULTI, blurb: '按预设先后顺序点击多个点位即可，不强调点位相对方位。' },
  { word: '多点同时点击', scope: SPY_WORD_SCOPE.CLICK_MULTI, blurb: '多个点位须在时间容差内同时完成变化，强调同步性，不强调点位顺序或方位。' },
  // ── 冲突调和：点击类 ──
  { word: '快击', scope: SPY_WORD_SCOPE.CONFLICT, blurb: '调和单击与长按：快速按下并抬起判单击，按住过久则判长按。' },
  { word: '点击缓冲', scope: SPY_WORD_SCOPE.CONFLICT, blurb: '调和单击与双击：首次点击后延迟等待，窗口内有第二击则双击，否则单击。' },
  { word: '缓冲连发', scope: SPY_WORD_SCOPE.CONFLICT, blurb: '按下先立即触发一次，缓冲等待后再进入连续连发。' },
  // ── 位移类：单点 ──
  { word: '拖拽', scope: SPY_WORD_SCOPE.MOTION_SINGLE, blurb: '仅由位置驱动，实时跟随、无惯性、无锚点归位，松手即停。' },
  { word: '甩动', scope: SPY_WORD_SCOPE.MOTION_SINGLE, blurb: '位置加释放速度驱动，释放后惯性滑行，终点不固定。' },
  { word: '翻动', scope: SPY_WORD_SCOPE.MOTION_SINGLE, blurb: '位移可跟随，释放后强制吸附到预设锚点，强调结果确定。' },
  { word: '滑动切换', scope: SPY_WORD_SCOPE.MOTION_SINGLE, blurb: '位移达到阈值立刻跳转状态，无需释放，对象不全程实时跟随。' },
  { word: '越界切换', scope: SPY_WORD_SCOPE.MOTION_SINGLE, blurb: '以穿过边界线为唯一判定，划过瞬间触发，不看总位移、不需要释放。' },
  { word: '晃动', scope: SPY_WORD_SCOPE.MOTION_SINGLE, blurb: '识别控件短时间内的高频往复位移（宏观摆动或微观敲击脉冲），以此触发指令。' },
  // ── 位移类：多点 ──
  { word: '捏合缩放', scope: SPY_WORD_SCOPE.MOTION_MULTI, blurb: '监测双指间距变化，直接映射到物件的缩放比例，以几何中心为原点实时响应。' },
  { word: '环绕旋转', scope: SPY_WORD_SCOPE.MOTION_MULTI, blurb: '监测双指连线的角度变化量，映射到物件旋转状态，追求直觉化的旋转操控。' },
  { word: '整体移动', scope: SPY_WORD_SCOPE.MOTION_MULTI, blurb: '多点保持相对位置不变，以平均位移驱动物件，用多指冗余区分"操作内容"与"移动视口"。' },
  // ── 多维协同（手册 3-a…3-i；轻扫切换=3-d，力速调幅≈3-e 速率式滑动，向量菜单=3-h）──
  { word: '限位点击', scope: SPY_WORD_SCOPE.SYNERGY, blurb: '为单击加空间约束：抬起前若位置移出目标范围则取消点击，提供反悔机会。' },
  { word: '长按拖拽', scope: SPY_WORD_SCOPE.SYNERGY, blurb: '以长按时间阈值作为进入拖拽的门槛，先"抓取确认"再"连续位移"，防止误触。' },
  { word: '双按拖拽', scope: SPY_WORD_SCOPE.SYNERGY, blurb: '连续两次快速按压后不抬起即进入拖拽，比长按拖拽更敏捷，常用于单手缩放场景。' },
  { word: '轻扫切换', scope: SPY_WORD_SCOPE.SYNERGY, blurb: '位移达标且松手释放后才切换，支持中途反向取消，强调确认与容错。' },
  { word: '力速调幅', scope: SPY_WORD_SCOPE.SYNERGY, blurb: '控件的瞬时力度或速度决定位移比率，用力/速越大物件变化越快，结构与域控式移动相同。' },
  { word: '域控式移动', scope: SPY_WORD_SCOPE.SYNERGY, blurb: '控件所在空间区域决定位移比率，不同区域对应不同精度，实现一次操作多级控制。' },
  { word: '异位连触', scope: SPY_WORD_SCOPE.SYNERGY, blurb: '以前一点为锚，后一点的相对方位/距离决定语义，顺序与空间共同约束。' },
  { word: '向量菜单', scope: SPY_WORD_SCOPE.SYNERGY, blurb: '唤起后沿目标方向滑动并释放即触发，将菜单唤起、定位、确认压缩为一次连续位移动作。' },
  { word: '动势点选', scope: SPY_WORD_SCOPE.SYNERGY, blurb: '捕捉控件运动的速度/加速度骤变（如瞬间减速停顿）来识别选择意图，无需物理点击。' },
  // ── 冲突调和：位移类 ──
  { word: '边缘滑入', scope: SPY_WORD_SCOPE.CONFLICT, blurb: '以滑动起始位置是否在边缘区为约束，将相同方向的多个拖拽功能映射到不同空间区域。' },
  { word: '滑入停留', scope: SPY_WORD_SCOPE.CONFLICT, blurb: '在同一边缘叠加时间维度：滑入后立即抬起触发基础功能，滑入后停留超时触发次级功能。' },
  { word: '方向解耦', scope: SPY_WORD_SCOPE.CONFLICT, blurb: '以拖拽角度为约束，将斜向位移强制归入单一方向功能，解决交叉拖拽的冲突。' },
  { word: '轻拨', scope: SPY_WORD_SCOPE.CONFLICT, blurb: '调和一次性与持续性滑动：时间内快速完成则判一次性轻扫，超时按住则转为持续滑动。' },
  { word: '点拖互斥', scope: SPY_WORD_SCOPE.CONFLICT, blurb: '为单击设空间容差：位移超出微小范围后立即切换为拖拽逻辑，消除点击与拖拽的歧义。' },
  { word: '捏合解耦', scope: SPY_WORD_SCOPE.CONFLICT, blurb: '分离双指手势中"距离"与"角度"两个维度，先超阈值的维度激活对应功能，防止误触另一维度。' },
];

/** 对比组内两两配对 */
const PAIR_GROUPS = [
  // 已有对比组
  ['开关', '单击', '按下'],
  // 滑动切换 / 轻扫切换 / 越界切换：手册中的经典易混淆组
  ['滑动切换', '轻扫切换', '越界切换'],
  ['快击', '点击缓冲'],
  ['拖拽', '甩动', '翻动'],
  ['持续触发', '长按', '缓冲连发'],
  ['多点有序点击', '异位连触'],
  // 新增对比组（来自文档《交互方式通用手册》词典2.0）
  ['域控式移动', '力速调幅'],
  ['单击', '双击', '长按'],
  ['多点开关', '多点同时点击', '多点有序点击'],
  ['捏合缩放', '环绕旋转', '整体移动'],
  ['限位点击', '点拖互斥'],
  ['长按拖拽', '双按拖拽'],
  ['边缘滑入', '滑入停留'],
  ['方向解耦', '捏合解耦'],
  ['向量菜单', '长按拖拽'],
  ['轻扫切换', '向量菜单'],
  ['动势点选', '限位点击'],
  ['甩动', '晃动'],
  ['轻拨', '轻扫切换'],
];

const ENTRY_MAP = WORD_ENTRIES.reduce((acc, item) => {
  acc[item.word] = item;
  return acc;
}, {});

function buildPairsFromGroups() {
  const pairs = [];
  let id = 1;
  PAIR_GROUPS.forEach((group) => {
    for (let i = 0; i < group.length; i += 1) {
      for (let j = i + 1; j < group.length; j += 1) {
        const a = ENTRY_MAP[group[i]];
        const b = ENTRY_MAP[group[j]];
        if (!a || !b) continue;
        pairs.push({
          id: `ixdl-${id}`,
          wordA: a.word,
          blurbA: a.blurb,
          wordB: b.word,
          blurbB: b.blurb
        });
        id += 1;
      }
    }
  });
  return pairs;
}

const SPY_WORD_PAIRS = buildPairsFromGroups();
const CONTRAST_PICK_RATE = 0.8;
/** 连续局数内，同一对词语不得再次一同出现 */
const RECENT_PAIR_COOLDOWN = 5;
const PICK_ATTEMPTS = 48;

function assignRoles(wordA, blurbA, wordB, blurbB, id, random) {
  const swap = random() < 0.5;
  return {
    id,
    civilianWord: swap ? wordB : wordA,
    civilianBlurb: swap ? blurbB : blurbA,
    spyWord: swap ? wordA : wordB,
    spyBlurb: swap ? blurbA : blurbB
  };
}

/** 忽略平民/卧底角色，只按两个词本身判重 */
function pairIdentityKey(wordsOrA, maybeB) {
  let a;
  let b;
  if (wordsOrA && typeof wordsOrA === 'object') {
    a = wordsOrA.civilianWord || wordsOrA.wordA || '';
    b = wordsOrA.spyWord || wordsOrA.wordB || '';
  } else {
    a = wordsOrA || '';
    b = maybeB || '';
  }
  const left = String(a || '').trim();
  const right = String(b || '').trim();
  if (!left || !right) return '';
  return [left, right].sort().join('|');
}

function normalizeSelectedScopes(scopes) {
  if (!Array.isArray(scopes) || !scopes.length) return SPY_WORD_SCOPES.slice();
  const selected = new Set(scopes.filter((scope) => SPY_WORD_SCOPES.includes(scope)));
  return SPY_WORD_SCOPES.filter((scope) => selected.has(scope));
}

function entriesInScopes(selectedScopes) {
  const allowed = new Set(normalizeSelectedScopes(selectedScopes));
  return WORD_ENTRIES.filter((entry) => allowed.has(entry.scope));
}

function pickContrastPair(random, excludeKeys, selectedScopes) {
  const blocked = excludeKeys instanceof Set ? excludeKeys : new Set(excludeKeys || []);
  const allowedWords = new Set(entriesInScopes(selectedScopes).map((entry) => entry.word));
  const pool = SPY_WORD_PAIRS.filter((pair) => allowedWords.has(pair.wordA)
    && allowedWords.has(pair.wordB)
    && !blocked.has(pairIdentityKey(pair.wordA, pair.wordB)));
  if (!pool.length) return null;
  const pair = pool[Math.floor(random() * pool.length)];
  return assignRoles(pair.wordA, pair.blurbA, pair.wordB, pair.blurbB, pair.id, random);
}

function pickFreePair(random, excludeKeys, selectedScopes) {
  const entries = entriesInScopes(selectedScopes);
  if (entries.length < 2) return null;
  const blocked = excludeKeys instanceof Set ? excludeKeys : new Set(excludeKeys || []);
  for (let attempt = 0; attempt < PICK_ATTEMPTS; attempt += 1) {
    const i = Math.floor(random() * entries.length);
    let j = Math.floor(random() * (entries.length - 1));
    if (j >= i) j += 1;
    const a = entries[i];
    const b = entries[j];
    const key = pairIdentityKey(a.word, b.word);
    if (blocked.has(key)) continue;
    return assignRoles(a.word, a.blurb, b.word, b.blurb, `random-${a.word}-${b.word}`, random);
  }
  return null;
}

function pickRandomWordPair(random = Math.random, options) {
  const excludeKeys = new Set((options && options.excludeKeys) || []);
  const selectedScopes = normalizeSelectedScopes(options && options.selectedScopes);
  const preferContrast = () => pickContrastPair(random, excludeKeys, selectedScopes)
    || pickFreePair(random, excludeKeys, selectedScopes);
  const preferFree = () => pickFreePair(random, excludeKeys, selectedScopes)
    || pickContrastPair(random, excludeKeys, selectedScopes);
  let words = random() < CONTRAST_PICK_RATE ? preferContrast() : preferFree();
  if (words) return words;
  // 近几局把可选对耗尽时，降级为不排除，保证仍能开局
  if (excludeKeys.size) {
    return pickRandomWordPair(random, { excludeKeys: [], selectedScopes });
  }
  return null;
}

module.exports = {
  SPY_WORD_PAIRS,
  CONTRAST_PICK_RATE,
  RECENT_PAIR_COOLDOWN,
  pickRandomWordPair,
  pairIdentityKey,
  normalizeSelectedScopes,
  WORD_ENTRIES
};
