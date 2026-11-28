/**
 * SIM STUDIO UNLIMITED — Section 7: Preset Library & Default Project Factory
 *
 * A. Original 15 presets (from "These Satisfying Simulations Will Make Your Brain Happy")
 * B. 8 BallEngine-style Creator Modes
 * C. 5 Blank "My Rule" slots (pure no-code Visual Rule Builder)
 */

import type {
  AudioConfig,
  PhysicsSettings,
  ProjectState,
  RuleBlock,
  SceneData,
  Segment,
  TemplateConfig,
  VisualStyle,
} from '../types/studio';
import { getCodedRuleById } from './codedRules';
import { getDefaultLayoutForFormat } from './pureLogic';

export function createDefaultPhysics(overrides?: Partial<PhysicsSettings>): PhysicsSettings {
  return {
    gravityX: 0,
    gravityY: 0.95,
    timeScale: 1,
    airFriction: 0.002,
    defaultRestitution: 0.9,
    defaultFriction: 0.02,
    containmentGuard: true,
    qualityMode: 'auto',
    objectCap: 3000,
    ...overrides,
  };
}

export function createDefaultVisual(overrides?: Partial<VisualStyle>): VisualStyle {
  return {
    renderStyle: 'glossy',
    paletteId: 'rainbow',
    customColors: ['#FF2D2D', '#FFD166', '#00F5D4', '#00BBF9', '#9B5DE5', '#FFFFFF'],
    colorAssignment: 'random',
    fixedColor: '#FF2D2D',
    trailsEnabled: false,
    trailLength: 24,
    trailPermanent: false,
    screenShakeEnabled: false,
    screenShakeIntensity: 0.4,
    impactFlashEnabled: false,
    ...overrides,
  };
}

export function createDefaultScene(overrides?: Partial<SceneData>): SceneData {
  return {
    arena: {
      shape: 'circle',
      sides: 6,
      wallThickness: 0.045,
      wallColor: '#FFFFFF',
      gapSizeDeg: 0,
      gapAngleDeg: 90,
      rotationSpeed: 0,
    },
    objects: [],
    props: [],
    walls: [],
    paintLayer: {
      enabled: false,
      shape: 'disc',
      color: '#FF2D55',
      brushFactor: 1.08,
    },
    ...overrides,
  };
}

export function createDefaultRuleBlock(overrides?: Partial<RuleBlock>): RuleBlock {
  return {
    id: `rb-${Math.random().toString(36).slice(2, 8)}`,
    enabled: true,
    trigger: {
      type: 'collision_arena',
      subjectFilter: 'ball',
      subjectValue: '',
      targetName: '',
      threshold: 2,
      chancePct: 50,
      cooldownMs: 350,
    },
    action: {
      type: 'split',
      target: 'self',
      count: 2,
      sizeFactor: 0.9,
      amount: 10,
      unit: 'pct',
      colorMode: 'next',
      colorValue: '#FF2D2D',
      velocitySpread: 3.5,
      velocityOp: 'multiply',
      spawnAt: 'self',
      spawnType: 'ball',
      rateLimitPerSec: 12,
      maxSides: 32,
      tierLadder: false,
      trailMode: 'fading',
      removeTarget: 'self',
      varName: 'score',
      varOp: 'inc',
      soundKind: 'pop',
      soundPitchRule: 'count',
      slowMoScale: 0.35,
      slowMoDuration: 1.2,
      portalOrPointName: '',
    },
    ...overrides,
  };
}

export function createDefaultTemplate(): TemplateConfig {
  return {
    backgroundColor: '#000000',
    radialGlow: true,
    radialGlowColor: '#1E1B2E',
    editGrid: false,
    showSafeZones: true,
    segmentNumber: {
      visible: true,
      fontFamily: 'Outfit, system-ui, sans-serif',
      weight: 800,
      size: 62,
      color: '#FF2D2D',
    },
    ruleText: {
      visible: true,
      fontFamily: 'Outfit, system-ui, sans-serif',
      weight: 700,
      size: 56,
      color: '#FFFFFF',
    },
    questionLine: {
      visible: true,
      fontFamily: 'Plus Jakarta Sans, system-ui, sans-serif',
      weight: 500,
      size: 32,
      color: '#94A3B8',
    },
    counter: {
      visible: true,
      fontFamily: 'Outfit, system-ui, sans-serif',
      weight: 800,
      size: 74,
      color: '#FF2D2D',
    },
    watermark: {
      visible: false,
      fontFamily: 'Plus Jakarta Sans, system-ui, sans-serif',
      weight: 600,
      size: 22,
      color: '#475569',
      text: '@SimStudio',
    },
    endCard: {
      visible: false,
      fontFamily: 'Outfit, system-ui, sans-serif',
      weight: 700,
      size: 40,
      color: '#FFFFFF',
    },
    highlightColor: '#FF2D2D',
  };
}

export function createDefaultAudio(): AudioConfig {
  return {
    enabled: true,
    masterVolume: 0.75,
    blipEnabled: true,
    blipVolume: 0.65,
    blipWave: 'sine',
    pitchMapping: 'count',
    basePitch: 300,
    pitchRange: 900,
    maxBlipsPerFrame: 6,
    actionSounds: {
      split: { enabled: true, volume: 0.7 },
      merge: { enabled: true, volume: 0.8 },
      spawn: { enabled: true, volume: 0.6 },
      escape: { enabled: true, volume: 0.75 },
      resolve: { enabled: true, volume: 0.7 },
    },
    musicSync: {
      enabled: false,
      scale: 'pentatonic',
      rootNote: 'C4',
      tempo: 132,
      mode: 'ascending',
      sequence: 'C4 E4 G4 A4 C5 A4 G4 E4',
    },
    bgMusicVolume: 0.35,
  };
}

function makeCodedSegment(cfg: {
  id: string;
  number: string;
  name: string;
  codedRuleId: string;
  ruleText: string;
  questionText?: string;
  highlightWords?: string;
  counterLabel: string;
  counterType?: Segment['counter']['type'];
  counterDecimals?: number;
  counterSuffix?: string;
  estimatedDuration: number;
  timeCap: number;
  scene?: Partial<SceneData>;
  physics?: Partial<PhysicsSettings>;
  visual?: Partial<VisualStyle>;
}): Segment {
  const mod = getCodedRuleById(cfg.codedRuleId);
  return {
    id: cfg.id,
    presetId: cfg.id,
    number: cfg.number,
    name: cfg.name,
    formatOverride: 'inherit',
    ruleMode: 'coded',
    codedRuleId: cfg.codedRuleId,
    ruleBlocks: [],
    ruleText: cfg.ruleText,
    questionText: cfg.questionText ?? '',
    highlightWords: cfg.highlightWords ?? '',
    endCardText: 'WAIT FOR THE NEXT ONE',
    counter: {
      type: cfg.counterType ?? 'count_all',
      label: cfg.counterLabel,
      filterValue: '',
      varName: '',
      countdownFrom: 0,
      decimals: cfg.counterDecimals ?? 0,
      suffix: cfg.counterSuffix ?? '',
    },
    endConditions: [
      { id: `${cfg.id}-cap`, enabled: true, type: 'time_cap', value: cfg.timeCap },
    ],
    scene: createDefaultScene(cfg.scene),
    physics: createDefaultPhysics(cfg.physics),
    visual: createDefaultVisual(cfg.visual),
    params: { ...(mod?.defaultParams ?? {}) },
    estimatedDuration: cfg.estimatedDuration,
  };
}

// ============================================================================
// A. THE ORIGINAL 15 PRESETS (exact from reference video)
// ============================================================================
export const ORIGINAL_15_PRESETS: Segment[] = [
  makeCodedSegment({
    id: 'orig-01',
    number: '01',
    name: '01 — Every cut makes 2 (Blade)',
    codedRuleId: 'blade-split-x2',
    ruleText: 'Every cut makes 2',
    questionText: 'How fast will the circle fill?',
    highlightWords: '2',
    counterLabel: 'BALLS',
    estimatedDuration: 30,
    timeCap: 38,
    physics: { gravityY: 0.9, defaultRestitution: 0.92 },
    visual: { paletteId: 'rainbow', renderStyle: 'glossy' },
  }),
  makeCodedSegment({
    id: 'orig-02',
    number: '02',
    name: '02 — Every bounce grows the ball (Rings)',
    codedRuleId: 'grow-rings-fill',
    ruleText: 'Every bounce grows the ball',
    questionText: 'Will the rings fill it COMPLETELY?',
    highlightWords: 'COMPLETELY?',
    counterLabel: 'BOUNCES',
    estimatedDuration: 26,
    timeCap: 40,
    physics: { gravityY: 0.35, airFriction: 0.0005 },
    visual: { paletteId: 'neon', renderStyle: 'glossy' },
  }),
  makeCodedSegment({
    id: 'orig-03',
    number: '03',
    name: '03 — Will it OVERFLOW? (Spawner + Funnel)',
    codedRuleId: 'overflow-funnel',
    ruleText: 'Will it OVERFLOW?',
    questionText: 'Continuous drop into the container',
    highlightWords: 'OVERFLOW?',
    counterLabel: 'BALLS',
    estimatedDuration: 28,
    timeCap: 40,
    scene: {
      arena: {
        shape: 'u-container',
        sides: 4,
        wallThickness: 0.05,
        wallColor: '#FFFFFF',
        gapSizeDeg: 0,
        gapAngleDeg: 0,
        rotationSpeed: 0,
      },
    },
    physics: { gravityY: 1.15, defaultRestitution: 0.5 },
    visual: { paletteId: 'gold', renderStyle: 'glossy' },
  }),
  makeCodedSegment({
    id: 'orig-04',
    number: '04',
    name: '04 — Shrink ball & grow wall',
    codedRuleId: 'shrink-ball-grow-wall',
    ruleText: 'Every bounce SHRINKS the ball and GROWS the wall',
    questionText: 'Which reaches the limit first?',
    highlightWords: 'SHRINKS GROWS',
    counterLabel: 'BOUNCES',
    estimatedDuration: 28,
    timeCap: 40,
    physics: { gravityY: 0.15, airFriction: 0 },
    visual: { paletteId: 'fire', renderStyle: 'glossy', trailsEnabled: true, trailLength: 18 },
  }),
  makeCodedSegment({
    id: 'orig-05',
    number: '05',
    name: '05 — Crushed balls SPLIT into 3 (Press)',
    codedRuleId: 'press-split-x3',
    ruleText: 'Crushed balls SPLIT into 3',
    questionText: 'Hydraulic press multiplication',
    highlightWords: 'SPLIT 3',
    counterLabel: 'BALLS',
    estimatedDuration: 28,
    timeCap: 40,
    scene: {
      arena: {
        shape: 'square',
        sides: 4,
        wallThickness: 0.05,
        wallColor: '#FFFFFF',
        gapSizeDeg: 0,
        gapAngleDeg: 0,
        rotationSpeed: 0,
      },
    },
    physics: { gravityY: 1.1, defaultRestitution: 0.72 },
    visual: { paletteId: 'fire', renderStyle: 'glossy' },
  }),
  makeCodedSegment({
    id: 'orig-06',
    number: '06',
    name: '06 — Every bounce, the snake GROWS',
    codedRuleId: 'growing-snake',
    ruleText: 'Every bounce, the snake GROWS',
    questionText: 'Can it fill the entire arena?',
    highlightWords: 'GROWS',
    counterLabel: 'LENGTH',
    counterType: 'chain_length',
    estimatedDuration: 26,
    timeCap: 40,
    physics: { gravityY: 0, airFriction: 0, defaultRestitution: 1.0 },
    visual: { paletteId: 'neon', renderStyle: 'glossy', trailsEnabled: true, trailLength: 160 },
  }),
  makeCodedSegment({
    id: 'orig-07',
    number: '07',
    name: '07 — Can 1 ball CLEAR the circle? (Eraser)',
    codedRuleId: 'eraser-clear-paint',
    ruleText: 'Can 1 ball CLEAR the circle?',
    questionText: 'Watch the paint wipe away',
    highlightWords: 'CLEAR',
    counterLabel: 'CLEARED',
    counterType: 'paint_cleared_pct',
    counterDecimals: 1,
    counterSuffix: '%',
    estimatedDuration: 30,
    timeCap: 40,
    scene: {
      paintLayer: {
        enabled: true,
        shape: 'disc',
        color: '#FF2D55',
        brushFactor: 1.12,
      },
    },
    physics: { gravityY: 0.08, airFriction: 0, defaultRestitution: 1.0 },
    visual: { paletteId: 'mono', renderStyle: 'glossy' },
  }),
  makeCodedSegment({
    id: 'orig-08',
    number: '08',
    name: '08 — Each escaped triangle spawns 3 MORE',
    codedRuleId: 'escaped-triangles-x3',
    ruleText: 'Each escaped triangle spawns 3 MORE',
    questionText: 'Through the spinning exit gap',
    highlightWords: '3 MORE',
    counterLabel: 'TRIANGLES',
    estimatedDuration: 28,
    timeCap: 40,
    scene: {
      arena: {
        shape: 'circle',
        sides: 6,
        wallThickness: 0.045,
        wallColor: '#FFFFFF',
        gapSizeDeg: 46,
        gapAngleDeg: 90,
        rotationSpeed: 0.65,
      },
    },
    physics: { gravityY: 0.75, containmentGuard: false },
    visual: { paletteId: 'ocean', renderStyle: 'glossy' },
  }),
  makeCodedSegment({
    id: 'orig-09',
    number: '09',
    name: '09 — Every bounce adds a SIDE until CIRCLE',
    codedRuleId: 'polygon-add-side',
    ruleText: "Every bounce adds a SIDE until it's a CIRCLE",
    questionText: 'Triangle → Square → Pentagon → Circle',
    highlightWords: 'SIDE CIRCLE',
    counterLabel: 'SIDES',
    estimatedDuration: 24,
    timeCap: 40,
    physics: { gravityY: 0.12, airFriction: 0, defaultRestitution: 1.0 },
    visual: { paletteId: 'pastel', renderStyle: 'glossy', trailsEnabled: true, trailLength: 14 },
  }),
  makeCodedSegment({
    id: 'orig-10',
    number: '10',
    name: '10 — Will they ALL hit the same point?',
    codedRuleId: 'target-trails',
    ruleText: 'Will they ALL hit the same point?',
    questionText: '24 balls hunting the red bullseye',
    highlightWords: 'ALL',
    counterLabel: 'HITS',
    estimatedDuration: 24,
    timeCap: 40,
    physics: { gravityY: 0.18, airFriction: 0.0005, defaultRestitution: 0.99 },
    visual: { paletteId: 'rainbow', renderStyle: 'glossy', trailsEnabled: true, trailLength: 48 },
  }),
  makeCodedSegment({
    id: 'orig-11',
    number: '11',
    name: '11 — Every cell SPLITS in two until FULL',
    codedRuleId: 'cell-mitosis',
    ruleText: 'Every cell SPLITS in two until FULL',
    questionText: '1 → 2 → 4 → 8 → 16 → 32 → ...',
    highlightWords: 'SPLITS FULL',
    counterLabel: 'CELLS',
    estimatedDuration: 26,
    timeCap: 40,
    physics: { gravityY: 0.05, airFriction: 0.015 },
    visual: { paletteId: 'ocean', renderStyle: 'glossy' },
  }),
  makeCodedSegment({
    id: 'orig-12',
    number: '12',
    name: '12 — Every time it fills, it SPLITS again (Squares)',
    codedRuleId: 'squares-fill-split',
    ruleText: 'Every time it fills, it SPLITS again',
    questionText: 'Cascading square subdivision',
    highlightWords: 'SPLITS',
    counterLabel: 'SQUARES',
    estimatedDuration: 28,
    timeCap: 40,
    scene: {
      arena: {
        shape: 'square',
        sides: 4,
        wallThickness: 0.05,
        wallColor: '#FFFFFF',
        gapSizeDeg: 0,
        gapAngleDeg: 0,
        rotationSpeed: 0,
      },
    },
    physics: { gravityY: 1.05, defaultRestitution: 0.45 },
    visual: { paletteId: 'gold', renderStyle: 'glossy' },
  }),
  makeCodedSegment({
    id: 'orig-13',
    number: '13',
    name: '13 — Every circle GROWS until it TOUCHES another',
    codedRuleId: 'circle-packing-grow',
    ruleText: 'Every circle GROWS until it TOUCHES another',
    questionText: 'Organic circle packing',
    highlightWords: 'GROWS TOUCHES',
    counterLabel: 'CIRCLES',
    estimatedDuration: 26,
    timeCap: 40,
    physics: { gravityY: 0, airFriction: 0.05 },
    visual: { paletteId: 'pastel', renderStyle: 'glossy' },
  }),
  makeCodedSegment({
    id: 'orig-14',
    number: '14',
    name: '14 — Every ball it EATS comes out as 3 (Chomper)',
    codedRuleId: 'chomper-eats-3',
    ruleText: 'Every ball it EATS comes out as 3',
    questionText: 'Hungry chomper multiplier',
    highlightWords: 'EATS 3',
    counterLabel: 'BALLS',
    estimatedDuration: 28,
    timeCap: 40,
    physics: { gravityY: 0.65, defaultRestitution: 0.92 },
    visual: { paletteId: 'rainbow', renderStyle: 'glossy' },
  }),
  makeCodedSegment({
    id: 'orig-15',
    number: '15',
    name: '15 — Same size balls MERGE — can 512 become ONE?',
    codedRuleId: 'merge-512-to-1',
    ruleText: 'Same size balls MERGE',
    questionText: 'Can 512 become ONE?',
    highlightWords: 'MERGE ONE?',
    counterLabel: 'BALLS LEFT',
    estimatedDuration: 26,
    timeCap: 40,
    physics: { gravityY: 0.12, airFriction: 0.008 },
    visual: { paletteId: 'gold', renderStyle: 'glossy', colorAssignment: 'tier' },
  }),
];

// ============================================================================
// B. BALLENGINE-STYLE CREATOR MODES (8 presets)
// ============================================================================
export const CREATOR_MODE_PRESETS: Segment[] = [
  makeCodedSegment({
    id: 'creator-music',
    number: '01',
    name: 'Music Sync — Scale Sequencer',
    codedRuleId: 'creator-music-sync',
    ruleText: 'Every bounce plays the NEXT NOTE',
    questionText: 'Pentatonic synth melody in motion',
    highlightWords: 'NEXT NOTE',
    counterLabel: 'NOTES',
    estimatedDuration: 24,
    timeCap: 40,
    physics: { gravityY: 0.45, airFriction: 0, defaultRestitution: 1.0 },
    visual: { paletteId: 'neon', renderStyle: 'neon', trailsEnabled: true, trailLength: 36 },
  }),
  makeCodedSegment({
    id: 'creator-accum',
    number: '02',
    name: 'Accumulate — Grow by Collecting',
    codedRuleId: 'creator-accumulate',
    ruleText: 'Collects EVERY dot it touches',
    questionText: 'How big will it get?',
    highlightWords: 'EVERY',
    counterLabel: 'COLLECTED',
    estimatedDuration: 26,
    timeCap: 40,
    physics: { gravityY: 0, airFriction: 0, defaultRestitution: 1.0 },
    visual: { paletteId: 'rainbow', renderStyle: 'glossy' },
  }),
  makeCodedSegment({
    id: 'creator-escape',
    number: '03',
    name: 'Escape — Find the Rotating Gap',
    codedRuleId: 'creator-escape',
    ruleText: 'Who ESCAPES the spinning ring first?',
    questionText: '40 racers hunting one tiny gap',
    highlightWords: 'ESCAPES',
    counterLabel: 'ESCAPED',
    estimatedDuration: 25,
    timeCap: 40,
    scene: {
      arena: {
        shape: 'circle',
        sides: 6,
        wallThickness: 0.045,
        wallColor: '#FFFFFF',
        gapSizeDeg: 38,
        gapAngleDeg: 90,
        rotationSpeed: 0.9,
      },
    },
    physics: { gravityY: 0.55, containmentGuard: false },
    visual: { paletteId: 'neon', renderStyle: 'glossy' },
  }),
  makeCodedSegment({
    id: 'creator-evo',
    number: '04',
    name: 'Merge Evolution — Tier Ladder to Gold',
    codedRuleId: 'creator-merge-evolution',
    ruleText: 'Merge identical spheres to reach GOLD',
    questionText: 'Can it evolve to Tier 6?',
    highlightWords: 'GOLD',
    counterLabel: 'TOP TIER',
    estimatedDuration: 28,
    timeCap: 40,
    scene: {
      arena: {
        shape: 'hexagon',
        sides: 6,
        wallThickness: 0.05,
        wallColor: '#FFFFFF',
        gapSizeDeg: 0,
        gapAngleDeg: 0,
        rotationSpeed: 0,
      },
    },
    physics: { gravityY: 0.95 },
    visual: { paletteId: 'gold', renderStyle: 'glossy', colorAssignment: 'tier' },
  }),
  makeCodedSegment({
    id: 'creator-marble',
    number: '05',
    name: 'Marble Race — Peg Obstacle Course',
    codedRuleId: 'creator-marble-race',
    ruleText: '6-Color MARBLE RACE',
    questionText: 'Pick your color before the drop!',
    highlightWords: 'MARBLE RACE',
    counterLabel: 'FINISHED',
    estimatedDuration: 18,
    timeCap: 35,
    scene: {
      arena: {
        shape: 'square',
        sides: 4,
        wallThickness: 0.05,
        wallColor: '#FFFFFF',
        gapSizeDeg: 0,
        gapAngleDeg: 0,
        rotationSpeed: 0,
      },
    },
    physics: { gravityY: 0.85, defaultRestitution: 0.72 },
    visual: { paletteId: 'rainbow', renderStyle: 'glossy', trailsEnabled: true, trailLength: 28 },
  }),
  makeCodedSegment({
    id: 'creator-wave',
    number: '06',
    name: 'Wave — Rising Timed Bursts',
    codedRuleId: 'creator-wave',
    ruleText: 'Every wave spawns MORE balls',
    questionText: '8 escalating physics waves',
    highlightWords: 'MORE',
    counterLabel: 'WAVE',
    estimatedDuration: 26,
    timeCap: 40,
    physics: { gravityY: 0.9 },
    visual: { paletteId: 'ocean', renderStyle: 'glossy' },
  }),
  makeCodedSegment({
    id: 'creator-drawer',
    number: '07',
    name: 'Drawer — Color Compartment Sorter',
    codedRuleId: 'creator-drawer',
    ruleText: 'Balls SORT themselves by color',
    questionText: 'Magnetic color drawer compartments',
    highlightWords: 'SORT',
    counterLabel: 'SORTED',
    estimatedDuration: 22,
    timeCap: 38,
    scene: {
      arena: {
        shape: 'square',
        sides: 4,
        wallThickness: 0.05,
        wallColor: '#FFFFFF',
        gapSizeDeg: 0,
        gapAngleDeg: 0,
        rotationSpeed: 0,
      },
    },
    physics: { gravityY: 0.65 },
    visual: { paletteId: 'rainbow', renderStyle: 'glossy' },
  }),
  makeCodedSegment({
    id: 'creator-versus',
    number: '08',
    name: 'Versus — Red vs Blue Territory Clash',
    codedRuleId: 'creator-versus',
    ruleText: 'RED vs BLUE — Faster ball converts!',
    questionText: 'Which team takes over the arena?',
    highlightWords: 'RED',
    counterLabel: 'RED TEAM',
    estimatedDuration: 24,
    timeCap: 40,
    physics: { gravityY: 0, airFriction: 0, defaultRestitution: 1.0 },
    visual: { paletteId: 'mono', renderStyle: 'glossy' },
  }),
];

// ============================================================================
// C. FIVE BLANK "MY RULE" SLOTS (pure Visual Rule Builder)
// ============================================================================
export const MY_RULE_SLOTS: Segment[] = [1, 2, 3, 4, 5].map((slotNum) => ({
  id: `my-rule-${slotNum}`,
  presetId: `my-rule-${slotNum}`,
  number: String(slotNum).padStart(2, '0'),
  name: `My Rule ${slotNum} (Visual Builder)`,
  formatOverride: 'inherit',
  ruleMode: 'builder',
  codedRuleId: 'custom-template',
  ruleBlocks:
    slotNum === 1
      ? [
          createDefaultRuleBlock({
            id: `rb-my-1`,
            trigger: {
              type: 'collision_arena',
              subjectFilter: 'ball',
              subjectValue: '',
              targetName: '',
              threshold: 1,
              chancePct: 100,
              cooldownMs: 400,
            },
            action: {
              ...createDefaultRuleBlock().action,
              type: 'split',
              count: 2,
              sizeFactor: 0.92,
              velocitySpread: 3.5,
            },
          }),
        ]
      : [],
  ruleText:
    slotNum === 1
      ? 'Every wall bounce SPLITS into 2'
      : `Custom Simulation #${slotNum}`,
  questionText: 'Built purely with Visual Rule Builder',
  highlightWords: slotNum === 1 ? 'SPLITS 2' : '',
  endCardText: 'MADE WITH SIM STUDIO',
  counter: {
    type: 'count_all',
    label: 'BALLS',
    filterValue: '',
    varName: 'score',
    countdownFrom: 0,
    decimals: 0,
    suffix: '',
  },
  endConditions: [
    { id: `my-end-cap-${slotNum}`, enabled: true, type: 'time_cap', value: 35 },
    { id: `my-end-cnt-${slotNum}`, enabled: true, type: 'object_count_gte', value: 250 },
  ],
  scene: createDefaultScene({
    objects: [
      {
        id: `obj-init-${slotNum}`,
        name: 'BALL_1',
        type: 'ball',
        rx: 0,
        ry: -0.25,
        radius: 0.1,
        angle: 0,
        color: '#FF2D2D',
        density: 0.002,
        restitution: 0.96,
        friction: 0.01,
        isStatic: false,
        vx: 5.5,
        vy: -2.2,
        angularVelocity: 0,
      },
    ],
  }),
  physics: createDefaultPhysics({ gravityY: 0.85 }),
  visual: createDefaultVisual({ paletteId: 'rainbow', renderStyle: 'glossy' }),
  params: {},
  estimatedDuration: 28,
}));

export function createInitialProject(): ProjectState {
  const layout16 = getDefaultLayoutForFormat('16:9');
  const layout9 = getDefaultLayoutForFormat('9:16');
  const layout1 = getDefaultLayoutForFormat('1:1');
  const layout45 = getDefaultLayoutForFormat('4:5');

  return {
    version: 1,
    name: 'Satisfying Simulations Pack',
    activeFormat: '16:9',
    customWidth: 1920,
    customHeight: 1080,
    template: createDefaultTemplate(),
    layouts: {
      [layout16.id]: layout16,
      [layout9.id]: layout9,
      [layout1.id]: layout1,
      [layout45.id]: layout45,
    },
    activeLayoutId: layout16.id,
    segments: ORIGINAL_15_PRESETS.map((s) => structuredClone(s)),
    activeSegmentIndex: 0,
    audio: createDefaultAudio(),
    publishing: {
      titleTemplate: 'These Satisfying Simulations Will [benefit]',
      benefitText: 'Make Your Brain Happy',
      altTitles: [
        '15 Satisfying Physics Simulations That Relax Your Mind',
        'Oddly Satisfying Simulations — Wait For #15!',
        'Can 512 Balls Merge Into ONE? (Physics Compilation)',
      ],
      hashtags: '#satisfying #oddlysatisfying #simulation #physics #relaxing',
      checklist: {
        thumbnailDone: false,
        musicAdded: false,
        formatCorrect: true,
      },
    },
    userPresets: [],
  };
}
