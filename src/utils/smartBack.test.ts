import test from 'node:test';
import assert from 'node:assert/strict';
import {
  resolveSmartBackAction,
  shouldKeepBackSentinel,
  type SmartBackState,
} from './smartBack';

const BASE_ROOT: SmartBackState = {
  isInstallModalOpen: false,
  isCropModalOpen: false,
  isTextModalOpen: false,
  isFiltersOpen: false,
  selectedCount: 0,
  hasViewHistory: false,
  isAtRootView: true,
  pageCount: 0,
  exitArmed: false,
};

test('resolveSmartBackAction prioritizes modals, filters, selection, view history, and root', () => {
  assert.equal(
    resolveSmartBackAction({
      ...BASE_ROOT,
      isInstallModalOpen: true,
      isCropModalOpen: true,
      isTextModalOpen: true,
    }),
    'close-install'
  );

  assert.equal(
    resolveSmartBackAction({
      ...BASE_ROOT,
      isCropModalOpen: true,
      isTextModalOpen: true,
      isFiltersOpen: true,
      selectedCount: 2,
      hasViewHistory: true,
      isAtRootView: false,
      pageCount: 3,
    }),
    'close-crop'
  );

  assert.equal(
    resolveSmartBackAction({
      ...BASE_ROOT,
      isTextModalOpen: true,
      isFiltersOpen: true,
      selectedCount: 2,
    }),
    'close-text'
  );

  assert.equal(
    resolveSmartBackAction({
      ...BASE_ROOT,
      isFiltersOpen: true,
      selectedCount: 2,
    }),
    'close-filters'
  );

  assert.equal(
    resolveSmartBackAction({
      ...BASE_ROOT,
      selectedCount: 3,
      hasViewHistory: true,
    }),
    'clear-selection'
  );

  assert.equal(
    resolveSmartBackAction({
      ...BASE_ROOT,
      hasViewHistory: true,
      isAtRootView: false,
    }),
    'pop-view'
  );

  assert.equal(
    resolveSmartBackAction({
      ...BASE_ROOT,
      isAtRootView: false,
    }),
    'go-root'
  );
});

test('double-back exit arms on first back with pages and allows exit on second back', () => {
  const firstBack = resolveSmartBackAction({
    ...BASE_ROOT,
    pageCount: 4,
    exitArmed: false,
  });
  assert.equal(firstBack, 'arm-exit');
  assert.equal(shouldKeepBackSentinel({ ...BASE_ROOT, pageCount: 4, exitArmed: false }), true);

  const secondBack = resolveSmartBackAction({
    ...BASE_ROOT,
    pageCount: 4,
    exitArmed: true,
  });
  assert.equal(secondBack, 'allow-exit');
  assert.equal(shouldKeepBackSentinel({ ...BASE_ROOT, pageCount: 4, exitArmed: true }), false);
});

test('empty root state allows immediate exit without sentinel', () => {
  assert.equal(resolveSmartBackAction(BASE_ROOT), 'allow-exit');
  assert.equal(shouldKeepBackSentinel(BASE_ROOT), false);
});
