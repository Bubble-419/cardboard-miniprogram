'use strict';

const SCOPE_GROUPS = [
  {
    id: 'click',
    title: '点击类',
    hasSubcategories: true,
    scopes: [
      { id: 'CLICK_SINGLE', label: '单点', count: 6 },
      { id: 'CLICK_MULTI', label: '多点', count: 3 }
    ]
  },
  {
    id: 'motion',
    title: '位移类',
    hasSubcategories: true,
    scopes: [
      { id: 'MOTION_SINGLE', label: '单点', count: 6 },
      { id: 'MOTION_MULTI', label: '多点', count: 3 }
    ]
  },
  {
    id: 'synergy',
    title: '多维协同',
    hasSubcategories: false,
    scopes: [{ id: 'SYNERGY', label: '全部', count: 9 }]
  },
  {
    id: 'conflict',
    title: '冲突调和',
    hasSubcategories: false,
    scopes: [{ id: 'CONFLICT', label: '全部', count: 9 }]
  }
];

function decorateGroups(groups) {
  return (groups || []).map((group) => {
    const scopes = (group.scopes || []).map((scope) => ({ ...scope, selected: scope.selected === true }));
    return {
      ...group,
      scopes,
      selected: scopes.some((scope) => scope.selected),
      fullySelected: scopes.length > 0 && scopes.every((scope) => scope.selected)
    };
  });
}

function createSpyWordScopeGroups() {
  return decorateGroups(SCOPE_GROUPS.map((group) => ({
    ...group,
    scopes: group.scopes.map((scope) => ({ ...scope, selected: true }))
  })));
}

function selectedSpyWordScopes(groups) {
  return (groups || []).reduce((selected, group) => selected.concat(
    (group.scopes || []).filter((scope) => scope.selected).map((scope) => scope.id)
  ), []);
}

function selectedSpyWordCount(groups) {
  return (groups || []).reduce((count, group) => count + (group.scopes || []).reduce(
    (subtotal, scope) => subtotal + (scope.selected ? Number(scope.count) || 0 : 0), 0
  ), 0);
}

function withNonEmptySelection(currentGroups, nextGroups) {
  const decorated = decorateGroups(nextGroups);
  if (!selectedSpyWordScopes(decorated).length) {
    return { ok: false, groups: decorateGroups(currentGroups) };
  }
  return { ok: true, groups: decorated };
}

function toggleSpyWordCategory(groups, categoryId) {
  const current = decorateGroups(groups);
  const next = current.map((group) => {
    if (group.id !== categoryId) return group;
    const selected = !group.fullySelected;
    return {
      ...group,
      scopes: group.scopes.map((scope) => ({ ...scope, selected }))
    };
  });
  return withNonEmptySelection(current, next);
}

function toggleSpyWordScope(groups, scopeId) {
  const current = decorateGroups(groups);
  const next = current.map((group) => ({
    ...group,
    scopes: group.scopes.map((scope) => scope.id === scopeId
      ? { ...scope, selected: !scope.selected }
      : scope)
  }));
  return withNonEmptySelection(current, next);
}

module.exports = {
  SCOPE_GROUPS,
  createSpyWordScopeGroups,
  selectedSpyWordScopes,
  selectedSpyWordCount,
  toggleSpyWordCategory,
  toggleSpyWordScope
};
