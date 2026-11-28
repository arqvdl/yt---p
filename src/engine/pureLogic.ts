/**
 * SIM STUDIO UNLIMITED — Pure Logic Module
 * Decoupled, deterministic math for layout, scales, palettes, counters,
 * end conditions, undo/redo history, publishing copy, and project serialization.
 */

import type {
  CounterConfig,
  EndCondition,
  LayoutPreset,
  PaletteId,
  ProjectState,
  Segment,
  StageDimensions,
  StageFormat,
} from '../types/studio';

export const PALETTES: Record<Exclude<PaletteId, 'custom'>, string[]> = {
  gold: ['#FFD166', '#FFB703', '#FB8500', '#FFE699', '#F4A261', '#E9C46A'],
  rainbow: ['#FF2D55', '#FF9500', '#FFCC00', '#34C759', '#00C7BE', '#007AFF', '#AF52DE'],
  pastel: ['#FFADAD', '#FFD6A5', '#FDFFB6', '#CAFFBF', '#9BF6FF', '#BDB2FF'],
  neon: ['#FF1E56', '#00F5D4', '#FEE440', '#9B5DE5', '#00BBF9', '#F15BB5'],
  fire: ['#FF0A0A', '#FF4D00', '#FF8800', '#FFB700', '#FFE600', '#FF2D2D'],
  ocean: ['#00B4D8', '#0096C7', '#48CAE4', '#90E0EF', '#023E8A', '#00F5D4'],
  mono: ['#FFFFFF', '#E2E8F0', '#CBD5E1', '#94A3B8', '#F8FAFC', '#64748B'],
};

export function getStageDimensions(
  format: StageFormat,
  customW = 1920,
  customH = 1080
): StageDimensions {
  switch (format) {
    case '16:9':
      return { width: 1920, height: 1080 };
    case '9:16':
      return { width: 1080, height: 1920 };
    case '1:1':
      return { width: 1080, height: 1080 };
    case '4:5':
      return { width: 1080, height: 1350 };
    case 'custom':
      return {
        width: Math.max(320, Math.min(3840, Math.round(customW || 1920))),
        height: Math.max(320, Math.min(3840, Math.round(customH || 1080))),
      };
  }
}

export function getDefaultLayoutForFormat(format: StageFormat): LayoutPreset {
  if (format === '9:16') {
    return {
      id: 'default-9x16',
      name: 'Shorts 9:16 Default',
      format: '9:16',
      titlePos: { x: 0.5, y: 0.1 },
      counterPos: { x: 0.5, y: 0.77 },
      arenaPos: { x: 0.5, y: 0.49 },
      arenaScale: 0.4,
      titleAlign: 'center',
    };
  }
  if (format === '4:5') {
    return {
      id: 'default-4x5',
      name: 'Portrait 4:5 Default',
      format: '4:5',
      titlePos: { x: 0.5, y: 0.09 },
      counterPos: { x: 0.5, y: 0.87 },
      arenaPos: { x: 0.5, y: 0.52 },
      arenaScale: 0.36,
      titleAlign: 'center',
    };
  }
  if (format === '1:1') {
    return {
      id: 'default-1x1',
      name: 'Square 1:1 Default',
      format: '1:1',
      titlePos: { x: 0.5, y: 0.08 },
      counterPos: { x: 0.5, y: 0.89 },
      arenaPos: { x: 0.5, y: 0.54 },
      arenaScale: 0.33,
      titleAlign: 'center',
    };
  }
  // 16:9 and custom landscape default: title block left, arena centered in right 62%
  return {
    id: 'default-16x9',
    name: 'YouTube 16:9 Default',
    format: '16:9',
    titlePos: { x: 0.06, y: 0.24 },
    counterPos: { x: 0.06, y: 0.76 },
    arenaPos: { x: 0.69, y: 0.5 },
    arenaScale: 0.41,
    titleAlign: 'left',
  };
}

export interface ComputedStageLayout {
  width: number;
  height: number;
  /** Base unit u = stageWidth / 1920 */
  u: number;
  titleX: number;
  titleY: number;
  titleMaxWidth: number;
  titleAlign: 'left' | 'center';
  counterX: number;
  counterY: number;
  arenaCenterX: number;
  arenaCenterY: number;
  arenaRadius: number;
  /** 9:16 Shorts UI danger areas */
  safeZones: {
    rightColumn: { x: number; y: number; w: number; h: number };
    bottomCaption: { x: number; y: number; w: number; h: number };
    topBar: { x: number; y: number; w: number; h: number };
  };
}

export function computeStageLayout(
  format: StageFormat,
  customW: number,
  customH: number,
  override?: Partial<LayoutPreset>
): ComputedStageLayout {
  const { width, height } = getStageDimensions(format, customW, customH);
  const base = getDefaultLayoutForFormat(format);
  const layout: LayoutPreset = {
    ...base,
    ...override,
    titlePos: override?.titlePos ?? base.titlePos,
    counterPos: override?.counterPos ?? base.counterPos,
    arenaPos: override?.arenaPos ?? base.arenaPos,
  };
  const u = width / 1920;
  const minDim = Math.min(width, height);
  const arenaRadius = Math.max(60, minDim * layout.arenaScale);
  const isPortrait = height > width;
  const titleMaxWidth = isPortrait ? width * 0.84 : width * 0.34;

  return {
    width,
    height,
    u,
    titleX: layout.titlePos.x * width,
    titleY: layout.titlePos.y * height,
    titleMaxWidth,
    titleAlign: layout.titleAlign,
    counterX: layout.counterPos.x * width,
    counterY: layout.counterPos.y * height,
    arenaCenterX: layout.arenaPos.x * width,
    arenaCenterY: layout.arenaPos.y * height,
    arenaRadius,
    safeZones: {
      rightColumn: {
        x: width * 0.84,
        y: height * 0.44,
        w: width * 0.16,
        h: height * 0.42,
      },
      bottomCaption: {
        x: 0,
        y: height * 0.82,
        w: width,
        h: height * 0.18,
      },
      topBar: {
        x: 0,
        y: 0,
        w: width,
        h: height * 0.06,
      },
    },
  };
}

export function resolvePaletteColor(
  paletteId: PaletteId,
  customColors: string[],
  mode: 'fixed' | 'random' | 'tier' | 'cycle',
  fixedColor: string,
  index: number,
  tier = 0,
  elapsed = 0
): string {
  if (mode === 'fixed') return fixedColor;
  const colors =
    paletteId === 'custom'
      ? customColors.filter(Boolean).length > 0
        ? customColors.filter(Boolean)
        : ['#FF2D2D', '#FFD166', '#00C7BE']
      : PALETTES[paletteId];
  if (mode === 'tier') {
    if (tier >= colors.length - 1) return '#FFD700'; // top tier turns gold
    return colors[Math.max(0, tier) % colors.length];
  }
  if (mode === 'cycle') {
    const idx = Math.floor(elapsed * 2 + index) % colors.length;
    return colors[Math.abs(idx)];
  }
  return colors[Math.abs(index) % colors.length];
}

// SECTION 9 — MUSIC SYNC SCALE SEQUENCER
const NOTE_SEMITONES: Record<string, number> = {
  C: 0,
  'C#': 1,
  DB: 1,
  D: 2,
  'D#': 3,
  EB: 3,
  E: 4,
  F: 5,
  'F#': 6,
  GB: 6,
  G: 7,
  'G#': 8,
  AB: 8,
  A: 9,
  'A#': 10,
  BB: 10,
  B: 11,
};

const SCALE_INTERVALS: Record<'major' | 'minor' | 'pentatonic', number[]> = {
  major: [0, 2, 4, 5, 7, 9, 11, 12, 14, 16, 17, 19, 21, 23, 24],
  minor: [0, 2, 3, 5, 7, 8, 10, 12, 14, 15, 17, 19, 20, 22, 24],
  pentatonic: [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24],
};

export function noteNameToMidi(note: string): number {
  const clean = note.trim().toUpperCase();
  const match = /^([A-G][#B]?)(-?\d)$/.exec(clean);
  if (!match) return 60; // default C4
  const semitone = NOTE_SEMITONES[match[1]] ?? 0;
  const octave = parseInt(match[2], 10);
  return (octave + 1) * 12 + semitone;
}

export function midiToFrequency(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

const MIDI_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

export function midiToNoteName(midi: number): string {
  const note = MIDI_NAMES[((midi % 12) + 12) % 12];
  const oct = Math.floor(midi / 12) - 1;
  return `${note}${oct}`;
}

export function getMusicSyncNote(
  rootNote: string,
  scale: 'major' | 'minor' | 'pentatonic',
  stepIndex: number,
  mode: 'sequence' | 'ascending' | 'descending',
  customSequence: string
): { note: string; midi: number; freq: number } {
  if (mode === 'sequence') {
    const tokens = customSequence
      .split(/[\s,]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (tokens.length > 0) {
      const token = tokens[Math.abs(stepIndex) % tokens.length];
      const midi = noteNameToMidi(token);
      return { note: midiToNoteName(midi), midi, freq: midiToFrequency(midi) };
    }
  }
  const rootMidi = noteNameToMidi(rootNote.includes('4') || /\d/.test(rootNote) ? rootNote : `${rootNote}4`);
  const intervals = SCALE_INTERVALS[scale];
  const idx = Math.abs(stepIndex) % intervals.length;
  const interval = mode === 'descending' ? intervals[intervals.length - 1 - idx] : intervals[idx];
  const midi = rootMidi + interval;
  return { note: midiToNoteName(midi), midi, freq: midiToFrequency(midi) };
}

// SECTION 5 — LIVE COUNTER & END CONDITIONS
export interface LiveSimulationStats {
  totalObjects: number;
  byType: Record<string, number>;
  byColor: Record<string, number>;
  byName: Record<string, number>;
  inZone: Record<string, number>;
  totalArea: number;
  avgSize: number;
  maxSize: number;
  chainLength: number;
  arenaFilledPct: number;
  paintClearedPct: number;
  variables: Record<string, number>;
  eventCounts: Record<string, number>;
  elapsed: number;
}

export function computeLiveCounter(
  config: CounterConfig,
  stats: LiveSimulationStats
): { raw: number; formatted: string } {
  let raw = 0;
  switch (config.type) {
    case 'count_all':
      raw = stats.totalObjects;
      break;
    case 'count_type':
      raw = stats.byType[config.filterValue] ?? 0;
      break;
    case 'count_color':
      raw = stats.byColor[config.filterValue.toLowerCase()] ?? 0;
      break;
    case 'count_name':
      raw = stats.byName[config.filterValue] ?? 0;
      break;
    case 'count_zone':
      raw = stats.inZone[config.filterValue] ?? 0;
      break;
    case 'total_area':
      raw = stats.totalArea;
      break;
    case 'avg_size':
      raw = stats.avgSize;
      break;
    case 'max_size':
      raw = stats.maxSize;
      break;
    case 'chain_length':
      raw = stats.chainLength;
      break;
    case 'arena_filled_pct':
      raw = stats.arenaFilledPct;
      break;
    case 'paint_cleared_pct':
      raw = stats.paintClearedPct;
      break;
    case 'custom_var':
      raw = stats.variables[config.varName] ?? 0;
      break;
  }

  if (config.countdownFrom > 0 && config.type !== 'custom_var') {
    raw = Math.max(0, config.countdownFrom - raw);
  }

  const rounded =
    config.decimals > 0
      ? Number(raw.toFixed(config.decimals))
      : Math.round(raw);
  const formatted = `${rounded.toLocaleString('en-US', {
    minimumFractionDigits: config.decimals,
    maximumFractionDigits: config.decimals,
  })}${config.suffix || ''}`;
  return { raw, formatted };
}

export function evaluateEndConditions(
  conditions: EndCondition[],
  counterValue: number,
  stats: LiveSimulationStats
): { finished: boolean; reason?: string } {
  // Mandatory hard max 120s safety cap
  if (stats.elapsed >= 120) {
    return { finished: true, reason: 'Hard max time cap (120s)' };
  }

  for (const cond of conditions) {
    if (!cond.enabled) continue;
    switch (cond.type) {
      case 'arena_filled':
        if (stats.arenaFilledPct >= cond.value) {
          return { finished: true, reason: `Arena filled ≥ ${cond.value}%` };
        }
        break;
      case 'paint_cleared':
        if (stats.paintClearedPct >= cond.value) {
          return { finished: true, reason: `Paint cleared ≥ ${cond.value}%` };
        }
        break;
      case 'counter_above':
        if (counterValue >= cond.value) {
          return { finished: true, reason: `Counter ≥ ${cond.value}` };
        }
        break;
      case 'counter_below':
        if (counterValue <= cond.value && stats.elapsed > 0.5) {
          return { finished: true, reason: `Counter ≤ ${cond.value}` };
        }
        break;
      case 'object_count_equals':
        if (stats.totalObjects === cond.value && stats.elapsed > 0.5) {
          return { finished: true, reason: `Object count = ${cond.value}` };
        }
        break;
      case 'object_count_gte':
        if (stats.totalObjects >= cond.value) {
          return { finished: true, reason: `Object count ≥ ${cond.value}` };
        }
        break;
      case 'event_count': {
        const key = cond.eventName || 'any';
        if ((stats.eventCounts[key] ?? 0) >= cond.value) {
          return { finished: true, reason: `Event ${key} fired ${cond.value} times` };
        }
        break;
      }
      case 'time_cap':
        if (stats.elapsed >= Math.min(120, Math.max(1, cond.value))) {
          return { finished: true, reason: `Time cap (${cond.value}s)` };
        }
        break;
    }
  }
  return { finished: false };
}

// SECTION 4 — UNDO/REDO IMMUTABLE HISTORY STACK
export interface HistoryState<T> {
  past: T[];
  present: T;
  future: T[];
}

export function createHistory<T>(initial: T): HistoryState<T> {
  return { past: [], present: structuredClone(initial), future: [] };
}

export function pushHistory<T>(history: HistoryState<T>, next: T, maxLen = 60): HistoryState<T> {
  const past = [...history.past, structuredClone(history.present)].slice(-maxLen);
  return { past, present: structuredClone(next), future: [] };
}

export function undoHistory<T>(history: HistoryState<T>): HistoryState<T> {
  if (history.past.length === 0) return history;
  const previous = history.past[history.past.length - 1];
  return {
    past: history.past.slice(0, -1),
    present: structuredClone(previous),
    future: [structuredClone(history.present), ...history.future],
  };
}

export function redoHistory<T>(history: HistoryState<T>): HistoryState<T> {
  if (history.future.length === 0) return history;
  const next = history.future[0];
  return {
    past: [...history.past, structuredClone(history.present)],
    present: structuredClone(next),
    future: history.future.slice(1),
  };
}

// SECTION 10 — PUBLISHING HELPER
export function formatTimestamp(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = Math.floor(totalSeconds % 60);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function generatePublishingBundle(
  segments: Segment[],
  titleTemplate: string,
  benefit: string,
  hashtags: string
): {
  title: string;
  alternatives: [string, string, string];
  description: string;
  chapters: string;
  totalDurationSec: number;
} {
  const title = titleTemplate.replace('[benefit]', benefit || 'Make Your Brain Happy');
  const alternatives: [string, string, string] = [
    `${segments.length} Satisfying Physics Simulations That ${benefit || 'Make Your Brain Happy'}`,
    `Oddly Satisfying Simulations — Wait For #${segments.length}!`,
    `Can 1 Ball Fill The Circle? (${segments.length} Physics Experiments)`,
  ];

  let cursor = 0;
  const chapterLines: string[] = [];
  const ruleLines: string[] = [];

  segments.forEach((seg, idx) => {
    const num = seg.number || String(idx + 1).padStart(2, '0');
    const cleanText = seg.ruleText.replace(/\s+/g, ' ').trim();
    chapterLines.push(`${formatTimestamp(cursor)} ${num} — ${cleanText}`);
    ruleLines.push(`${num} — ${cleanText}`);
    cursor += Math.max(1, seg.estimatedDuration || 30);
  });

  const chapters = chapterLines.join('\n');
  const description = [
    `${title}`,
    '',
    'Simulations featured in this video:',
    ...ruleLines,
    '',
    'Chapters:',
    chapters,
    '',
    hashtags.trim(),
  ].join('\n');

  return {
    title,
    alternatives,
    description,
    chapters,
    totalDurationSec: cursor,
  };
}

// SECTION 10 — PROJECT JSON SERIALIZATION
export function serializeProject(project: ProjectState): string {
  return JSON.stringify(project, null, 2);
}

export function deserializeProject(jsonText: string): { ok: true; project: ProjectState } | { ok: false; error: string } {
  try {
    const parsed = JSON.parse(jsonText);
    if (!parsed || typeof parsed !== 'object') {
      return { ok: false, error: 'Project file is not a valid JSON object.' };
    }
    if (!Array.isArray(parsed.segments) || parsed.segments.length === 0) {
      return { ok: false, error: 'Project file contains no segments.' };
    }
    if (!parsed.template || !parsed.audio || !parsed.layouts) {
      return { ok: false, error: 'Project file is missing required studio sections (template, audio, or layouts).' };
    }
    return { ok: true, project: parsed as ProjectState };
  } catch (err) {
    return {
      ok: false,
      error: `Failed to parse project JSON: ${err instanceof Error ? err.message : String(err)}`,
    };
  }
}

export function sanitizeFilename(value: string): string {
  return (
    value
      .toLowerCase()
      .replace(/[^a-z0-9-_]+/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '') || 'segment'
  );
}
