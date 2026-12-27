/**
 * SIM STUDIO UNLIMITED — Sections 2, 3, 4, 5, 8, 11, 13
 * Deterministic Fixed-Timestep Matter.js Physics Core + Visual Rule Builder Engine
 * + All 12 Behaviour Props + Paint Layer + Custom Canvas 2D Renderer + Thumbnail Generator.
 */

import Matter from 'matter-js';
import type {
  BehaviourProp,
  LayoutPreset,
  PrimitiveType,
  RuleBlock,
  Segment,
  SimTelemetry,
  StageFormat,
  TemplateConfig,
} from '../types/studio';
import type { ActionSoundKind, StudioAudioEngine } from './audioEngine';
import {
  getCodedRuleById,
  type CodedCollisionEvent,
  type CodedRuleAPI,
  type CodedRuleModule,
  type SimBodyMeta,
  type SpawnOptions,
} from './codedRules';
import { compileCodedRuleScript } from './codeBlueprint';
import {
  computeLiveCounter,
  computeStageLayout,
  evaluateEndConditions,
  resolvePaletteColor,
  type ComputedStageLayout,
  type LiveSimulationStats,
} from './pureLogic';

const FIXED_DT = 1 / 60;

export interface SimulationCallbacks {
  onTelemetry?: (t: SimTelemetry) => void;
  onSegmentFinished?: () => void;
  onRuntimeError?: (error: string | null) => void;
}

interface PropRuntime {
  prop: BehaviourProp;
  angle: number;
  phase: number;
  spawnAcc: number;
  body?: Matter.Body;
}

export class SimulationEngine {
  private engine: Matter.Engine;
  private world: Matter.World;
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private audio: StudioAudioEngine;
  private callbacks: SimulationCallbacks;

  private segment: Segment;
  private template: TemplateConfig;
  private format: StageFormat;
  private customW: number;
  private customH: number;
  private layoutOverride?: LayoutPreset;
  public layout: ComputedStageLayout;

  private metaMap = new Map<number, SimBodyMeta>();
  private arenaBodies: Matter.Body[] = [];
  private wallBodies: Matter.Body[] = [];
  private propRuntimes: PropRuntime[] = [];
  private dynamicBodies: Matter.Body[] = [];

  private variables: Record<string, number> = {};
  private eventCounts: Record<string, number> = {};
  private ruleTimers = new Map<string, number>();
  private ruleFiredOnce = new Set<string>();
  private ruleCollisionCounters = new Map<string, number>();
  private ruleRateBucket = new Map<string, { sec: number; count: number }>();
  private totalCollisions = 0;

  private activeCodedRule: CodedRuleModule | null = null;
  private customDrawFn: ((ctx: CanvasRenderingContext2D) => void) | null = null;

  // Paint layer offscreen canvas for Eraser mechanics
  private paintCanvas: HTMLCanvasElement;
  private paintCtx: CanvasRenderingContext2D;
  private paintTotalPixels = 1;
  private paintClearedPct = 0;
  private lastPaintMeasureAt = 0;
  private paintDirty = false;

  // Runtime timing & quality scaling
  public isRunning = false;
  public cleanStage = false;
  public elapsed = 0;
  public finished = false;
  public escapedCount = 0;
  private slowMoScale = 1;
  private slowMoUntil = 0;
  private shakeTimer = 0;
  private shakeMagnitude = 0;
  private flashAlpha = 0;
  private arenaRotationAngle = 0;
  private activeWallThickness = 0.045;
  private colorIndex = 0;

  // Performance & quality monitoring
  private rafId: number | null = null;
  private lastRafTime = 0;
  private accumulator = 0;
  private fpsSamples: number[] = [];
  private currentFps = 60;
  private lowFpsSeconds = 0;
  private qualityLevel: SimTelemetry['qualityLevel'] = 'full';
  private lastTelemetryAt = 0;
  private idCounter = 1;
  private beforeSnapshotUrl: string | null = null;
  private needsRender = true;

  // Edit mode selection / preview
  public selectedEntityId: string | null = null;
  public draftPolyline: { rx: number; ry: number }[] = [];

  constructor(
    canvas: HTMLCanvasElement,
    audio: StudioAudioEngine,
    segment: Segment,
    template: TemplateConfig,
    format: StageFormat,
    customW: number,
    customH: number,
    layoutOverride: LayoutPreset | undefined,
    callbacks: SimulationCallbacks = {}
  ) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D context unavailable');
    this.ctx = ctx;
    this.audio = audio;
    this.callbacks = callbacks;

    this.segment = structuredClone(segment);
    this.template = structuredClone(template);
    this.format = format;
    this.customW = customW;
    this.customH = customH;
    this.layoutOverride = layoutOverride ? structuredClone(layoutOverride) : undefined;
    this.layout = computeStageLayout(format, customW, customH, layoutOverride);

    this.paintCanvas = document.createElement('canvas');
    this.paintCanvas.width = 256;
    this.paintCanvas.height = 256;
    this.paintCtx = this.paintCanvas.getContext('2d', { willReadFrequently: true })!;

    this.engine = Matter.Engine.create({
      enableSleeping: false,
      positionIterations: 8,
      velocityIterations: 6,
    });
    this.world = this.engine.world;
    this.bindCollisions();
    this.syncCanvasSize();
    this.resetSimulation();
  }

  public destroy(): void {
    this.stopLoop();
    Matter.Events.off(this.engine, 'collisionStart');
    Matter.World.clear(this.world, false);
    Matter.Engine.clear(this.engine);
  }

  public startLoop(): void {
    if (this.rafId !== null) return;
    this.lastRafTime = performance.now();
    const loop = (now: number) => {
      const rawDt = Math.min(0.05, Math.max(0.004, (now - this.lastRafTime) / 1000));
      this.lastRafTime = now;

      if (this.isRunning && !this.finished) {
        const instFps = Math.min(120, 1 / rawDt);
        this.fpsSamples.push(instFps);
        if (this.fpsSamples.length > 20) this.fpsSamples.shift();
        this.currentFps = this.fpsSamples.reduce((a, b) => a + b, 0) / this.fpsSamples.length;

        // Section 13: Auto quality scaler if FPS < 50 for 2 seconds (never drop physics steps!)
        if (this.segment.physics.qualityMode === 'auto') {
          if (this.currentFps < 50) {
            this.lowFpsSeconds += rawDt;
            if (this.lowFpsSeconds >= 2) {
              this.stepDownQuality();
              this.lowFpsSeconds = 0;
            }
          } else {
            this.lowFpsSeconds = Math.max(0, this.lowFpsSeconds - rawDt * 0.5);
          }
        } else if (this.segment.physics.qualityMode === 'performance') {
          this.qualityLevel = 'minimal';
        } else if (this.segment.physics.qualityMode === 'full') {
          this.qualityLevel = 'full';
        }

        const effScale =
          this.segment.physics.timeScale *
          (this.elapsed < this.slowMoUntil ? this.slowMoScale : 1);
        this.accumulator += rawDt * Math.max(0.1, Math.min(3, effScale));
        let steps = 0;
        while (this.accumulator >= FIXED_DT && steps < 4) {
          this.stepPhysics(FIXED_DT);
          this.accumulator -= FIXED_DT;
          steps++;
        }
        if (steps >= 4) this.accumulator = 0;

        this.render();
        this.audio.flushFrameBlips();
        this.needsRender = false;

        if (now - this.lastTelemetryAt > 90) {
          this.lastTelemetryAt = now;
          this.emitTelemetry();
        }
      } else if (this.needsRender) {
        this.render();
        this.needsRender = false;
      }

      this.rafId = requestAnimationFrame(loop);
    };
    this.rafId = requestAnimationFrame(loop);
  }

  public stopLoop(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  private stepDownQuality(): void {
    if (this.qualityLevel === 'full') this.qualityLevel = 'no-shadows';
    else if (this.qualityLevel === 'no-shadows') this.qualityLevel = 'no-gradients';
    else if (this.qualityLevel === 'no-gradients') this.qualityLevel = 'minimal';
  }

  public setPlaying(playing: boolean): void {
    if (playing) {
      this.audio.ensureContext();
      if (this.finished) {
        this.resetSimulation();
      }
      this.audio.startBgMusic();
    } else {
      this.audio.stopBgMusic();
    }
    this.isRunning = playing;
    this.emitTelemetry();
  }

  public setCleanStage(clean: boolean): void {
    this.cleanStage = clean;
    this.render();
  }

  /**
   * Format-independent re-layout (Section 1 & 2):
   * Switching 16:9 ↔ 9:16 re-layouts the same live scene — never rebuilds or loses bodies!
   */
  public updateFormatAndLayout(
    format: StageFormat,
    customW: number,
    customH: number,
    layoutOverride?: LayoutPreset
  ): void {
    const prevLayout = this.layout;
    this.format = format;
    this.customW = customW;
    this.customH = customH;
    this.layoutOverride = layoutOverride ? structuredClone(layoutOverride) : undefined;
    this.layout = computeStageLayout(format, customW, customH, layoutOverride);
    this.syncCanvasSize();

    // Transform live dynamic bodies proportionally from old arena space into new arena space
    const scaleRatio = this.layout.arenaRadius / Math.max(1, prevLayout.arenaRadius);
    for (const b of this.dynamicBodies) {
      const rx = (b.position.x - prevLayout.arenaCenterX) / prevLayout.arenaRadius;
      const ry = (b.position.y - prevLayout.arenaCenterY) / prevLayout.arenaRadius;
      Matter.Body.setPosition(b, {
        x: this.layout.arenaCenterX + rx * this.layout.arenaRadius,
        y: this.layout.arenaCenterY + ry * this.layout.arenaRadius,
      });
      if (Math.abs(scaleRatio - 1) > 0.005) {
        Matter.Body.scale(b, scaleRatio, scaleRatio);
        const m = this.metaMap.get(b.id);
        if (m) {
          m.radius *= scaleRatio;
          if (m.width) m.width *= scaleRatio;
          if (m.height) m.height *= scaleRatio;
          m.trail = m.trail.map((pt) => ({
            x: this.layout.arenaCenterX + ((pt.x - prevLayout.arenaCenterX) / prevLayout.arenaRadius) * this.layout.arenaRadius,
            y: this.layout.arenaCenterY + ((pt.y - prevLayout.arenaCenterY) / prevLayout.arenaRadius) * this.layout.arenaRadius,
          }));
        }
      }
    }

    // Rebuild static arena walls & freehand walls at the new coordinates
    this.rebuildArenaWalls();
    this.rebuildFreehandWalls();
    this.rebuildPropsStatic();
    this.render();
    this.emitTelemetry();
  }

  public updateTemplate(template: TemplateConfig): void {
    this.template = structuredClone(template);
    this.render();
  }

  public updateSegmentLive(segment: Segment, shouldReset = false): void {
    const prevRuleKey = `${this.segment.id}:${this.segment.ruleMode}:${this.segment.codedRuleId}`;
    const nextRuleKey = `${segment.id}:${segment.ruleMode}:${segment.codedRuleId}`;
    const customCodeChanged = this.segment.customCode !== segment.customCode;
    const arenaChanged =
      JSON.stringify(this.segment.scene.arena) !== JSON.stringify(segment.scene.arena);
    const wallsChanged =
      JSON.stringify(this.segment.scene.walls) !== JSON.stringify(segment.scene.walls);
    const propsChanged =
      JSON.stringify(this.segment.scene.props) !== JSON.stringify(segment.scene.props);

    this.segment = structuredClone(segment);
    this.engine.gravity.x = this.segment.physics.gravityX;
    this.engine.gravity.y = this.segment.physics.gravityY;

    if (shouldReset || prevRuleKey !== nextRuleKey || customCodeChanged) {
      this.resetSimulation();
      return;
    }

    if (arenaChanged) {
      this.activeWallThickness = this.segment.scene.arena.wallThickness;
      this.rebuildArenaWalls();
    }
    if (wallsChanged) {
      this.rebuildFreehandWalls();
    }
    if (propsChanged) {
      this.rebuildPropsStatic();
    }
    this.render();
    this.emitTelemetry();
  }

  public syncCanvasSize(): void {
    if (
      this.canvas.width !== this.layout.width ||
      this.canvas.height !== this.layout.height
    ) {
      this.canvas.width = this.layout.width;
      this.canvas.height = this.layout.height;
    }
  }

  public resetSimulation(): void {
    Matter.World.clear(this.world, false);
    this.metaMap.clear();
    this.arenaBodies = [];
    this.wallBodies = [];
    this.propRuntimes = [];
    this.dynamicBodies = [];
    this.variables = {};
    this.eventCounts = {};
    this.ruleTimers.clear();
    this.ruleFiredOnce.clear();
    this.ruleCollisionCounters.clear();
    this.ruleRateBucket.clear();
    this.totalCollisions = 0;
    this.elapsed = 0;
    this.finished = false;
    this.escapedCount = 0;
    this.slowMoScale = 1;
    this.slowMoUntil = 0;
    this.shakeTimer = 0;
    this.flashAlpha = 0;
    this.arenaRotationAngle = 0;
    this.activeWallThickness = this.segment.scene.arena.wallThickness;
    this.colorIndex = 0;
    this.customDrawFn = null;
    this.lowFpsSeconds = 0;
    this.qualityLevel =
      this.segment.physics.qualityMode === 'performance' ? 'minimal' : 'full';
    this.audio.resetSequence();

    this.engine.gravity.x = this.segment.physics.gravityX;
    this.engine.gravity.y = this.segment.physics.gravityY;

    this.rebuildArenaWalls();
    this.rebuildFreehandWalls();
    this.rebuildPropsStatic();
    this.initPaintLayer();

    // Spawn user-placed scene objects
    for (const obj of this.segment.scene.objects) {
      this.spawnObjectInternal({
        x: this.layout.arenaCenterX + obj.rx * this.layout.arenaRadius,
        y: this.layout.arenaCenterY + obj.ry * this.layout.arenaRadius,
        radius: Math.max(4, obj.radius * this.layout.arenaRadius),
        width: obj.width ? obj.width * this.layout.arenaRadius : undefined,
        height: obj.height ? obj.height * this.layout.arenaRadius : undefined,
        type: obj.type,
        sides: obj.sides ?? 5,
        color: obj.color,
        vx: obj.vx,
        vy: obj.vy,
        restitution: obj.restitution,
        friction: obj.friction,
        density: obj.density,
        isStatic: obj.isStatic,
        name: obj.name,
        tier: obj.tier ?? 0,
        team: obj.team ?? 0,
      }, obj.id);
    }

    // Run Coded Rule setup if in coded mode (supports built-in REGISTRY and pasted AI custom-script)
    this.callbacks.onRuntimeError?.(null);
    if (this.segment.ruleMode === 'coded') {
      let mod: CodedRuleModule | null = null;
      if (this.segment.codedRuleId === 'custom-script' && this.segment.customCode) {
        const compiled = compileCodedRuleScript(this.segment.customCode);
        if (compiled.ok) {
          mod = compiled.module;
        } else {
          this.callbacks.onRuntimeError?.(compiled.error);
        }
      } else {
        mod = getCodedRuleById(this.segment.codedRuleId) ?? null;
      }
      this.activeCodedRule = mod;
      if (this.activeCodedRule) {
        try {
          this.activeCodedRule.setup(this.world, this.segment.params, this.createCodedAPI());
        } catch (err) {
          this.callbacks.onRuntimeError?.(
            `Rule setup() error: ${err instanceof Error ? err.message : String(err)}`
          );
          this.activeCodedRule = null;
        }
      }
    } else {
      this.activeCodedRule = null;
    }

    this.render();
    // Capture clean "Before" frame for Thumbnail Studio
    try {
      this.beforeSnapshotUrl = this.canvas.toDataURL('image/png');
    } catch {
      this.beforeSnapshotUrl = null;
    }
    this.emitTelemetry();
  }

  public getBeforeSnapshotUrl(): string | null {
    return this.beforeSnapshotUrl;
  }

  public captureBeforeSnapshot(): string | null {
    this.render();
    try {
      this.beforeSnapshotUrl = this.canvas.toDataURL('image/png');
      return this.beforeSnapshotUrl;
    } catch {
      return null;
    }
  }

  /** Fast headless deterministic step for automated acceptance verification */
  public stepHeadless(seconds: number): SimTelemetry {
    const totalSteps = Math.max(1, Math.round(seconds / FIXED_DT));
    for (let i = 0; i < totalSteps && !this.finished; i++) {
      this.stepPhysics(FIXED_DT);
      this.audio.flushFrameBlips();
    }
    this.render();
    return this.getTelemetry();
  }

  private initPaintLayer(): void {
    const p = this.segment.scene.paintLayer;
    const size = 256;
    this.paintCtx.clearRect(0, 0, size, size);
    this.paintClearedPct = 0;
    this.paintDirty = false;
    if (!p.enabled) {
      this.paintTotalPixels = 1;
      return;
    }
    this.paintCtx.save();
    this.paintCtx.fillStyle = p.color;
    if (p.shape === 'square') {
      this.paintCtx.fillRect(16, 16, size - 32, size - 32);
    } else {
      this.paintCtx.beginPath();
      this.paintCtx.arc(size / 2, size / 2, size / 2 - 6, 0, Math.PI * 2);
      this.paintCtx.fill();
    }
    this.paintCtx.restore();

    const data = this.paintCtx.getImageData(0, 0, size, size).data;
    let filled = 0;
    for (let i = 3; i < data.length; i += 4) {
      if (data[i] > 20) filled++;
    }
    this.paintTotalPixels = Math.max(1, filled);
  }

  private wipePaintAt(worldX: number, worldY: number, radiusWorld: number): void {
    if (!this.segment.scene.paintLayer.enabled) return;
    const size = this.paintCanvas.width;
    const r = this.layout.arenaRadius;
    const nx = (worldX - this.layout.arenaCenterX) / r; // -1..1
    const ny = (worldY - this.layout.arenaCenterY) / r;
    const px = (nx * 0.5 + 0.5) * size;
    const py = (ny * 0.5 + 0.5) * size;
    const pr = (radiusWorld / (r * 2)) * size * (this.segment.scene.paintLayer.brushFactor || 1.08);

    this.paintCtx.save();
    this.paintCtx.globalCompositeOperation = 'destination-out';
    this.paintCtx.beginPath();
    this.paintCtx.arc(px, py, Math.max(2, pr), 0, Math.PI * 2);
    this.paintCtx.fill();
    this.paintCtx.restore();
    this.paintDirty = true;
  }

  private measurePaintCleared(force = false): void {
    if (!this.segment.scene.paintLayer.enabled || (!this.paintDirty && !force)) return;
    if (!force && this.elapsed - this.lastPaintMeasureAt < 0.12) return;
    this.lastPaintMeasureAt = this.elapsed;
    this.paintDirty = false;
    const size = this.paintCanvas.width;
    const data = this.paintCtx.getImageData(0, 0, size, size).data;
    let remaining = 0;
    for (let i = 3; i < data.length; i += 4) {
      if (data[i] > 20) remaining++;
    }
    const pct = Math.min(100, Math.max(0, ((this.paintTotalPixels - remaining) / this.paintTotalPixels) * 100));
    // Monotonically non-decreasing as paint is only wiped, never restored
    if (pct > this.paintClearedPct) {
      this.paintClearedPct = pct;
    }
  }

  private rebuildArenaWalls(): void {
    for (const b of this.arenaBodies) {
      Matter.World.remove(this.world, b);
      this.metaMap.delete(b.id);
    }
    this.arenaBodies = [];

    const arena = this.segment.scene.arena;
    const cx = this.layout.arenaCenterX;
    const cy = this.layout.arenaCenterY;
    const R = this.layout.arenaRadius;
    // Thick static wall bodies outward from inner radius so no tunnelling occurs even at 3000 objects
    const visualThick = Math.max(6, R * this.activeWallThickness);
    const physicsThick = Math.max(visualThick, 56);
    const innerR = Math.max(30, R - visualThick * 0.5);

    const addWallSeg = (x1: number, y1: number, x2: number, y2: number) => {
      const mx = (x1 + x2) * 0.5;
      const my = (y1 + y2) * 0.5;
      const len = Math.hypot(x2 - x1, y2 - y1) + 12;
      const ang = Math.atan2(y2 - y1, x2 - x1);
      // Push thick body slightly outward from center so inner edge aligns exactly with innerR
      const nx = Math.cos(ang + Math.PI / 2);
      const ny = Math.sin(ang + Math.PI / 2);
      const dotOut = (mx - cx) * nx + (my - cy) * ny >= 0 ? 1 : -1;
      const ox = mx + nx * dotOut * (physicsThick * 0.5);
      const oy = my + ny * dotOut * (physicsThick * 0.5);

      const seg = Matter.Bodies.rectangle(ox, oy, len, physicsThick, {
        isStatic: true,
        angle: ang,
        restitution: 0.98,
        friction: 0.01,
        label: 'ARENA_WALL',
      });
      this.arenaBodies.push(seg);
      this.metaMap.set(seg.id, {
        id: `arena-${seg.id}`,
        name: 'ARENA_WALL',
        kind: 'arena',
        shapeType: 'arena',
        color: arena.wallColor,
        radius: visualThick,
        bornAt: 0,
        lastActionAt: 0,
        tier: 0,
        team: 0,
        trail: [],
      });
      Matter.World.add(this.world, seg);
    };

    const gapRad = (arena.gapSizeDeg * Math.PI) / 180;
    const gapCenter = ((arena.gapAngleDeg * Math.PI) / 180 + this.arenaRotationAngle) % (Math.PI * 2);
    const isInGap = (angle: number) => {
      if (gapRad <= 0.01) return false;
      let diff = ((angle - gapCenter + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
      return Math.abs(diff) < gapRad * 0.5;
    };

    if (arena.shape === 'circle' || arena.shape === 'ellipse') {
      const segs = 48;
      const ryScale = arena.shape === 'ellipse' ? 0.78 : 1.0;
      for (let i = 0; i < segs; i++) {
        const a1 = (i / segs) * Math.PI * 2 + this.arenaRotationAngle;
        const a2 = ((i + 1) / segs) * Math.PI * 2 + this.arenaRotationAngle;
        const midA = (a1 + a2) * 0.5;
        if (isInGap(midA)) continue;
        addWallSeg(
          cx + Math.cos(a1) * innerR,
          cy + Math.sin(a1) * innerR * ryScale,
          cx + Math.cos(a2) * innerR,
          cy + Math.sin(a2) * innerR * ryScale
        );
      }
    } else if (arena.shape === 'u-container') {
      const halfW = innerR * 0.85;
      const halfH = innerR * 0.88;
      // Left, bottom, right (open top) + slight funnel shoulders
      addWallSeg(cx - halfW, cy - halfH, cx - halfW, cy + halfH);
      addWallSeg(cx - halfW, cy + halfH, cx + halfW, cy + halfH);
      addWallSeg(cx + halfW, cy + halfH, cx + halfW, cy - halfH);
      // Top cap only if containmentGuard is true so nothing flies out top
      addWallSeg(cx - halfW, cy - halfH - 12, cx - halfW * 0.35, cy - halfH - 12);
      addWallSeg(cx + halfW * 0.35, cy - halfH - 12, cx + halfW, cy - halfH - 12);
    } else {
      const sides =
        arena.shape === 'triangle'
          ? 3
          : arena.shape === 'square'
          ? 4
          : arena.shape === 'hexagon'
          ? 6
          : Math.max(3, Math.min(12, arena.sides || 5));
      const offset = sides === 4 ? Math.PI / 4 : -Math.PI / 2;
      for (let i = 0; i < sides; i++) {
        const a1 = (i / sides) * Math.PI * 2 + offset + this.arenaRotationAngle;
        const a2 = ((i + 1) / sides) * Math.PI * 2 + offset + this.arenaRotationAngle;
        const midA = (a1 + a2) * 0.5;
        if (isInGap(midA)) continue;
        addWallSeg(
          cx + Math.cos(a1) * innerR,
          cy + Math.sin(a1) * innerR,
          cx + Math.cos(a2) * innerR,
          cy + Math.sin(a2) * innerR
        );
      }
    }
  }

  private rebuildFreehandWalls(): void {
    for (const b of this.wallBodies) {
      Matter.World.remove(this.world, b);
      this.metaMap.delete(b.id);
    }
    this.wallBodies = [];

    const cx = this.layout.arenaCenterX;
    const cy = this.layout.arenaCenterY;
    const R = this.layout.arenaRadius;

    for (const wall of this.segment.scene.walls) {
      for (let i = 0; i < wall.points.length - 1; i++) {
        const p1 = wall.points[i];
        const p2 = wall.points[i + 1];
        const x1 = cx + p1.rx * R;
        const y1 = cy + p1.ry * R;
        const x2 = cx + p2.rx * R;
        const y2 = cy + p2.ry * R;
        const len = Math.hypot(x2 - x1, y2 - y1);
        if (len < 2) continue;
        const ang = Math.atan2(y2 - y1, x2 - x1);
        const thick = Math.max(6, wall.thickness * R);
        const body = Matter.Bodies.rectangle((x1 + x2) / 2, (y1 + y2) / 2, len + 2, thick, {
          isStatic: true,
          angle: ang,
          restitution: 0.9,
          friction: 0.02,
          label: wall.name,
        });
        this.wallBodies.push(body);
        this.metaMap.set(body.id, {
          id: wall.id,
          name: wall.name,
          kind: 'wall',
          shapeType: 'arena',
          color: wall.color,
          radius: thick,
          bornAt: 0,
          lastActionAt: 0,
          tier: 0,
          team: 0,
          trail: [],
        });
        Matter.World.add(this.world, body);
      }
    }
  }

  private rebuildPropsStatic(): void {
    for (const pr of this.propRuntimes) {
      if (pr.body) {
        Matter.World.remove(this.world, pr.body);
        this.metaMap.delete(pr.body.id);
      }
    }
    this.propRuntimes = [];

    const cx = this.layout.arenaCenterX;
    const cy = this.layout.arenaCenterY;
    const R = this.layout.arenaRadius;

    for (const prop of this.segment.scene.props) {
      const px = cx + prop.rx * R;
      const py = cy + prop.ry * R;
      let body: Matter.Body | undefined;
      if (prop.type === 'spinner') {
        body = Matter.Bodies.rectangle(px, py, prop.size * R * 1.8, Math.max(10, R * 0.045), {
          isStatic: true,
          angle: prop.angle,
          restitution: 0.9,
          label: prop.name,
        });
        this.metaMap.set(body.id, {
          id: prop.id,
          name: prop.name,
          kind: 'prop',
          shapeType: 'prop',
          color: prop.color,
          radius: prop.size * R,
          bornAt: 0,
          lastActionAt: 0,
          tier: 0,
          team: 0,
          trail: [],
        });
        Matter.World.add(this.world, body);
      }
      this.propRuntimes.push({
        prop,
        angle: prop.angle,
        phase: 0,
        spawnAcc: 0,
        body,
      });
    }
  }

  private spawnObjectInternal(opts: SpawnOptions, fixedId?: string): Matter.Body | null {
    if (this.dynamicBodies.length >= this.segment.physics.objectCap) {
      return null;
    }
    const r = Math.max(3, opts.radius ?? this.layout.arenaRadius * 0.06);
    const type: PrimitiveType = opts.type ?? 'ball';
    const common: Matter.IChamferableBodyDefinition = {
      isStatic: opts.isStatic ?? false,
      restitution: opts.restitution ?? this.segment.physics.defaultRestitution,
      friction: opts.friction ?? this.segment.physics.defaultFriction,
      frictionAir: opts.frictionAir ?? this.segment.physics.airFriction,
      density: opts.density ?? 0.002,
      label: opts.name ?? type.toUpperCase(),
    };

    let body: Matter.Body;
    let width = opts.width ?? r * 2;
    let height = opts.height ?? r * 2;
    let sides = opts.sides ?? 5;

    if (type === 'box') {
      body = Matter.Bodies.rectangle(opts.x, opts.y, width, height, common);
    } else if (type === 'plank') {
      width = opts.width ?? r * 4.5;
      height = opts.height ?? Math.max(8, r * 0.7);
      body = Matter.Bodies.rectangle(opts.x, opts.y, width, height, common);
    } else if (type === 'capsule') {
      width = opts.width ?? r * 2.6;
      height = opts.height ?? r * 1.2;
      body = Matter.Bodies.rectangle(opts.x, opts.y, width, height, {
        ...common,
        chamfer: { radius: height * 0.45 },
      });
    } else if (type === 'polygon') {
      sides = Math.max(3, Math.min(36, Math.round(sides)));
      body = Matter.Bodies.polygon(opts.x, opts.y, sides, r, common);
    } else {
      body = Matter.Bodies.circle(opts.x, opts.y, r, common);
    }

    if (!opts.isStatic && (opts.vx || opts.vy)) {
      Matter.Body.setVelocity(body, { x: opts.vx ?? 0, y: opts.vy ?? 0 });
    }

    const color =
      opts.color ??
      resolvePaletteColor(
        this.segment.visual.paletteId,
        this.segment.visual.customColors,
        this.segment.visual.colorAssignment,
        this.segment.visual.fixedColor,
        this.colorIndex++,
        opts.tier ?? 0,
        this.elapsed
      );

    this.metaMap.set(body.id, {
      id: fixedId ?? `dyn-${this.idCounter++}`,
      name: opts.name ?? type.toUpperCase(),
      kind: 'dynamic',
      shapeType: type,
      color,
      radius: r,
      width,
      height,
      sides,
      bornAt: this.elapsed,
      lastActionAt: -10,
      tier: opts.tier ?? 0,
      team: opts.team ?? 0,
      isEraser: opts.isEraser,
      isCollector: opts.isCollector,
      isSnakeHead: opts.isSnakeHead,
      trail: [],
      maxTrailLength: opts.maxTrailLength,
      permanentTrail: opts.permanentTrail,
    });

    this.dynamicBodies.push(body);
    Matter.World.add(this.world, body);
    return body;
  }

  private removeBodyInternal(body: Matter.Body): void {
    const idx = this.dynamicBodies.indexOf(body);
    if (idx !== -1) this.dynamicBodies.splice(idx, 1);
    this.metaMap.delete(body.id);
    Matter.World.remove(this.world, body);
  }

  private resizeBodyInternal(body: Matter.Body, newRadius: number): void {
    const m = this.metaMap.get(body.id);
    if (!m || m.radius <= 0.1) return;
    const clamped = Math.max(3, Math.min(this.layout.arenaRadius * 0.94, newRadius));
    const factor = clamped / m.radius;
    if (Math.abs(factor - 1) < 0.001) return;
    Matter.Body.scale(body, factor, factor);
    m.radius = clamped;
    if (m.width) m.width *= factor;
    if (m.height) m.height *= factor;
  }

  private setBodySidesInternal(body: Matter.Body, nextSides: number): void {
    const m = this.metaMap.get(body.id);
    if (!m) return;
    const clamped = Math.max(3, Math.min(48, Math.round(nextSides)));
    const pos = { ...body.position };
    const vel = { ...body.velocity };
    const ang = body.angle;
    const color = m.color;
    const radius = m.radius;
    const lastActionAt = m.lastActionAt;
    const name = m.name;

    this.removeBodyInternal(body);
    const replacement = this.spawnObjectInternal({
      x: pos.x,
      y: pos.y,
      radius,
      type: clamped >= 32 ? 'ball' : 'polygon',
      sides: clamped,
      vx: vel.x,
      vy: vel.y,
      restitution: 1.0,
      friction: 0,
      frictionAir: 0,
      color,
      name,
    });
    if (replacement) {
      Matter.Body.setAngle(replacement, ang);
      const nm = this.metaMap.get(replacement.id);
      if (nm) {
        nm.sides = clamped;
        nm.lastActionAt = lastActionAt;
      }
    }
  }

  private bindCollisions(): void {
    Matter.Events.on(this.engine, 'collisionStart', (event) => {
      for (const pair of event.pairs) {
        const bodyA = pair.bodyA;
        const bodyB = pair.bodyB;
        const metaA = this.metaMap.get(bodyA.id);
        const metaB = this.metaMap.get(bodyB.id);
        const dvx = bodyA.velocity.x - bodyB.velocity.x;
        const dvy = bodyA.velocity.y - bodyB.velocity.y;
        const impactSpeed = Math.hypot(dvx, dvy);
        const pos = pair.collision.supports[0] ?? {
          x: (bodyA.position.x + bodyB.position.x) * 0.5,
          y: (bodyA.position.y + bodyB.position.y) * 0.5,
        };

        this.totalCollisions++;

        // Audio collision blip
        if (impactSpeed > 0.65) {
          const dynMeta = metaA?.kind === 'dynamic' ? metaA : metaB;
          const sizeRatio = dynMeta ? dynMeta.radius / Math.max(1, this.layout.arenaRadius * 0.25) : 0.5;
          this.audio.queueCollisionBlip(
            Math.min(1, impactSpeed / 12),
            this.dynamicBodies.length,
            sizeRatio
          );
          if (impactSpeed > 10 && this.segment.visual.impactFlashEnabled) {
            this.flashAlpha = Math.min(0.45, this.flashAlpha + 0.16);
          }
          if (impactSpeed > 11 && this.segment.visual.screenShakeEnabled) {
            this.shakeTimer = 0.12;
            this.shakeMagnitude = 12 * this.segment.visual.screenShakeIntensity;
          }
        }

        const codedEv: CodedCollisionEvent = {
          bodyA,
          bodyB,
          metaA,
          metaB,
          impactSpeed,
          position: pos,
        };

        if (this.segment.ruleMode === 'coded' && this.activeCodedRule?.onCollision) {
          try {
            this.activeCodedRule.onCollision(codedEv, this.createCodedAPI());
          } catch (err) {
            this.isRunning = false;
            this.callbacks.onRuntimeError?.(
              `Rule onCollision() error: ${err instanceof Error ? err.message : String(err)}`
            );
          }
        } else if (this.segment.ruleMode === 'builder') {
          this.evaluateCollisionRules(codedEv);
        }
      }
    });
  }

  private stepPhysics(dt: number): void {
    this.elapsed += dt;

    // Rotating arena support
    if (Math.abs(this.segment.scene.arena.rotationSpeed) > 0.001) {
      this.arenaRotationAngle += this.segment.scene.arena.rotationSpeed * dt;
      this.rebuildArenaWalls();
    }

    // Sub-stepping when object count or velocities are high (prevents tunnelling at 3000 objects!)
    const maxSpeed = this.dynamicBodies.reduce((mx, b) => {
      const s = Math.hypot(b.velocity.x, b.velocity.y);
      return s > mx ? s : mx;
    }, 0);
    const subSteps = this.dynamicBodies.length > 250 || maxSpeed > 14 ? 2 : 1;
    const subDtMs = (dt * 1000) / subSteps;

    for (let s = 0; s < subSteps; s++) {
      Matter.Engine.update(this.engine, subDtMs);
      if (this.segment.physics.containmentGuard) {
        this.enforceContainmentGuard();
      }
    }

    // Update trails & paint eraser wiping
    const globalTrail = this.segment.visual.trailsEnabled;
    const globalTrailLen = this.segment.visual.trailLength;
    for (const b of this.dynamicBodies) {
      const m = this.metaMap.get(b.id);
      if (!m) continue;
      if (m.isEraser) {
        this.wipePaintAt(b.position.x, b.position.y, m.radius);
      }
      if (globalTrail || m.isSnakeHead || m.maxTrailLength || m.permanentTrail) {
        const last = m.trail[m.trail.length - 1];
        if (!last || Math.hypot(last.x - b.position.x, last.y - b.position.y) >= 2.5) {
          m.trail.push({ x: b.position.x, y: b.position.y });
          const limit = m.permanentTrail || this.segment.visual.trailPermanent
            ? 2400
            : m.maxTrailLength ?? globalTrailLen;
          while (m.trail.length > limit) {
            m.trail.shift();
          }
        }
      }
    }

    this.measurePaintCleared();

    // Step Behaviour Props (all 12 props!)
    this.stepBehaviourProps(dt);

    // Execute Coded Rule tick OR Visual Builder per-step rules
    if (this.segment.ruleMode === 'coded' && this.activeCodedRule?.onTick) {
      try {
        this.activeCodedRule.onTick(this.createCodedAPI(), dt, this.segment.params);
      } catch (err) {
        this.isRunning = false;
        this.callbacks.onRuntimeError?.(
          `Rule onTick() error: ${err instanceof Error ? err.message : String(err)}`
        );
      }
    } else if (this.segment.ruleMode === 'builder') {
      this.evaluateTickRules(dt);
    }

    // Decay visual effects
    if (this.shakeTimer > 0) this.shakeTimer = Math.max(0, this.shakeTimer - dt);
    if (this.flashAlpha > 0) this.flashAlpha = Math.max(0, this.flashAlpha - dt * 1.8);

    // Evaluate End Conditions
    const stats = this.collectLiveStats();
    const counter = this.computeCounterFromStats(stats);
    let done = false;
    if (this.segment.ruleMode === 'coded' && this.activeCodedRule?.isFinished) {
      try {
        done = Boolean(this.activeCodedRule.isFinished(this.createCodedAPI(), this.segment.params));
      } catch (err) {
        this.isRunning = false;
        this.callbacks.onRuntimeError?.(
          `Rule isFinished() error: ${err instanceof Error ? err.message : String(err)}`
        );
      }
    }
    if (!done) {
      done = evaluateEndConditions(this.segment.endConditions, counter.raw, stats).finished;
    }

    if (done && !this.finished) {
      this.finished = true;
      this.measurePaintCleared(true);
      this.audio.playAction('resolve', 0.85);
      this.emitTelemetry();
      this.callbacks.onSegmentFinished?.();
    }
  }

  /** Section 3: Per-step containment guard returns any escaped object inside the arena */
  private enforceContainmentGuard(): void {
    const arena = this.segment.scene.arena;
    if (arena.gapSizeDeg > 1) return; // escape gap explicitly open
    const cx = this.layout.arenaCenterX;
    const cy = this.layout.arenaCenterY;
    const R = this.layout.arenaRadius;
    const wallT = Math.max(6, R * this.activeWallThickness);
    const maxInner = Math.max(20, R - wallT * 0.65);

    for (const b of this.dynamicBodies) {
      if (b.isStatic) continue;
      const m = this.metaMap.get(b.id);
      const r = m?.radius ?? 10;

      if (arena.shape === 'square' || arena.shape === 'u-container') {
        const halfW = arena.shape === 'u-container' ? maxInner * 0.84 : maxInner * 0.7;
        const halfH = arena.shape === 'u-container' ? maxInner * 0.86 : maxInner * 0.7;
        let nx = b.position.x;
        let ny = b.position.y;
        let vx = b.velocity.x;
        let vy = b.velocity.y;
        if (nx < cx - halfW + r) {
          nx = cx - halfW + r;
          vx = Math.abs(vx) * 0.85;
        } else if (nx > cx + halfW - r) {
          nx = cx + halfW - r;
          vx = -Math.abs(vx) * 0.85;
        }
        if (ny < cy - halfH + r) {
          ny = cy - halfH + r;
          vy = Math.abs(vy) * 0.85;
        } else if (ny > cy + halfH - r) {
          ny = cy + halfH - r;
          vy = -Math.abs(vy) * 0.85;
        }
        if (nx !== b.position.x || ny !== b.position.y) {
          Matter.Body.setPosition(b, { x: nx, y: ny });
          Matter.Body.setVelocity(b, { x: vx, y: vy });
        }
      } else {
        const ryScale = arena.shape === 'ellipse' ? 0.78 : 1.0;
        const dx = b.position.x - cx;
        const dy = (b.position.y - cy) / ryScale;
        const dist = Math.hypot(dx, dy);
        const allow = Math.max(8, maxInner - r);
        if (dist > allow && dist > 0.001) {
          const nx = dx / dist;
          const ny = dy / dist;
          Matter.Body.setPosition(b, {
            x: cx + nx * allow,
            y: cy + ny * allow * ryScale,
          });
          // Reflect outward radial velocity inward
          const dot = b.velocity.x * nx + b.velocity.y * ny;
          if (dot > 0) {
            Matter.Body.setVelocity(b, {
              x: b.velocity.x - 1.85 * dot * nx,
              y: b.velocity.y - 1.85 * dot * ny,
            });
          }
        }
      }
    }
  }

  private stepBehaviourProps(dt: number): void {
    const cx = this.layout.arenaCenterX;
    const cy = this.layout.arenaCenterY;
    const R = this.layout.arenaRadius;

    for (const pr of this.propRuntimes) {
      const p = pr.prop;
      const px = cx + p.rx * R;
      const py = cy + p.ry * R;
      const rad = p.size * R;

      if (p.type === 'blade' || p.type === 'spinner') {
        pr.angle += (p.speed ?? 2) * (p.direction ?? 1) * dt;
        if (pr.body) {
          Matter.Body.setAngle(pr.body, pr.angle);
        }
      }
      if (p.type === 'press' || p.type === 'chomper') {
        pr.phase += (dt / Math.max(0.4, p.period ?? 2.5)) * Math.PI * 2;
      }
      if (p.type === 'spawn_zone' && !this.isCapReached()) {
        pr.spawnAcc += dt * (p.spawnRate ?? 3);
        while (pr.spawnAcc >= 1 && !this.isCapReached()) {
          pr.spawnAcc -= 1;
          this.spawnObjectInternal({
            x: px + (Math.random() - 0.5) * rad * 0.5,
            y: py + (Math.random() - 0.5) * rad * 0.5,
            radius: Math.max(5, (p.spawnRadius ?? 0.05) * R),
            type: p.spawnType ?? 'ball',
            vx: (Math.random() - 0.5) * 3,
            vy: 2,
            name: 'SPAWNED',
          });
          this.audio.playAction('drop', 0.4);
        }
      }

      // Per-body interactions with props & zones
      for (const b of [...this.dynamicBodies]) {
        if (b.isStatic) continue;
        const m = this.metaMap.get(b.id);
        if (!m) continue;
        const dx = b.position.x - px;
        const dy = b.position.y - py;
        const dist = Math.hypot(dx, dy);

        if (p.type === 'magnet' && dist < rad * 2.2 && dist > 6) {
          const dir = p.attract === false ? 1 : -1;
          const f = ((p.strength ?? 1) * 0.0008 * b.mass) / Math.max(30, dist);
          b.force.x += (dx / dist) * dir * f * 60;
          b.force.y += (dy / dist) * dir * f * 60;
        } else if (p.type === 'fan' && dist < rad) {
          b.force.x += (p.forceX ?? 0) * 0.0005 * b.mass;
          b.force.y += (p.forceY ?? -1.5) * 0.0005 * b.mass;
        } else if (p.type === 'gravity_flip' && dist < rad) {
          b.force.y -= this.engine.gravity.y * 0.002 * b.mass;
        } else if (p.type === 'color_zone' && dist < rad) {
          if (m.color !== p.color) {
            m.color = p.color;
            this.firePropEventRule('prop_recolor', b, p.name);
          }
        } else if (p.type === 'kill_zone' && dist < rad) {
          this.removeBodyInternal(b);
          continue;
        } else if (p.type === 'portal' && dist < rad * 0.85 && this.elapsed - m.lastActionAt > 0.35) {
          const exitX = cx + (p.portalExitRx ?? -p.rx) * R;
          const exitY = cy + (p.portalExitRy ?? -p.ry) * R;
          Matter.Body.setPosition(b, { x: exitX, y: exitY });
          m.lastActionAt = this.elapsed;
          this.audio.playAction('chime', 0.55);
          this.firePropEventRule('prop_teleport', b, p.name);
        } else if (p.type === 'blade' && this.elapsed - m.lastActionAt > 0.45) {
          const x1 = px - Math.cos(pr.angle) * rad;
          const y1 = py - Math.sin(pr.angle) * rad;
          const x2 = px + Math.cos(pr.angle) * rad;
          const y2 = py + Math.sin(pr.angle) * rad;
          const ldx = x2 - x1;
          const ldy = y2 - y1;
          const t = Math.max(0, Math.min(1, ((b.position.x - x1) * ldx + (b.position.y - y1) * ldy) / Math.max(1, ldx * ldx + ldy * ldy)));
          const dLine = Math.hypot(b.position.x - (x1 + t * ldx), b.position.y - (y1 + t * ldy));
          if (dLine <= m.radius) {
            m.lastActionAt = this.elapsed;
            this.firePropEventRule('prop_cut', b, p.name);
          }
        } else if (p.type === 'chomper' && Math.sin(pr.phase) > 0 && dist < rad && this.elapsed - m.lastActionAt > 0.6) {
          m.lastActionAt = this.elapsed;
          this.firePropEventRule('prop_eat', b, p.name);
        } else if (p.type === 'press' && Math.sin(pr.phase) > 0.8 && dist < rad && this.elapsed - m.lastActionAt > 0.6) {
          m.lastActionAt = this.elapsed;
          this.firePropEventRule('prop_crush', b, p.name);
        } else if (p.type === 'sensor_zone' && dist < rad && this.elapsed - m.lastActionAt > 0.4) {
          m.lastActionAt = this.elapsed;
          this.firePropEventRule('zone_enter', b, p.name);
        }
      }
    }
  }

  // =========================================================================
  // SECTION 5 — VISUAL RULE BUILDER EVALUATOR (NO-CODE)
  // =========================================================================
  private matchesSubject(meta: SimBodyMeta | undefined, rule: RuleBlock): boolean {
    if (!meta || meta.kind !== 'dynamic') return false;
    switch (rule.trigger.subjectFilter) {
      case 'any':
        return true;
      case 'ball':
        return meta.shapeType === 'ball';
      case 'box':
        return meta.shapeType === 'box';
      case 'polygon':
        return meta.shapeType === 'polygon';
      case 'name':
        return meta.name.toLowerCase() === rule.trigger.subjectValue.trim().toLowerCase();
      case 'color':
        return meta.color.toLowerCase() === rule.trigger.subjectValue.trim().toLowerCase();
      default:
        return true;
    }
  }

  private evaluateCollisionRules(ev: CodedCollisionEvent): void {
    for (const rule of this.segment.ruleBlocks) {
      if (!rule.enabled) continue;
      const trig = rule.trigger.type;

      // Global every_n_collisions trigger
      if (trig === 'every_n_collisions') {
        const count = (this.ruleCollisionCounters.get(rule.id) ?? 0) + 1;
        this.ruleCollisionCounters.set(rule.id, count);
        if (count >= Math.max(1, Math.round(rule.trigger.threshold))) {
          this.ruleCollisionCounters.set(rule.id, 0);
          const subj = ev.metaA?.kind === 'dynamic' ? ev.bodyA : ev.bodyB;
          this.executeRuleAction(rule, subj, ev.bodyB);
        }
        continue;
      }

      // Check both orderings (A as subject, B as target, or vice versa)
      const pairs: [Matter.Body, SimBodyMeta | undefined, Matter.Body, SimBodyMeta | undefined][] = [
        [ev.bodyA, ev.metaA, ev.bodyB, ev.metaB],
        [ev.bodyB, ev.metaB, ev.bodyA, ev.metaA],
      ];

      for (const [subBody, subMeta, othBody, othMeta] of pairs) {
        if (!this.matchesSubject(subMeta, rule)) continue;
        if (subMeta && (this.elapsed - subMeta.lastActionAt) * 1000 < (rule.trigger.cooldownMs || 150)) {
          continue;
        }

        let matched = false;
        if (trig === 'collision_arena' && othMeta?.kind === 'arena') matched = true;
        else if (trig === 'collision_wall' && (othMeta?.kind === 'wall' || othMeta?.kind === 'arena')) matched = true;
        else if (
          trig === 'collision_prop' &&
          othMeta?.kind === 'prop' &&
          (!rule.trigger.targetName || othMeta.name.toLowerCase() === rule.trigger.targetName.toLowerCase())
        ) {
          matched = true;
        } else if (trig === 'collision_object' && othMeta?.kind === 'dynamic') {
          if (!rule.trigger.targetName || othMeta.name.toLowerCase() === rule.trigger.targetName.toLowerCase()) {
            matched = true;
          }
        } else if (
          trig === 'state_equal_touch' &&
          othMeta?.kind === 'dynamic' &&
          subMeta &&
          Math.abs(subMeta.radius - othMeta.radius) < 3
        ) {
          matched = true;
        } else if (trig === 'chance_collision') {
          matched = Math.random() * 100 <= rule.trigger.chancePct;
        }

        if (matched) {
          if (subMeta) subMeta.lastActionAt = this.elapsed;
          this.executeRuleAction(rule, subBody, othBody);
          break;
        }
      }
    }
  }

  private firePropEventRule(
    eventType: RuleBlock['trigger']['type'],
    body: Matter.Body,
    propName: string
  ): void {
    if (this.segment.ruleMode !== 'builder') return;
    const meta = this.metaMap.get(body.id);
    for (const rule of this.segment.ruleBlocks) {
      if (!rule.enabled || rule.trigger.type !== eventType) continue;
      if (!this.matchesSubject(meta, rule)) continue;
      if (rule.trigger.targetName && rule.trigger.targetName.toLowerCase() !== propName.toLowerCase()) {
        continue;
      }
      this.executeRuleAction(rule, body, undefined);
    }
  }

  private evaluateTickRules(dt: number): void {
    const cx = this.layout.arenaCenterX;
    const cy = this.layout.arenaCenterY;
    const R = this.layout.arenaRadius;

    for (const rule of this.segment.ruleBlocks) {
      if (!rule.enabled) continue;
      const trig = rule.trigger.type;

      if (trig === 'timer_interval') {
        const next = (this.ruleTimers.get(rule.id) ?? 0) + dt;
        const interval = Math.max(0.1, rule.trigger.threshold || 2);
        if (next >= interval) {
          this.ruleTimers.set(rule.id, 0);
          this.executeRuleAction(rule, this.dynamicBodies[0], undefined);
        } else {
          this.ruleTimers.set(rule.id, next);
        }
      } else if (trig === 'timer_once') {
        if (!this.ruleFiredOnce.has(rule.id) && this.elapsed >= (rule.trigger.threshold || 3)) {
          this.ruleFiredOnce.add(rule.id);
          this.executeRuleAction(rule, this.dynamicBodies[0], undefined);
        }
      } else if (trig === 'chance_second') {
        if (Math.random() < (rule.trigger.chancePct / 100) * dt) {
          this.executeRuleAction(rule, this.dynamicBodies[0], undefined);
        }
      } else if (trig === 'count_reaches') {
        if (!this.ruleFiredOnce.has(rule.id) && this.dynamicBodies.length >= rule.trigger.threshold) {
          this.ruleFiredOnce.add(rule.id);
          this.executeRuleAction(rule, this.dynamicBodies[0], undefined);
        }
      } else if (trig === 'escape_arena') {
        for (const b of [...this.dynamicBodies]) {
          const m = this.metaMap.get(b.id);
          if (!m || m.escaped || !this.matchesSubject(m, rule)) continue;
          if (Math.hypot(b.position.x - cx, b.position.y - cy) > R * 1.05) {
            m.escaped = true;
            this.escapedCount++;
            this.executeRuleAction(rule, b, undefined);
          }
        }
      } else if (trig === 'state_age' || trig === 'state_speed_above' || trig === 'state_speed_below') {
        for (const b of [...this.dynamicBodies]) {
          const m = this.metaMap.get(b.id);
          if (!this.matchesSubject(m, rule) || !m) continue;
          if ((this.elapsed - m.lastActionAt) * 1000 < (rule.trigger.cooldownMs || 350)) continue;
          const speed = Math.hypot(b.velocity.x, b.velocity.y);
          const hit =
            (trig === 'state_age' && this.elapsed - m.bornAt >= rule.trigger.threshold) ||
            (trig === 'state_speed_above' && speed > rule.trigger.threshold) ||
            (trig === 'state_speed_below' && speed < rule.trigger.threshold);
          if (hit) {
            m.lastActionAt = this.elapsed;
            this.executeRuleAction(rule, b, undefined);
          }
        }
      }
    }
  }

  private executeRuleAction(
    rule: RuleBlock,
    subject?: Matter.Body,
    other?: Matter.Body
  ): void {
    const act = rule.action;
    const a = this.layout;
    this.eventCounts[rule.id] = (this.eventCounts[rule.id] ?? 0) + 1;
    this.eventCounts['any'] = (this.eventCounts['any'] ?? 0) + 1;

    // Rate limiting per second for spawn/split actions
    const curSec = Math.floor(this.elapsed);
    const bucket = this.ruleRateBucket.get(rule.id);
    if (act.type === 'spawn' || act.type === 'split') {
      const limit = Math.max(1, act.rateLimitPerSec || 20);
      if (bucket && bucket.sec === curSec && bucket.count >= limit) {
        return;
      }
      this.ruleRateBucket.set(rule.id, {
        sec: curSec,
        count: bucket && bucket.sec === curSec ? bucket.count + 1 : 1,
      });
    }

    const targetBody = act.target === 'other' && other ? other : subject;

    switch (act.type) {
      case 'split': {
        if (!targetBody || this.isCapReached()) return;
        const m = this.metaMap.get(targetBody.id);
        if (!m) return;
        const copies = Math.max(2, Math.min(10, Math.round(act.count || 2)));
        const newR = Math.max(a.arenaRadius * 0.025, m.radius * Math.max(0.5, Math.min(1, act.sizeFactor || 0.9)));
        const pos = { ...targetBody.position };
        const vel = { ...targetBody.velocity };
        const spread = act.velocitySpread ?? 3.5;
        this.removeBodyInternal(targetBody);

        for (let i = 0; i < copies; i++) {
          if (this.isCapReached()) break;
          const ang = (i / copies) * Math.PI * 2 + this.elapsed;
          const color =
            act.colorMode === 'fixed'
              ? act.colorValue
              : resolvePaletteColor(
                  this.segment.visual.paletteId,
                  this.segment.visual.customColors,
                  'random',
                  act.colorValue,
                  this.colorIndex++,
                  m.tier,
                  this.elapsed
                );
          const child = this.spawnObjectInternal({
            x: pos.x + Math.cos(ang) * newR * 0.9,
            y: pos.y + Math.sin(ang) * newR * 0.9,
            radius: newR,
            type: m.shapeType === 'arena' || m.shapeType === 'prop' ? 'ball' : m.shapeType,
            sides: m.sides,
            vx: vel.x * 0.75 + Math.cos(ang) * spread,
            vy: vel.y * 0.75 + Math.sin(ang) * spread,
            color,
            name: m.name,
          });
          if (child) {
            const cm = this.metaMap.get(child.id);
            if (cm) cm.lastActionAt = this.elapsed;
          }
        }
        this.audio.playAction('pop', 0.7, 300 + Math.min(800, this.dynamicBodies.length * 2));
        break;
      }
      case 'spawn': {
        if (this.isCapReached()) return;
        const count = Math.max(1, Math.min(10, Math.round(act.count || 1)));
        for (let i = 0; i < count; i++) {
          if (this.isCapReached()) break;
          let sx = targetBody ? targetBody.position.x : a.arenaCenterX;
          let sy = targetBody ? targetBody.position.y : a.arenaCenterY;
          if (act.spawnAt === 'random_arena') {
            const ang = Math.random() * Math.PI * 2;
            const rad = Math.sqrt(Math.random()) * a.arenaRadius * 0.7;
            sx = a.arenaCenterX + Math.cos(ang) * rad;
            sy = a.arenaCenterY + Math.sin(ang) * rad;
          } else if (act.spawnAt === 'spawn_zone') {
            const sz = this.segment.scene.props.find((p) => p.type === 'spawn_zone');
            if (sz) {
              sx = a.arenaCenterX + sz.rx * a.arenaRadius;
              sy = a.arenaCenterY + sz.ry * a.arenaRadius;
            }
          }
          this.spawnObjectInternal({
            x: sx + (Math.random() - 0.5) * 16,
            y: sy + (Math.random() - 0.5) * 16,
            radius: Math.max(6, a.arenaRadius * 0.055),
            type: act.spawnType || 'ball',
            vx: (Math.random() - 0.5) * (act.velocitySpread || 4),
            vy: (Math.random() - 0.5) * (act.velocitySpread || 4),
          });
        }
        this.audio.playAction('drop', 0.55);
        break;
      }
      case 'grow_shrink': {
        if (act.target === 'arena') {
          const delta = act.unit === 'pct' ? this.activeWallThickness * (act.amount / 100) : act.amount / a.arenaRadius;
          this.activeWallThickness = Math.max(0.02, Math.min(0.65, this.activeWallThickness + delta));
          this.rebuildArenaWalls();
        } else if (targetBody) {
          const m = this.metaMap.get(targetBody.id);
          if (!m) return;
          const nextR =
            act.unit === 'pct' ? m.radius * (1 + act.amount / 100) : m.radius + act.amount;
          this.resizeBodyInternal(targetBody, nextR);
        }
        break;
      }
      case 'merge': {
        if (!subject || !other) return;
        const m1 = this.metaMap.get(subject.id);
        const m2 = this.metaMap.get(other.id);
        if (!m1 || !m2 || m1.kind !== 'dynamic' || m2.kind !== 'dynamic') return;
        const combinedR = Math.min(a.arenaRadius * 0.45, Math.hypot(m1.radius, m2.radius));
        const nextTier = Math.max(m1.tier, m2.tier) + 1;
        const mx = (subject.position.x + other.position.x) * 0.5;
        const my = (subject.position.y + other.position.y) * 0.5;
        this.removeBodyInternal(subject);
        this.removeBodyInternal(other);
        this.spawnObjectInternal({
          x: mx,
          y: my,
          radius: combinedR,
          tier: nextTier,
          color: act.tierLadder && nextTier >= 6 ? '#FFD700' : undefined,
          name: m1.name,
        });
        this.audio.playAction('thunk', 0.8);
        break;
      }
      case 'add_side': {
        if (!targetBody) return;
        const m = this.metaMap.get(targetBody.id);
        if (!m) return;
        const nextSides = Math.min(act.maxSides || 32, (m.sides || 3) + 1);
        this.setBodySidesInternal(targetBody, nextSides);
        break;
      }
      case 'color_change': {
        if (!targetBody) return;
        const m = this.metaMap.get(targetBody.id);
        if (!m) return;
        m.color =
          act.colorMode === 'fixed'
            ? act.colorValue
            : resolvePaletteColor(
                this.segment.visual.paletteId,
                this.segment.visual.customColors,
                'random',
                act.colorValue,
                this.colorIndex++,
                m.tier,
                this.elapsed
              );
        break;
      }
      case 'trail_mode': {
        if (!targetBody) return;
        const m = this.metaMap.get(targetBody.id);
        if (!m) return;
        if (act.trailMode === 'permanent') m.permanentTrail = true;
        else if (act.trailMode === 'chain') {
          m.isSnakeHead = true;
          m.maxTrailLength = (m.maxTrailLength ?? 10) + Math.max(1, Math.round(act.amount || 4));
        } else {
          m.maxTrailLength = Math.max(8, Math.round(act.amount || 24));
        }
        break;
      }
      case 'erase_paint': {
        if (!targetBody) return;
        const m = this.metaMap.get(targetBody.id);
        if (m) {
          m.isEraser = true;
          this.wipePaintAt(targetBody.position.x, targetBody.position.y, m.radius);
        }
        break;
      }
      case 'remove': {
        if (act.removeTarget === 'both') {
          if (subject) this.removeBodyInternal(subject);
          if (other) this.removeBodyInternal(other);
        } else if (act.removeTarget === 'other' && other) {
          this.removeBodyInternal(other);
        } else if (subject) {
          this.removeBodyInternal(subject);
        }
        break;
      }
      case 'velocity': {
        if (!targetBody) return;
        const vx = targetBody.velocity.x;
        const vy = targetBody.velocity.y;
        const val = act.amount || 1.2;
        if (act.velocityOp === 'multiply') {
          Matter.Body.setVelocity(targetBody, { x: vx * val, y: vy * val });
        } else if (act.velocityOp === 'reverse') {
          Matter.Body.setVelocity(targetBody, { x: -vx, y: -vy });
        } else if (act.velocityOp === 'spin') {
          Matter.Body.setAngularVelocity(targetBody, val * 0.15);
        } else {
          const cur = Math.max(0.01, Math.hypot(vx, vy));
          Matter.Body.setVelocity(targetBody, { x: (vx / cur) * val, y: (vy / cur) * val });
        }
        break;
      }
      case 'teleport': {
        if (!targetBody) return;
        const targetProp = this.segment.scene.props.find(
          (p) => p.name.toLowerCase() === (act.portalOrPointName || '').toLowerCase()
        );
        const tx = targetProp ? a.arenaCenterX + targetProp.rx * a.arenaRadius : a.arenaCenterX;
        const ty = targetProp ? a.arenaCenterY + targetProp.ry * a.arenaRadius : a.arenaCenterY;
        Matter.Body.setPosition(targetBody, { x: tx, y: ty });
        break;
      }
      case 'counter_var': {
        const key = act.varName || 'score';
        const cur = this.variables[key] ?? 0;
        const amt = act.amount || 1;
        if (act.varOp === 'inc') this.variables[key] = cur + amt;
        else if (act.varOp === 'dec') this.variables[key] = cur - amt;
        else this.variables[key] = amt;
        break;
      }
      case 'sound': {
        let freq = 440;
        if (act.soundPitchRule === 'count') freq = 300 + Math.min(900, this.dynamicBodies.length * 2);
        else if (act.soundPitchRule === 'size' && targetBody) {
          const r = this.metaMap.get(targetBody.id)?.radius ?? 20;
          freq = 900 - Math.min(600, r * 6);
        }
        this.audio.playAction(act.soundKind || 'pop', 0.75, freq);
        break;
      }
      case 'slow_mo': {
        this.slowMoScale = Math.max(0.1, Math.min(1, act.slowMoScale || 0.35));
        this.slowMoUntil = this.elapsed + Math.max(0.2, act.slowMoDuration || 1.2);
        break;
      }
    }
  }

  private createCodedAPI(): CodedRuleAPI {
    return {
      spawnBall: (opts) => this.spawnObjectInternal({ ...opts, type: 'ball' }),
      spawnObject: (opts) => this.spawnObjectInternal(opts),
      removeBody: (body) => this.removeBodyInternal(body),
      resizeBody: (body, r) => this.resizeBodyInternal(body, r),
      setBodySides: (body, sides) => this.setBodySidesInternal(body, sides),
      setVelocity: (body, vx, vy) => Matter.Body.setVelocity(body, { x: vx, y: vy }),
      applyForce: (body, fx, fy) => Matter.Body.applyForce(body, body.position, { x: fx, y: fy }),
      setPosition: (body, x, y) => Matter.Body.setPosition(body, { x, y }),
      setAngle: (body, angle) => Matter.Body.setAngle(body, angle),
      getMeta: (body) => this.metaMap.get(body.id),
      query: (filter) =>
        this.dynamicBodies.filter((b) => {
          const m = this.metaMap.get(b.id);
          if (!m) return false;
          if (filter.type && m.shapeType !== filter.type) return false;
          if (filter.color && m.color.toLowerCase() !== filter.color.toLowerCase()) return false;
          if (filter.name && m.name.toLowerCase() !== filter.name.toLowerCase()) return false;
          return true;
        }),
      allBalls: () => this.dynamicBodies,
      count: () => this.dynamicBodies.length,
      elapsed: () => this.elapsed,
      arena: () => ({
        cx: this.layout.arenaCenterX,
        cy: this.layout.arenaCenterY,
        radius: this.layout.arenaRadius,
        wallThickness: this.activeWallThickness,
        setWallThickness: (frac: number) => {
          this.activeWallThickness = Math.max(0.02, Math.min(0.7, frac));
          this.rebuildArenaWalls();
        },
        filledPct: () => this.computeArenaFilledPct(),
        paintClearedPct: () => this.paintClearedPct,
      }),
      audio: {
        play: (kind, intensity = 0.7, freq) => this.audio.playAction(kind, intensity, freq),
      },
      variables: {
        get: (k, fb = 0) => this.variables[k] ?? fb,
        set: (k, v) => {
          this.variables[k] = v;
        },
        inc: (k, d = 1) => {
          const next = (this.variables[k] ?? 0) + d;
          this.variables[k] = next;
          return next;
        },
      },
      nextColor: (idx?: number, tier?: number) =>
        resolvePaletteColor(
          this.segment.visual.paletteId,
          this.segment.visual.customColors,
          tier !== undefined ? 'tier' : this.segment.visual.colorAssignment === 'fixed' ? 'fixed' : 'random',
          this.segment.visual.fixedColor,
          idx ?? this.colorIndex++,
          tier ?? 0,
          this.elapsed
        ),
      triggerShake: (intensity = 0.4) => {
        if (this.segment.visual.screenShakeEnabled) {
          this.shakeTimer = 0.16;
          this.shakeMagnitude = 16 * intensity;
        }
      },
      triggerFlash: () => {
        if (this.segment.visual.impactFlashEnabled) {
          this.flashAlpha = 0.35;
        }
      },
      setSlowMo: (scale, dur) => {
        this.slowMoScale = Math.max(0.1, Math.min(1, scale));
        this.slowMoUntil = this.elapsed + dur;
      },
      endSegment: () => {
        if (!this.finished) {
          this.finished = true;
          this.audio.playAction('resolve', 0.85);
          this.callbacks.onSegmentFinished?.();
        }
      },
      capReached: () => this.isCapReached(),
      setCustomDraw: (fn) => {
        this.customDrawFn = fn;
      },
    };
  }

  private isCapReached(): boolean {
    return this.dynamicBodies.length >= this.segment.physics.objectCap;
  }

  private computeArenaFilledPct(): number {
    const R = this.layout.arenaRadius;
    const arenaArea = Math.PI * R * R;
    if (arenaArea <= 0) return 0;
    let total = 0;
    for (const b of this.dynamicBodies) {
      const m = this.metaMap.get(b.id);
      if (!m) continue;
      if (m.shapeType === 'box') {
        total += (m.width ?? m.radius * 2) * (m.height ?? m.radius * 2);
      } else {
        total += Math.PI * m.radius * m.radius;
      }
    }
    return Math.min(100, (total / arenaArea) * 100);
  }

  private collectLiveStats(): LiveSimulationStats {
    const byType: Record<string, number> = {};
    const byColor: Record<string, number> = {};
    const byName: Record<string, number> = {};
    const inZone: Record<string, number> = {};
    let totalArea = 0;
    let totalRadius = 0;
    let maxSize = 0;
    let chainLength = 0;

    for (const b of this.dynamicBodies) {
      const m = this.metaMap.get(b.id);
      if (!m) continue;
      byType[m.shapeType] = (byType[m.shapeType] ?? 0) + 1;
      const ck = m.color.toLowerCase();
      byColor[ck] = (byColor[ck] ?? 0) + 1;
      byName[m.name] = (byName[m.name] ?? 0) + 1;
      totalArea += Math.PI * m.radius * m.radius;
      totalRadius += m.radius;
      if (m.radius > maxSize) maxSize = m.radius;
      if (m.isSnakeHead) {
        chainLength = Math.max(chainLength, m.maxTrailLength ?? m.trail.length);
      }
    }

    // Count objects inside named zones
    const cx = this.layout.arenaCenterX;
    const cy = this.layout.arenaCenterY;
    const R = this.layout.arenaRadius;
    for (const p of this.segment.scene.props) {
      if (p.type.endsWith('_zone')) {
        const px = cx + p.rx * R;
        const py = cy + p.ry * R;
        const pr = p.size * R;
        let cnt = 0;
        for (const b of this.dynamicBodies) {
          if (Math.hypot(b.position.x - px, b.position.y - py) <= pr) cnt++;
        }
        inZone[p.name] = cnt;
      }
    }

    return {
      totalObjects: this.dynamicBodies.length,
      byType,
      byColor,
      byName,
      inZone,
      totalArea,
      avgSize: this.dynamicBodies.length ? totalRadius / this.dynamicBodies.length : 0,
      maxSize,
      chainLength,
      arenaFilledPct: this.computeArenaFilledPct(),
      paintClearedPct: this.paintClearedPct,
      variables: this.variables,
      eventCounts: this.eventCounts,
      elapsed: this.elapsed,
    };
  }

  private computeCounterFromStats(stats: LiveSimulationStats): { raw: number; formatted: string } {
    if (this.segment.ruleMode === 'coded' && this.activeCodedRule?.getCounter) {
      let raw = this.dynamicBodies.length;
      try {
        const val = this.activeCodedRule.getCounter(this.createCodedAPI());
        if (typeof val === 'number' && Number.isFinite(val)) raw = val;
      } catch {
        raw = this.dynamicBodies.length;
      }
      const dec = this.segment.counter.decimals;
      const rounded = dec > 0 ? Number(raw.toFixed(dec)) : Math.round(raw);
      const formatted = `${rounded.toLocaleString('en-US', {
        minimumFractionDigits: dec,
        maximumFractionDigits: dec,
      })}${this.segment.counter.suffix || ''}`;
      return { raw, formatted };
    }
    return computeLiveCounter(this.segment.counter, stats);
  }

  public getTelemetry(): SimTelemetry {
    const stats = this.collectLiveStats();
    const counter = this.computeCounterFromStats(stats);
    return {
      fps: Math.round(this.currentFps),
      objectCount: this.dynamicBodies.length,
      counterValue: counter.raw,
      counterFormatted: counter.formatted,
      counterLabel: this.segment.counter.label || 'BALLS',
      elapsed: this.elapsed,
      arenaFilledPct: stats.arenaFilledPct,
      paintClearedPct: this.paintClearedPct,
      qualityLevel: this.qualityLevel,
      capReached: this.isCapReached(),
      finished: this.finished,
      escapedCount: this.escapedCount,
      lastMusicNote: this.audio.getLastMusicNote(),
    };
  }

  private emitTelemetry(): void {
    this.callbacks.onTelemetry?.(this.getTelemetry());
  }

  // =========================================================================
  // CUSTOM CANVAS 2D RENDERER (NEVER MATTER'S BUILT-IN RENDERER!)
  // =========================================================================
  public render(): void {
    const ctx = this.ctx;
    const { width, height, u, arenaCenterX: cx, arenaCenterY: cy, arenaRadius: R } = this.layout;
    const tpl = this.template;
    const vis = this.segment.visual;
    const perfSimple = this.qualityLevel === 'minimal' || this.qualityLevel === 'no-gradients';
    const allowShadows = this.qualityLevel === 'full';

    ctx.save();

    // 1. Background
    ctx.fillStyle = tpl.backgroundColor || '#000000';
    ctx.fillRect(0, 0, width, height);

    if (tpl.radialGlow) {
      const g = ctx.createRadialGradient(cx, cy, R * 0.08, cx, cy, R * 1.45);
      g.addColorStop(0, `${tpl.radialGlowColor || '#1E1B2E'}88`);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, width, height);
    }

    // Edit-mode grid (never rendered in Clean Stage / recordings)
    if (!this.cleanStage && tpl.editGrid) {
      ctx.save();
      ctx.strokeStyle = 'rgba(255,255,255,0.06)';
      ctx.lineWidth = 1;
      const step = Math.round(60 * Math.max(0.6, u));
      for (let x = 0; x < width; x += step) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, height);
        ctx.stroke();
      }
      for (let y = 0; y < height; y += step) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Screen shake transform for arena & physics layer
    ctx.save();
    if (this.shakeTimer > 0) {
      const sx = (Math.random() - 0.5) * this.shakeMagnitude;
      const sy = (Math.random() - 0.5) * this.shakeMagnitude;
      ctx.translate(sx, sy);
    }

    // 2. Paint layer (under dynamic objects)
    if (this.segment.scene.paintLayer.enabled) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, R * 0.96, 0, Math.PI * 2);
      ctx.clip();
      ctx.drawImage(this.paintCanvas, cx - R, cy - R, R * 2, R * 2);
      ctx.restore();
    }

    // 3. Behaviour Prop Zones (under objects)
    this.renderPropZones(ctx);

    // 4. Trails & Snake Chains
    if (this.qualityLevel !== 'minimal') {
      for (const b of this.dynamicBodies) {
        const m = this.metaMap.get(b.id);
        if (!m || m.trail.length < 2) continue;
        if (m.isSnakeHead) {
          for (let i = 0; i < m.trail.length; i++) {
            const pt = m.trail[i];
            const frac = (i + 1) / m.trail.length;
            ctx.fillStyle = m.color;
            ctx.globalAlpha = 0.45 + frac * 0.55;
            ctx.beginPath();
            ctx.arc(pt.x, pt.y, m.radius * (0.55 + frac * 0.45), 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.globalAlpha = 1;
        } else {
          ctx.save();
          ctx.strokeStyle = m.color;
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          for (let i = 1; i < m.trail.length; i++) {
            const alpha = (i / m.trail.length) * 0.65;
            ctx.globalAlpha = alpha;
            ctx.lineWidth = Math.max(2, m.radius * 0.65 * (i / m.trail.length));
            ctx.beginPath();
            ctx.moveTo(m.trail[i - 1].x, m.trail[i - 1].y);
            ctx.lineTo(m.trail[i].x, m.trail[i].y);
            ctx.stroke();
          }
          ctx.restore();
        }
      }
    }

    // 5. Dynamic Physics Objects (5 Render Styles: glossy, flat, neon, outline, gradient-size)
    for (const b of this.dynamicBodies) {
      const m = this.metaMap.get(b.id);
      if (!m) continue;
      this.renderBody(ctx, b, m, vis.renderStyle, perfSimple, allowShadows);
    }

    // 6. Arena Boundary Visual
    this.renderArenaOutline(ctx);

    // 7. Freehand Drawn Walls
    this.renderFreehandWalls(ctx);

    // 8. Foreground Behaviour Props & Coded Rule Custom Overlays (Blade, Press, Chomper, Target)
    this.renderPropForeground(ctx);
    if (this.customDrawFn) {
      try {
        this.customDrawFn(ctx);
      } catch (err) {
        this.customDrawFn = null;
        this.callbacks.onRuntimeError?.(
          `Custom draw error: ${err instanceof Error ? err.message : String(err)}`
        );
      }
    }

    // Draft freehand wall preview in edit mode
    if (!this.cleanStage && this.draftPolyline.length > 1) {
      ctx.save();
      ctx.strokeStyle = '#FF2D2D';
      ctx.lineWidth = 4;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      this.draftPolyline.forEach((p, idx) => {
        const px = cx + p.rx * R;
        const py = cy + p.ry * R;
        if (idx === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.stroke();
      ctx.restore();
    }

    ctx.restore(); // end shake

    // Impact flash
    if (this.flashAlpha > 0.01) {
      ctx.fillStyle = `rgba(255,255,255,${this.flashAlpha.toFixed(3)})`;
      ctx.fillRect(0, 0, width, height);
    }

    // 9. Stage Template Typography (Segment Number, Rule Text with Red Keyword, Question Line, LIVE Counter, Watermark, End-Card)
    const stats = this.collectLiveStats();
    const counter = this.computeCounterFromStats(stats);
    this.renderTemplateTypography(ctx, counter.formatted);

    // 10. Shorts 9:16 Safe-Zone Overlay Guides (EDIT MODE ONLY — never in Clean Stage / recording!)
    if (!this.cleanStage && this.format === '9:16' && tpl.showSafeZones) {
      this.renderSafeZoneGuides(ctx);
    }

    ctx.restore();
  }

  private renderBody(
    ctx: CanvasRenderingContext2D,
    b: Matter.Body,
    m: SimBodyMeta,
    style: Segment['visual']['renderStyle'],
    perfSimple: boolean,
    allowShadows: boolean
  ): void {
    ctx.save();

    // Growing concentric rings for Original 02
    if (m.ringRadii && m.ringRadii.length > 1) {
      ctx.save();
      ctx.translate(b.position.x, b.position.y);
      for (let i = 0; i < m.ringRadii.length - 1; i++) {
        ctx.strokeStyle = resolvePaletteColor(
          this.segment.visual.paletteId,
          this.segment.visual.customColors,
          'random',
          m.color,
          i
        );
        ctx.lineWidth = 3;
        ctx.globalAlpha = 0.55;
        ctx.beginPath();
        ctx.arc(0, 0, m.ringRadii[i], 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }

    const fillColor =
      style === 'gradient-size'
        ? `hsl(${Math.round((1 - Math.min(1, m.radius / (this.layout.arenaRadius * 0.28))) * 260)}, 90%, 58%)`
        : m.color;

    if (style === 'neon' && allowShadows) {
      ctx.shadowColor = fillColor;
      ctx.shadowBlur = 18;
    }

    if (m.shapeType === 'ball') {
      ctx.beginPath();
      ctx.arc(b.position.x, b.position.y, m.radius, 0, Math.PI * 2);
      if (style === 'outline') {
        ctx.strokeStyle = fillColor;
        ctx.lineWidth = Math.max(2, m.radius * 0.14);
        ctx.stroke();
      } else if (style === 'glossy' && !perfSimple && m.radius >= 5) {
        const g = ctx.createRadialGradient(
          b.position.x - m.radius * 0.32,
          b.position.y - m.radius * 0.32,
          m.radius * 0.08,
          b.position.x,
          b.position.y,
          m.radius
        );
        g.addColorStop(0, '#FFFFFF');
        g.addColorStop(0.28, fillColor);
        g.addColorStop(1, this.darkenHex(fillColor, 0.52));
        ctx.fillStyle = g;
        ctx.fill();
        ctx.strokeStyle = 'rgba(0,0,0,0.35)';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      } else {
        ctx.fillStyle = fillColor;
        ctx.fill();
      }
    } else {
      // Polygons, boxes, planks, capsules drawn directly from Matter.js transformed vertices
      const verts = b.vertices;
      ctx.beginPath();
      ctx.moveTo(verts[0].x, verts[0].y);
      for (let i = 1; i < verts.length; i++) {
        ctx.lineTo(verts[i].x, verts[i].y);
      }
      ctx.closePath();

      if (style === 'outline') {
        ctx.strokeStyle = fillColor;
        ctx.lineWidth = 3;
        ctx.stroke();
      } else if (style === 'glossy' && !perfSimple) {
        const g = ctx.createLinearGradient(
          b.position.x - m.radius,
          b.position.y - m.radius,
          b.position.x + m.radius,
          b.position.y + m.radius
        );
        g.addColorStop(0, '#FFFFFF');
        g.addColorStop(0.22, fillColor);
        g.addColorStop(1, this.darkenHex(fillColor, 0.55));
        ctx.fillStyle = g;
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.22)';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      } else {
        ctx.fillStyle = fillColor;
        ctx.fill();
      }
    }

    // Highlight selected object in edit mode
    if (!this.cleanStage && this.selectedEntityId === m.id) {
      ctx.strokeStyle = '#38BDF8';
      ctx.lineWidth = 3;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.arc(b.position.x, b.position.y, m.radius + 7, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.restore();
  }

  private renderArenaOutline(ctx: CanvasRenderingContext2D): void {
    const arena = this.segment.scene.arena;
    const cx = this.layout.arenaCenterX;
    const cy = this.layout.arenaCenterY;
    const R = this.layout.arenaRadius;
    const thick = Math.max(6, R * this.activeWallThickness);
    const drawR = R - thick * 0.1;

    ctx.save();
    ctx.strokeStyle = arena.wallColor || '#FFFFFF';
    ctx.lineWidth = thick;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    const gapRad = (arena.gapSizeDeg * Math.PI) / 180;
    const gapCenter = ((arena.gapAngleDeg * Math.PI) / 180 + this.arenaRotationAngle);

    if (arena.shape === 'circle' || arena.shape === 'ellipse') {
      const ryScale = arena.shape === 'ellipse' ? 0.78 : 1.0;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(1, ryScale);
      ctx.beginPath();
      if (gapRad > 0.01) {
        ctx.arc(0, 0, drawR, gapCenter + gapRad * 0.5, gapCenter + Math.PI * 2 - gapRad * 0.5);
      } else {
        ctx.arc(0, 0, drawR, 0, Math.PI * 2);
      }
      ctx.stroke();
      ctx.restore();
    } else if (arena.shape === 'u-container') {
      const halfW = drawR * 0.85;
      const halfH = drawR * 0.88;
      ctx.beginPath();
      ctx.moveTo(cx - halfW, cy - halfH);
      ctx.lineTo(cx - halfW, cy + halfH);
      ctx.lineTo(cx + halfW, cy + halfH);
      ctx.lineTo(cx + halfW, cy - halfH);
      ctx.stroke();
    } else {
      const sides =
        arena.shape === 'triangle'
          ? 3
          : arena.shape === 'square'
          ? 4
          : arena.shape === 'hexagon'
          ? 6
          : Math.max(3, Math.min(12, arena.sides || 5));
      const offset = sides === 4 ? Math.PI / 4 : -Math.PI / 2;
      ctx.beginPath();
      for (let i = 0; i <= sides; i++) {
        const a = ((i % sides) / sides) * Math.PI * 2 + offset + this.arenaRotationAngle;
        const px = cx + Math.cos(a) * drawR;
        const py = cy + Math.sin(a) * drawR;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  private renderFreehandWalls(ctx: CanvasRenderingContext2D): void {
    const cx = this.layout.arenaCenterX;
    const cy = this.layout.arenaCenterY;
    const R = this.layout.arenaRadius;
    for (const wall of this.segment.scene.walls) {
      if (wall.points.length < 2) continue;
      ctx.save();
      ctx.strokeStyle = wall.color || '#E2E8F0';
      ctx.lineWidth = Math.max(6, wall.thickness * R);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      wall.points.forEach((p, idx) => {
        const px = cx + p.rx * R;
        const py = cy + p.ry * R;
        if (idx === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.stroke();
      ctx.restore();
    }
  }

  private renderPropZones(ctx: CanvasRenderingContext2D): void {
    const cx = this.layout.arenaCenterX;
    const cy = this.layout.arenaCenterY;
    const R = this.layout.arenaRadius;

    for (const pr of this.propRuntimes) {
      const p = pr.prop;
      if (
        p.type !== 'magnet' &&
        p.type !== 'fan' &&
        p.type !== 'gravity_flip' &&
        p.type !== 'color_zone' &&
        p.type !== 'kill_zone' &&
        p.type !== 'spawn_zone' &&
        p.type !== 'sensor_zone' &&
        p.type !== 'portal'
      ) {
        continue;
      }
      const px = cx + p.rx * R;
      const py = cy + p.ry * R;
      const rad = p.size * R;

      ctx.save();
      ctx.fillStyle = `${p.color}28`;
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 2.5;
      ctx.setLineDash(p.type === 'sensor_zone' || p.type === 'fan' ? [8, 6] : []);
      ctx.beginPath();
      ctx.arc(px, py, rad, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      if (p.type === 'portal') {
        const ex = cx + (p.portalExitRx ?? -p.rx) * R;
        const ey = cy + (p.portalExitRy ?? -p.ry) * R;
        ctx.strokeStyle = '#38BDF8';
        ctx.fillStyle = '#38BDF828';
        ctx.beginPath();
        ctx.arc(ex, ey, rad, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      if (!this.cleanStage) {
        ctx.fillStyle = '#FFFFFF';
        ctx.font = `600 ${Math.max(12, Math.round(16 * this.layout.u))}px "Plus Jakarta Sans", sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillText(p.name, px, py + 5);
      }
      ctx.restore();
    }
  }

  private renderPropForeground(ctx: CanvasRenderingContext2D): void {
    const cx = this.layout.arenaCenterX;
    const cy = this.layout.arenaCenterY;
    const R = this.layout.arenaRadius;

    for (const pr of this.propRuntimes) {
      const p = pr.prop;
      const px = cx + p.rx * R;
      const py = cy + p.ry * R;
      const rad = p.size * R;

      if (p.type === 'blade' || p.type === 'spinner') {
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(pr.angle);
        ctx.strokeStyle = p.color || '#FF2D2D';
        ctx.lineWidth = Math.max(5, R * 0.025);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-rad, 0);
        ctx.lineTo(rad, 0);
        ctx.stroke();
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(0, 0, Math.max(6, R * 0.03), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else if (p.type === 'chomper') {
        const jaw = 0.15 + ((Math.sin(pr.phase) + 1) * 0.5) * 0.65;
        ctx.save();
        ctx.translate(px, py);
        ctx.fillStyle = p.color || '#FF2D2D';
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.arc(0, 0, rad, jaw, Math.PI * 2 - jaw);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      } else if (p.type === 'press') {
        const stroke = (1 - Math.cos(pr.phase)) * 0.5;
        ctx.save();
        ctx.fillStyle = p.color || '#FF2D2D';
        ctx.fillRect(px - rad, py - rad * 0.25 + stroke * rad * 0.8, rad * 2, rad * 0.35);
        ctx.restore();
      }
    }
  }

  private renderTemplateTypography(ctx: CanvasRenderingContext2D, counterFormatted: string): void {
    const { width, height, u, titleX, titleY, titleMaxWidth, titleAlign, counterX, counterY } = this.layout;
    const tpl = this.template;
    const scaleU = Math.max(0.55, u);

    let cursorY = titleY;

    // Segment Number ("01 —")
    if (tpl.segmentNumber.visible) {
      ctx.save();
      const fontSize = Math.round(tpl.segmentNumber.size * scaleU);
      ctx.font = `${tpl.segmentNumber.weight} ${fontSize}px ${tpl.segmentNumber.fontFamily}`;
      ctx.fillStyle = tpl.segmentNumber.color;
      ctx.textAlign = titleAlign;
      ctx.textBaseline = 'top';
      ctx.fillText(`${this.segment.number || '01'} —`, titleX, cursorY);
      cursorY += fontSize * 1.25;
      ctx.restore();
    }

    // Rule Text with keyword highlight support (paint chosen words red)
    if (tpl.ruleText.visible && this.segment.ruleText.trim()) {
      ctx.save();
      const fontSize = Math.round(tpl.ruleText.size * scaleU);
      ctx.font = `${tpl.ruleText.weight} ${fontSize}px ${tpl.ruleText.fontFamily}`;
      ctx.textBaseline = 'top';
      const highlights = new Set(
        (this.segment.highlightWords || '')
          .split(/[\s,]+/)
          .map((w) => w.trim().toLowerCase())
          .filter(Boolean)
      );

      const words = this.segment.ruleText.trim().split(/\s+/);
      const lines: string[][] = [];
      let currentLine: string[] = [];
      for (const word of words) {
        const test = [...currentLine, word].join(' ');
        if (ctx.measureText(test).width > titleMaxWidth && currentLine.length > 0) {
          lines.push(currentLine);
          currentLine = [word];
        } else {
          currentLine.push(word);
        }
      }
      if (currentLine.length > 0) lines.push(currentLine);

      for (const line of lines) {
        const fullText = line.join(' ');
        const totalW = ctx.measureText(fullText).width;
        let drawX = titleAlign === 'center' ? titleX - totalW / 2 : titleX;
        const spaceW = ctx.measureText(' ').width;

        for (let i = 0; i < line.length; i++) {
          const w = line[i];
          const clean = w.replace(/[^a-zA-Z0-9%?]/g, '').toLowerCase();
          const isHl = highlights.has(w.toLowerCase()) || highlights.has(clean);
          ctx.fillStyle = isHl ? tpl.highlightColor : tpl.ruleText.color;
          ctx.textAlign = 'left';
          ctx.fillText(w, drawX, cursorY);
          drawX += ctx.measureText(w).width + spaceW;
        }
        cursorY += fontSize * 1.18;
      }
      ctx.restore();
    }

    // Optional Question Line
    if (tpl.questionLine.visible && this.segment.questionText.trim()) {
      ctx.save();
      cursorY += Math.round(10 * scaleU);
      const fontSize = Math.round(tpl.questionLine.size * scaleU);
      ctx.font = `${tpl.questionLine.weight} ${fontSize}px ${tpl.questionLine.fontFamily}`;
      ctx.fillStyle = tpl.questionLine.color;
      ctx.textAlign = titleAlign;
      ctx.textBaseline = 'top';
      ctx.fillText(this.segment.questionText.trim(), titleX, cursorY, titleMaxWidth);
      ctx.restore();
    }

    // LIVE Counter (strictly computed from simulation state)
    if (tpl.counter.visible) {
      ctx.save();
      const valSize = Math.round(tpl.counter.size * scaleU);
      const labelSize = Math.round(tpl.counter.size * 0.38 * scaleU);
      ctx.textAlign = titleAlign;
      ctx.textBaseline = 'top';

      ctx.font = `700 ${labelSize}px ${tpl.counter.fontFamily}`;
      ctx.fillStyle = '#94A3B8';
      ctx.fillText(this.segment.counter.label.toUpperCase(), counterX, counterY);

      ctx.font = `${tpl.counter.weight} ${valSize}px ${tpl.counter.fontFamily}`;
      ctx.fillStyle = tpl.counter.color;
      ctx.fillText(counterFormatted, counterX, counterY + labelSize * 1.25);
      ctx.restore();
    }

    // Optional Watermark
    if (tpl.watermark.visible && tpl.watermark.text.trim()) {
      ctx.save();
      const fontSize = Math.round(tpl.watermark.size * scaleU);
      ctx.font = `${tpl.watermark.weight} ${fontSize}px ${tpl.watermark.fontFamily}`;
      ctx.fillStyle = tpl.watermark.color;
      ctx.textAlign = 'right';
      ctx.textBaseline = 'bottom';
      ctx.fillText(tpl.watermark.text, width - 28 * scaleU, height - 24 * scaleU);
      ctx.restore();
    }

    // Optional End-Card shown in last 2 seconds of segment (or when finished)
    const timeCap = this.segment.endConditions.find((c) => c.type === 'time_cap')?.value ?? 40;
    if (
      tpl.endCard.visible &&
      this.segment.endCardText.trim() &&
      (this.finished || this.elapsed >= Math.max(2, timeCap - 2))
    ) {
      ctx.save();
      ctx.fillStyle = 'rgba(0,0,0,0.68)';
      ctx.fillRect(0, height * 0.43, width, height * 0.14);
      const fontSize = Math.round(tpl.endCard.size * scaleU);
      ctx.font = `${tpl.endCard.weight} ${fontSize}px ${tpl.endCard.fontFamily}`;
      ctx.fillStyle = tpl.endCard.color;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(this.segment.endCardText, width / 2, height * 0.5);
      ctx.restore();
    }
  }

  private renderSafeZoneGuides(ctx: CanvasRenderingContext2D): void {
    const sz = this.layout.safeZones;
    ctx.save();
    ctx.fillStyle = 'rgba(255, 45, 45, 0.12)';
    ctx.strokeStyle = 'rgba(255, 45, 45, 0.55)';
    ctx.lineWidth = 2;
    ctx.setLineDash([10, 8]);

    // Right Shorts action buttons column
    ctx.fillRect(sz.rightColumn.x, sz.rightColumn.y, sz.rightColumn.w, sz.rightColumn.h);
    ctx.strokeRect(sz.rightColumn.x, sz.rightColumn.y, sz.rightColumn.w, sz.rightColumn.h);

    // Bottom caption & channel bar
    ctx.fillRect(sz.bottomCaption.x, sz.bottomCaption.y, sz.bottomCaption.w, sz.bottomCaption.h);
    ctx.strokeRect(sz.bottomCaption.x, sz.bottomCaption.y, sz.bottomCaption.w, sz.bottomCaption.h);

    ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.font = '600 22px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('SHORTS UI SAFE ZONE — KEEP ARENA CLEAR', sz.bottomCaption.w / 2, sz.bottomCaption.y + 42);
    ctx.restore();
  }

  private darkenHex(hex: string, factor: number): string {
    const clean = hex.replace('#', '');
    if (clean.length !== 6) return '#111111';
    const r = Math.round(parseInt(clean.slice(0, 2), 16) * factor);
    const g = Math.round(parseInt(clean.slice(2, 4), 16) * factor);
    const b = Math.round(parseInt(clean.slice(4, 6), 16) * factor);
    return `rgb(${r},${g},${b})`;
  }

  // =========================================================================
  // SECTION 11 — FRAME CAPTURE & THUMBNAIL STUDIO GENERATOR
  // =========================================================================
  public captureFrameDataUrl(): string {
    this.render();
    return this.canvas.toDataURL('image/png');
  }

  public async generateSplitThumbnailDataUrl(
    beforeLabel: string,
    afterLabel: string
  ): Promise<string> {
    const { width, height, u } = this.layout;
    const out = document.createElement('canvas');
    out.width = width;
    out.height = height;
    const octx = out.getContext('2d')!;

    // Current stage = right half
    this.render();
    const afterCanvas = document.createElement('canvas');
    afterCanvas.width = width;
    afterCanvas.height = height;
    afterCanvas.getContext('2d')!.drawImage(this.canvas, 0, 0);

    // Draw Left Half (Before)
    octx.fillStyle = this.template.backgroundColor || '#000000';
    octx.fillRect(0, 0, width, height);

    if (this.beforeSnapshotUrl) {
      await new Promise<void>((resolve) => {
        const img = new Image();
        img.onload = () => {
          octx.save();
          octx.beginPath();
          octx.rect(0, 0, width / 2, height);
          octx.clip();
          octx.drawImage(img, 0, 0, width, height);
          octx.restore();
          resolve();
        };
        img.onerror = () => resolve();
        img.src = this.beforeSnapshotUrl!;
      });
    } else {
      octx.save();
      octx.beginPath();
      octx.rect(0, 0, width / 2, height);
      octx.clip();
      octx.drawImage(afterCanvas, 0, 0);
      octx.restore();
    }

    // Draw Right Half (After)
    octx.save();
    octx.beginPath();
    octx.rect(width / 2, 0, width / 2, height);
    octx.clip();
    octx.drawImage(afterCanvas, 0, 0);
    octx.restore();

    // Thin white center divider
    octx.strokeStyle = '#FFFFFF';
    octx.lineWidth = Math.max(4, Math.round(6 * u));
    octx.beginPath();
    octx.moveTo(width / 2, 0);
    octx.lineTo(width / 2, height);
    octx.stroke();

    // Big Before / After labels matching template font & color
    const fontSize = Math.round(78 * Math.max(0.65, u));
    octx.font = `800 ${fontSize}px ${this.template.counter.fontFamily}`;
    octx.textAlign = 'center';
    octx.textBaseline = 'bottom';

    const drawLabel = (text: string, x: number, color: string) => {
      const y = height - Math.round(64 * Math.max(0.65, u));
      octx.fillStyle = 'rgba(0,0,0,0.72)';
      const w = octx.measureText(text).width + Math.round(44 * u);
      const h = fontSize + Math.round(24 * u);
      octx.fillRect(x - w / 2, y - h + Math.round(10 * u), w, h);
      octx.fillStyle = color;
      octx.fillText(text, x, y);
    };

    drawLabel(beforeLabel || '1 BALL', width * 0.25, '#FFFFFF');
    drawLabel(afterLabel || `${this.getTelemetry().counterFormatted} ${this.segment.counter.label}`, width * 0.75, this.template.counter.color);

    return out.toDataURL('image/png');
  }

  /** Hit testing helper for interactive canvas dragging in Edit mode */
  public hitTestStageElement(stageX: number, stageY: number):
    | { kind: 'title' }
    | { kind: 'counter' }
    | { kind: 'arena' }
    | { kind: 'object'; id: string }
    | { kind: 'prop'; id: string }
    | null {
    const { titleX, titleY, titleMaxWidth, titleAlign, counterX, counterY, arenaCenterX, arenaCenterY, arenaRadius, u } = this.layout;

    // Check props first
    for (const p of this.segment.scene.props) {
      const px = arenaCenterX + p.rx * arenaRadius;
      const py = arenaCenterY + p.ry * arenaRadius;
      if (Math.hypot(stageX - px, stageY - py) <= Math.max(24, p.size * arenaRadius)) {
        return { kind: 'prop', id: p.id };
      }
    }

    // Check scene objects
    for (const o of this.segment.scene.objects) {
      const ox = arenaCenterX + o.rx * arenaRadius;
      const oy = arenaCenterY + o.ry * arenaRadius;
      if (Math.hypot(stageX - ox, stageY - oy) <= Math.max(20, o.radius * arenaRadius + 8)) {
        return { kind: 'object', id: o.id };
      }
    }

    // Check title block bounds
    const tx0 = titleAlign === 'center' ? titleX - titleMaxWidth / 2 : titleX;
    if (stageX >= tx0 && stageX <= tx0 + titleMaxWidth && stageY >= titleY && stageY <= titleY + 210 * Math.max(0.6, u)) {
      return { kind: 'title' };
    }

    // Check counter block bounds
    const cx0 = titleAlign === 'center' ? counterX - 180 * u : counterX;
    if (stageX >= cx0 && stageX <= cx0 + 360 * Math.max(0.6, u) && stageY >= counterY && stageY <= counterY + 130 * Math.max(0.6, u)) {
      return { kind: 'counter' };
    }

    // Check arena rim for dragging arena
    const dArena = Math.hypot(stageX - arenaCenterX, stageY - arenaCenterY);
    if (Math.abs(dArena - arenaRadius) <= 36) {
      return { kind: 'arena' };
    }
    return null;
  }
}
