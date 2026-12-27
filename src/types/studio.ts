/**
 * SIM STUDIO UNLIMITED — Core Data Model (Sections 1–14)
 * Format-independent scene & studio state definitions.
 */

export type StageFormat = '16:9' | '9:16' | '1:1' | '4:5' | 'custom';

export interface StageDimensions {
  width: number;
  height: number;
}

export interface NormalizedPoint {
  /** Normalized X in [0..1] of stage width or relative to arena */
  x: number;
  /** Normalized Y in [0..1] of stage height or relative to arena */
  y: number;
}

export interface LayoutPreset {
  id: string;
  name: string;
  format: StageFormat;
  titlePos: NormalizedPoint;
  counterPos: NormalizedPoint;
  arenaPos: NormalizedPoint;
  /** Arena radius as fraction of min(stageW, stageH) */
  arenaScale: number;
  titleAlign: 'left' | 'center';
}

export interface TextStyleConfig {
  visible: boolean;
  fontFamily: string;
  weight: number;
  /** Size multiplier relative to base unit u = stageWidth / 1920 */
  size: number;
  color: string;
}

export interface TemplateConfig {
  backgroundColor: string;
  radialGlow: boolean;
  radialGlowColor: string;
  editGrid: boolean;
  showSafeZones: boolean;
  segmentNumber: TextStyleConfig;
  ruleText: TextStyleConfig;
  questionLine: TextStyleConfig;
  counter: TextStyleConfig;
  watermark: TextStyleConfig & { text: string };
  endCard: TextStyleConfig;
  highlightColor: string;
}

export interface PhysicsSettings {
  gravityX: number;
  gravityY: number;
  timeScale: number;
  airFriction: number;
  defaultRestitution: number;
  defaultFriction: number;
  containmentGuard: boolean;
  qualityMode: 'auto' | 'full' | 'performance';
  objectCap: number;
}

export type ArenaShape =
  | 'circle'
  | 'square'
  | 'triangle'
  | 'hexagon'
  | 'ellipse'
  | 'u-container'
  | 'polygon';

export interface ArenaConfig {
  shape: ArenaShape;
  sides: number;
  /** Relative wall thickness (fraction of arena radius, e.g. 0.04) */
  wallThickness: number;
  wallColor: string;
  /** Optional gap opening in degrees (0 = closed) */
  gapSizeDeg: number;
  /** Gap center angle in degrees */
  gapAngleDeg: number;
  /** Slow rotation in radians/sec */
  rotationSpeed: number;
}

export type PrimitiveType = 'ball' | 'box' | 'polygon' | 'plank' | 'capsule';

export interface SceneObject {
  id: string;
  name: string;
  type: PrimitiveType;
  /** Position relative to arena center, normalized by arenaRadius (-1..1) */
  rx: number;
  ry: number;
  /** Size relative to arenaRadius */
  radius: number;
  width?: number;
  height?: number;
  sides?: number;
  angle: number;
  color: string;
  density: number;
  restitution: number;
  friction: number;
  isStatic: boolean;
  vx: number;
  vy: number;
  angularVelocity: number;
  tier?: number;
  team?: number;
}

export type PropType =
  | 'blade'
  | 'press'
  | 'chomper'
  | 'spinner'
  | 'portal'
  | 'magnet'
  | 'fan'
  | 'gravity_flip'
  | 'color_zone'
  | 'kill_zone'
  | 'spawn_zone'
  | 'sensor_zone';

export interface BehaviourProp {
  id: string;
  name: string;
  type: PropType;
  /** Normalized arena-relative coords (-1..1) */
  rx: number;
  ry: number;
  /** Normalized size relative to arenaRadius */
  size: number;
  width?: number;
  height?: number;
  angle: number;
  color: string;
  // Prop-specific parameters
  speed?: number; // blade/spinner rad/s, or press cycle speed
  direction?: 1 | -1;
  strokeLength?: number; // press stroke (0..1 of arena radius)
  period?: number; // press / chomper period in seconds
  linkedPortalId?: string;
  portalExitRx?: number;
  portalExitRy?: number;
  strength?: number; // magnet or fan strength
  attract?: boolean; // magnet attract vs repel
  forceX?: number; // fan vector
  forceY?: number;
  spawnRate?: number; // spawn zone objects/sec
  spawnType?: PrimitiveType;
  spawnRadius?: number;
  zoneShape?: 'circle' | 'rect';
}

export interface FreehandWall {
  id: string;
  name: string;
  /** Points normalized to arena center & radius */
  points: { rx: number; ry: number }[];
  thickness: number;
  color: string;
}

export interface PaintLayerConfig {
  enabled: boolean;
  shape: 'disc' | 'square';
  color: string;
  brushFactor: number;
}

export interface SceneData {
  arena: ArenaConfig;
  objects: SceneObject[];
  props: BehaviourProp[];
  walls: FreehandWall[];
  paintLayer: PaintLayerConfig;
}

export type RenderStyle = 'glossy' | 'flat' | 'neon' | 'outline' | 'gradient-size';

export type PaletteId =
  | 'gold'
  | 'rainbow'
  | 'pastel'
  | 'neon'
  | 'fire'
  | 'ocean'
  | 'mono'
  | 'custom';

export type ColorAssignment = 'fixed' | 'random' | 'tier' | 'cycle';

export interface VisualStyle {
  renderStyle: RenderStyle;
  paletteId: PaletteId;
  customColors: string[];
  colorAssignment: ColorAssignment;
  fixedColor: string;
  trailsEnabled: boolean;
  trailLength: number;
  trailPermanent: boolean;
  screenShakeEnabled: boolean;
  screenShakeIntensity: number;
  impactFlashEnabled: boolean;
}

// SECTION 5 — VISUAL RULE BUILDER
export type TriggerType =
  | 'collision_wall'
  | 'collision_arena'
  | 'collision_prop'
  | 'collision_object'
  | 'zone_enter'
  | 'zone_exit'
  | 'escape_arena'
  | 'prop_cut'
  | 'prop_crush'
  | 'prop_eat'
  | 'prop_teleport'
  | 'prop_recolor'
  | 'state_age'
  | 'state_speed_above'
  | 'state_speed_below'
  | 'state_equal_touch'
  | 'timer_interval'
  | 'timer_once'
  | 'every_n_collisions'
  | 'counter_above'
  | 'counter_below'
  | 'counter_equals'
  | 'count_reaches'
  | 'chance_collision'
  | 'chance_second';

export type ActionType =
  | 'split'
  | 'spawn'
  | 'grow_shrink'
  | 'merge'
  | 'add_side'
  | 'color_change'
  | 'trail_mode'
  | 'erase_paint'
  | 'remove'
  | 'velocity'
  | 'teleport'
  | 'counter_var'
  | 'sound'
  | 'slow_mo';

export interface RuleBlock {
  id: string;
  enabled: boolean;
  trigger: {
    type: TriggerType;
    subjectFilter: 'any' | 'ball' | 'box' | 'polygon' | 'name' | 'color';
    subjectValue: string;
    targetName: string;
    threshold: number;
    chancePct: number;
    cooldownMs: number;
  };
  action: {
    type: ActionType;
    target: 'self' | 'other' | 'all_type' | 'arena';
    count: number;
    sizeFactor: number;
    amount: number;
    unit: 'pct' | 'px';
    colorMode: 'fixed' | 'random' | 'next' | 'size_grad';
    colorValue: string;
    velocitySpread: number;
    velocityOp: 'multiply' | 'set' | 'reverse' | 'spin';
    spawnAt: 'self' | 'spawn_zone' | 'random_arena' | 'point';
    spawnType: PrimitiveType;
    rateLimitPerSec: number;
    maxSides: number;
    tierLadder: boolean;
    trailMode: 'fading' | 'permanent' | 'chain';
    removeTarget: 'self' | 'other' | 'both';
    varName: string;
    varOp: 'inc' | 'dec' | 'set';
    soundKind: 'blip' | 'pop' | 'thunk' | 'drop' | 'chime';
    soundPitchRule: 'fixed' | 'size' | 'count';
    slowMoScale: number;
    slowMoDuration: number;
    portalOrPointName: string;
  };
}

export type CounterType =
  | 'count_all'
  | 'count_type'
  | 'count_color'
  | 'count_name'
  | 'count_zone'
  | 'total_area'
  | 'avg_size'
  | 'max_size'
  | 'chain_length'
  | 'arena_filled_pct'
  | 'paint_cleared_pct'
  | 'custom_var';

export interface CounterConfig {
  type: CounterType;
  label: string;
  filterValue: string;
  varName: string;
  countdownFrom: number; // 0 = disabled
  decimals: number;
  suffix: string;
}

export type EndConditionType =
  | 'arena_filled'
  | 'paint_cleared'
  | 'counter_above'
  | 'counter_below'
  | 'object_count_equals'
  | 'object_count_gte'
  | 'event_count'
  | 'time_cap';

export interface EndCondition {
  id: string;
  enabled: boolean;
  type: EndConditionType;
  value: number;
  eventName?: string;
}

export interface AudioConfig {
  enabled: boolean;
  masterVolume: number;
  blipEnabled: boolean;
  blipVolume: number;
  blipWave: 'sine' | 'triangle';
  pitchMapping: 'count' | 'size' | 'fixed';
  basePitch: number;
  pitchRange: number;
  maxBlipsPerFrame: number;
  actionSounds: {
    split: { enabled: boolean; volume: number };
    merge: { enabled: boolean; volume: number };
    spawn: { enabled: boolean; volume: number };
    escape: { enabled: boolean; volume: number };
    resolve: { enabled: boolean; volume: number };
  };
  musicSync: {
    enabled: boolean;
    scale: 'major' | 'minor' | 'pentatonic';
    rootNote: string;
    tempo: number;
    mode: 'sequence' | 'ascending' | 'descending';
    sequence: string;
  };
  bgMusicVolume: number;
}

export interface ParamDefinition {
  key: string;
  label: string;
  min: number;
  max: number;
  step: number;
  defaultValue: number;
  unit?: string;
}

export interface Segment {
  id: string;
  presetId: string;
  number: string; // e.g. "01"
  name: string;
  formatOverride: StageFormat | 'inherit';
  ruleMode: 'builder' | 'coded';
  codedRuleId: string;
  ruleBlocks: RuleBlock[];
  ruleText: string;
  questionText: string;
  highlightWords: string; // space/comma separated words painted in highlightColor
  endCardText: string;
  counter: CounterConfig;
  endConditions: EndCondition[];
  scene: SceneData;
  physics: PhysicsSettings;
  visual: VisualStyle;
  params: Record<string, number>;
  estimatedDuration: number;
  /** Optional user/AI-pasted JavaScript Coded Rule module (used when codedRuleId === 'custom-script') */
  customCode?: string;
  /** Optional custom slider definitions exposed by a pasted JS Coded Rule */
  customParamDefs?: ParamDefinition[];
}

export interface PublishingState {
  titleTemplate: string;
  benefitText: string;
  altTitles: [string, string, string];
  hashtags: string;
  checklist: {
    thumbnailDone: boolean;
    musicAdded: boolean;
    formatCorrect: boolean;
  };
}

export interface ProjectState {
  version: number;
  name: string;
  activeFormat: StageFormat;
  customWidth: number;
  customHeight: number;
  template: TemplateConfig;
  layouts: Record<string, LayoutPreset>;
  activeLayoutId: string;
  segments: Segment[];
  activeSegmentIndex: number;
  audio: AudioConfig;
  publishing: PublishingState;
  userPresets: Segment[];
}

export type SidebarTab =
  | 'scene'
  | 'rule'
  | 'code'
  | 'segment'
  | 'playlist'
  | 'audio'
  | 'record'
  | 'publish'
  | 'project';

export type EditTool =
  | 'select'
  | 'add_ball'
  | 'add_box'
  | 'add_polygon'
  | 'add_plank'
  | 'add_capsule'
  | 'draw_wall'
  | 'draw_polygon'
  | 'erase_wall';

export interface SimTelemetry {
  fps: number;
  objectCount: number;
  counterValue: number;
  counterFormatted: string;
  counterLabel: string;
  elapsed: number;
  arenaFilledPct: number;
  paintClearedPct: number;
  qualityLevel: 'full' | 'no-shadows' | 'no-gradients' | 'minimal';
  capReached: boolean;
  finished: boolean;
  escapedCount: number;
  lastMusicNote?: { note: string; freq: number; step: number };
}
