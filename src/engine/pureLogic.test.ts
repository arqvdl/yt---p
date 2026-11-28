import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeLiveCounter,
  computeStageLayout,
  createHistory,
  deserializeProject,
  evaluateEndConditions,
  generatePublishingBundle,
  getMusicSyncNote,
  getStageDimensions,
  pushHistory,
  redoHistory,
  serializeProject,
  undoHistory,
} from './pureLogic';

test('T1: Format dimensions & layout engine adapt cleanly between 16:9 and 9:16', () => {
  const d16 = getStageDimensions('16:9');
  assert.deepEqual(d16, { width: 1920, height: 1080 });
  const d9 = getStageDimensions('9:16');
  assert.deepEqual(d9, { width: 1080, height: 1920 });

  const l16 = computeStageLayout('16:9', 1920, 1080);
  assert.equal(l16.u, 1);
  assert.equal(l16.titleAlign, 'left');
  assert.ok(l16.arenaCenterX > l16.width * 0.5, '16:9 arena sits in right 62%');

  const l9 = computeStageLayout('9:16', 1080, 1920);
  assert.equal(l9.titleAlign, 'center');
  assert.ok(l9.titleY < l9.arenaCenterY, '9:16 title sits above arena');
  assert.ok(l9.safeZones.rightColumn.w > 0 && l9.safeZones.bottomCaption.h > 0);
});

test('T6: Music Sync scale sequencer yields deterministic consecutive notes (no random pitches)', () => {
  const notes = [0, 1, 2, 3, 4].map((step) =>
    getMusicSyncNote('C4', 'pentatonic', step, 'ascending', '')
  );
  assert.deepEqual(
    notes.map((n) => n.note),
    ['C4', 'D4', 'E4', 'G4', 'A4']
  );
  for (let i = 1; i < notes.length; i++) {
    assert.ok(notes[i].freq > notes[i - 1].freq, 'Ascending pentatonic frequencies strictly rise');
  }

  const seqNotes = [0, 1, 2, 3].map((step) =>
    getMusicSyncNote('C4', 'major', step, 'sequence', 'E4 G4 B4 D5')
  );
  assert.deepEqual(
    seqNotes.map((n) => n.note),
    ['E4', 'G4', 'B4', 'D5']
  );
});

test('Live counter & end conditions compute strictly from live simulation state', () => {
  const stats = {
    totalObjects: 512,
    byType: { ball: 512 },
    byColor: {},
    byName: {},
    inZone: {},
    totalArea: 10000,
    avgSize: 12,
    maxSize: 24,
    chainLength: 10,
    arenaFilledPct: 86,
    paintClearedPct: 42.5,
    variables: { score: 77 },
    eventCounts: { cut: 25 },
    elapsed: 28,
  };

  const countAll = computeLiveCounter(
    { type: 'count_all', label: 'BALLS', filterValue: '', varName: '', countdownFrom: 0, decimals: 0, suffix: '' },
    stats
  );
  assert.equal(countAll.raw, 512);
  assert.equal(countAll.formatted, '512');

  const cleared = computeLiveCounter(
    { type: 'paint_cleared_pct', label: 'CLEARED', filterValue: '', varName: '', countdownFrom: 0, decimals: 1, suffix: '%' },
    stats
  );
  assert.equal(cleared.formatted, '42.5%');

  const endCheck = evaluateEndConditions(
    [{ id: 'e1', enabled: true, type: 'arena_filled', value: 85 }],
    512,
    stats
  );
  assert.equal(endCheck.finished, true);
});

test('T11: Undo/Redo history stack returns to exact prior state', () => {
  let h = createHistory({ objects: ['a'] });
  h = pushHistory(h, { objects: ['a', 'b'] });
  h = pushHistory(h, { objects: ['a', 'b', 'c'] });
  assert.deepEqual(h.present.objects, ['a', 'b', 'c']);

  h = undoHistory(h);
  assert.deepEqual(h.present.objects, ['a', 'b']);
  h = undoHistory(h);
  assert.deepEqual(h.present.objects, ['a']);
  h = redoHistory(h);
  assert.deepEqual(h.present.objects, ['a', 'b']);
});

test('T9: Project serialization roundtrip preserves rules, layouts, and palettes', () => {
  const sample = {
    version: 1,
    name: 'Test Project',
    activeFormat: '16:9',
    customWidth: 1920,
    customHeight: 1080,
    template: { backgroundColor: '#000000' },
    layouts: { custom1: { id: 'custom1', name: 'My Layout', format: '16:9', titlePos: { x: 0.1, y: 0.2 }, counterPos: { x: 0.1, y: 0.8 }, arenaPos: { x: 0.7, y: 0.5 }, arenaScale: 0.4, titleAlign: 'left' } },
    activeLayoutId: 'custom1',
    segments: [{ id: 's1', number: '01', ruleText: 'Every bounce splits', estimatedDuration: 30 }],
    activeSegmentIndex: 0,
    audio: { enabled: true },
    publishing: { titleTemplate: 'These Satisfying Simulations Will [benefit]' },
    userPresets: [],
  } as unknown as Parameters<typeof serializeProject>[0];

  const json = serializeProject(sample);
  const res = deserializeProject(json);
  assert.equal(res.ok, true);
  if (res.ok) {
    assert.equal(res.project.name, 'Test Project');
    assert.equal(res.project.layouts.custom1.name, 'My Layout');
    assert.equal(res.project.segments[0].ruleText, 'Every bounce splits');
  }
});

test('Publishing bundle generates titles, numbered description, and cumulative timestamps', () => {
  const segs = [
    { number: '01', ruleText: 'Every cut makes 2', estimatedDuration: 30 },
    { number: '02', ruleText: 'Every bounce grows', estimatedDuration: 35 },
  ] as unknown as Parameters<typeof generatePublishingBundle>[0];

  const bundle = generatePublishingBundle(
    segs,
    'These Satisfying Simulations Will [benefit]',
    'Make Your Brain Happy',
    '#satisfying #physics'
  );
  assert.equal(bundle.title, 'These Satisfying Simulations Will Make Your Brain Happy');
  assert.ok(bundle.chapters.includes('00:00 01 — Every cut makes 2'));
  assert.ok(bundle.chapters.includes('00:30 02 — Every bounce grows'));
  assert.equal(bundle.totalDurationSec, 65);
});
