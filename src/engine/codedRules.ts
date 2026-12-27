/**
 * SIM STUDIO UNLIMITED — Section 6: Coded Rule API (REGISTRY)
 *
 * Programmers can add custom JS/TS rule modules to this REGISTRY array.
 * Interface:
 *   { id, name, counterLabel, defaultParams, paramDefs,
 *     setup(world, params, api), onCollision(event, api),
 *     onTick(api), getCounter(api), isFinished(api) }
 *
 * Includes:
 *   (a) Fully worked coded example: `blade-split-x2` (Original 01)
 *   (b) Empty commented template module: `custom-template`
 *   (c) Precision coded rules for Original 01–15 & BallEngine Creator Modes
 *
 * Builder rules and coded rules mix freely in the same playlist.
 */

import type Matter from 'matter-js';
import type { ParamDefinition, PrimitiveType } from '../types/studio';
import type { ActionSoundKind } from './audioEngine';

export interface SimBodyMeta {
  id: string;
  name: string;
  kind: 'dynamic' | 'arena' | 'wall' | 'prop';
  shapeType: PrimitiveType | 'arena' | 'prop';
  color: string;
  radius: number;
  width?: number;
  height?: number;
  sides?: number;
  bornAt: number;
  lastActionAt: number;
  tier: number;
  team: number;
  isEraser?: boolean;
  isFrozen?: boolean;
  isCollector?: boolean;
  isSnakeHead?: boolean;
  trail: { x: number; y: number }[];
  maxTrailLength?: number;
  permanentTrail?: boolean;
  hitTarget?: boolean;
  ringRadii?: number[];
  escaped?: boolean;
}

export interface CodedCollisionEvent {
  bodyA: Matter.Body;
  bodyB: Matter.Body;
  metaA?: SimBodyMeta;
  metaB?: SimBodyMeta;
  impactSpeed: number;
  position: { x: number; y: number };
}

export interface SpawnOptions {
  x: number;
  y: number;
  radius?: number;
  width?: number;
  height?: number;
  type?: PrimitiveType;
  sides?: number;
  color?: string;
  vx?: number;
  vy?: number;
  restitution?: number;
  friction?: number;
  frictionAir?: number;
  density?: number;
  name?: string;
  tier?: number;
  team?: number;
  isStatic?: boolean;
  isEraser?: boolean;
  isCollector?: boolean;
  isSnakeHead?: boolean;
  permanentTrail?: boolean;
  maxTrailLength?: number;
}

export interface CodedRuleAPI {
  spawnBall: (opts: SpawnOptions) => Matter.Body | null;
  spawnObject: (opts: SpawnOptions) => Matter.Body | null;
  removeBody: (body: Matter.Body) => void;
  resizeBody: (body: Matter.Body, newRadius: number) => void;
  setBodySides: (body: Matter.Body, sides: number) => void;
  setVelocity: (body: Matter.Body, vx: number, vy: number) => void;
  applyForce: (body: Matter.Body, fx: number, fy: number) => void;
  setPosition: (body: Matter.Body, x: number, y: number) => void;
  setAngle: (body: Matter.Body, angle: number) => void;
  getMeta: (body: Matter.Body) => SimBodyMeta | undefined;
  query: (filter: { type?: string; color?: string; name?: string; zone?: string }) => Matter.Body[];
  allBalls: () => Matter.Body[];
  count: () => number;
  elapsed: () => number;
  arena: () => {
    cx: number;
    cy: number;
    radius: number;
    wallThickness: number;
    setWallThickness: (frac: number) => void;
    filledPct: () => number;
    paintClearedPct: () => number;
  };
  audio: {
    play: (kind: ActionSoundKind, intensity?: number, freq?: number) => void;
  };
  variables: {
    get: (key: string, fallback?: number) => number;
    set: (key: string, value: number) => void;
    inc: (key: string, delta?: number) => number;
  };
  nextColor: (index?: number, tier?: number) => string;
  triggerShake: (intensity?: number) => void;
  triggerFlash: () => void;
  setSlowMo: (scale: number, durationSec: number) => void;
  endSegment: () => void;
  capReached: () => boolean;
  setCustomDraw: (fn: ((ctx: CanvasRenderingContext2D) => void) | null) => void;
}

export interface CodedRuleModule {
  id: string;
  name: string;
  category: 'original15' | 'creator' | 'template';
  counterLabel: string;
  defaultParams: Record<string, number>;
  paramDefs: ParamDefinition[];
  setup: (world: Matter.World, params: Record<string, number>, api: CodedRuleAPI) => void;
  onCollision?: (event: CodedCollisionEvent, api: CodedRuleAPI) => void;
  onTick?: (api: CodedRuleAPI, dt: number, params: Record<string, number>) => void;
  getCounter?: (api: CodedRuleAPI) => number;
  isFinished?: (api: CodedRuleAPI, params: Record<string, number>) => boolean;
}

/**
 * Helper to check if a point lies close to a line segment (for blade cutting)
 */
function distToSegment(
  px: number,
  py: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number
): number {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.hypot(px - x1, py - y1);
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lenSq));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

export const CODED_RULE_REGISTRY: CodedRuleModule[] = [
  // =========================================================================
  // (a) FULLY WORKED CODED EXAMPLE — ORIGINAL 01: EVERY CUT MAKES 2 (BLADE)
  // =========================================================================
  {
    id: 'blade-split-x2',
    name: '01 — Every cut makes 2 (Blade)',
    category: 'original15',
    counterLabel: 'BALLS',
    defaultParams: {
      bladeSpeed: 2.35,
      cutCooldown: 1.45,
      sizeFactor: 0.94,
      minRadiusRatio: 0.032,
      targetBalls: 420,
      endTimeCap: 34,
    },
    paramDefs: [
      { key: 'bladeSpeed', label: 'Blade Rotation Speed', min: 0.3, max: 6, step: 0.05, defaultValue: 2.35, unit: 'rad/s' },
      { key: 'cutCooldown', label: 'Cut Cooldown', min: 0.3, max: 4, step: 0.05, defaultValue: 1.45, unit: 's' },
      { key: 'sizeFactor', label: 'Split Size Factor', min: 0.65, max: 1.0, step: 0.01, defaultValue: 0.94 },
      { key: 'targetBalls', label: 'Target Ball Count', min: 50, max: 2500, step: 10, defaultValue: 420 },
      { key: 'endTimeCap', label: 'Segment Time Cap', min: 15, max: 60, step: 1, defaultValue: 34, unit: 's' },
    ],
    setup(_world, _params, api) {
      const a = api.arena();
      api.variables.set('bladeAngle', 0.35);
      api.variables.set('cuts', 0);
      api.spawnBall({
        x: a.cx - a.radius * 0.22,
        y: a.cy - a.radius * 0.42,
        radius: a.radius * 0.11,
        vx: 4.2,
        vy: 1.4,
        restitution: 0.94,
        color: api.nextColor(0),
        name: 'BALL',
      });
      // Render blade immediately on Frame 0 so stage preview & Before thumbnail show it
      api.setCustomDraw((ctx) => {
        const curA = api.arena();
        const angle = api.variables.get('bladeAngle', 0.35);
        const bladeLen = curA.radius * 0.92;
        ctx.save();
        ctx.translate(curA.cx, curA.cy);
        ctx.rotate(angle);
        const grad = ctx.createLinearGradient(-bladeLen, 0, bladeLen, 0);
        grad.addColorStop(0, '#94A3B8');
        grad.addColorStop(0.5, '#FFFFFF');
        grad.addColorStop(1, '#FF2D2D');
        ctx.strokeStyle = grad;
        ctx.lineWidth = Math.max(4, curA.radius * 0.022);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-bladeLen, 0);
        ctx.lineTo(bladeLen, 0);
        ctx.stroke();
        ctx.fillStyle = '#FF2D2D';
        ctx.beginPath();
        ctx.arc(0, 0, Math.max(7, curA.radius * 0.04), 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.restore();
      });
    },
    onTick(api, dt, params) {
      const a = api.arena();
      const speed = params.bladeSpeed ?? 2.35;
      const angle = api.variables.get('bladeAngle', 0) + speed * dt;
      api.variables.set('bladeAngle', angle);

      const bladeLen = a.radius * 0.92;
      const x1 = a.cx - Math.cos(angle) * bladeLen;
      const y1 = a.cy - Math.sin(angle) * bladeLen;
      const x2 = a.cx + Math.cos(angle) * bladeLen;
      const y2 = a.cy + Math.sin(angle) * bladeLen;

      // Custom blade visual overlay synced directly to physics cut plane
      api.setCustomDraw((ctx) => {
        ctx.save();
        ctx.translate(a.cx, a.cy);
        ctx.rotate(angle);
        // Steel katana silhouette
        const grad = ctx.createLinearGradient(-bladeLen, 0, bladeLen, 0);
        grad.addColorStop(0, '#94A3B8');
        grad.addColorStop(0.5, '#FFFFFF');
        grad.addColorStop(1, '#FF2D2D');
        ctx.strokeStyle = grad;
        ctx.lineWidth = Math.max(4, a.radius * 0.022);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-bladeLen, 0);
        ctx.lineTo(bladeLen, 0);
        ctx.stroke();

        // Center hub
        ctx.fillStyle = '#FF2D2D';
        ctx.beginPath();
        ctx.arc(0, 0, Math.max(7, a.radius * 0.04), 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.restore();
      });

      if (api.capReached()) return;
      const now = api.elapsed();
      const cooldown = params.cutCooldown ?? 1.45;
      const sizeFactor = params.sizeFactor ?? 0.94;
      const minR = a.radius * (params.minRadiusRatio ?? 0.032);
      const bodies = api.allBalls();

      // Progressive pacing: slow at start, explosive in last 10 seconds
      const maxCutsPerTick = Math.max(1, Math.min(8, Math.ceil(bodies.length * 0.08)));
      let cutsThisTick = 0;

      for (const b of bodies) {
        if (cutsThisTick >= maxCutsPerTick || api.capReached()) break;
        const meta = api.getMeta(b);
        if (!meta) continue;
        if (now - meta.lastActionAt < cooldown) continue;

        const d = distToSegment(b.position.x, b.position.y, x1, y1, x2, y2);
        if (d <= meta.radius * 0.88) {
          const newR = Math.max(minR, meta.radius * sizeFactor);
          const nx = -Math.sin(angle);
          const ny = Math.cos(angle);
          const sep = newR * 0.95;
          const cuts = api.variables.inc('cuts', 1);

          api.removeBody(b);
          const kick = 2.6 + Math.min(3.5, Math.hypot(b.velocity.x, b.velocity.y) * 0.45);
          const b1 = api.spawnBall({
            x: b.position.x + nx * sep,
            y: b.position.y + ny * sep,
            radius: newR,
            vx: b.velocity.x * 0.7 + nx * kick,
            vy: b.velocity.y * 0.7 + ny * kick - 0.8,
            restitution: 0.9,
            color: api.nextColor(cuts * 2),
            name: 'BALL',
          });
          const b2 = api.spawnBall({
            x: b.position.x - nx * sep,
            y: b.position.y - ny * sep,
            radius: newR,
            vx: b.velocity.x * 0.7 - nx * kick,
            vy: b.velocity.y * 0.7 - ny * kick - 0.8,
            restitution: 0.9,
            color: api.nextColor(cuts * 2 + 1),
            name: 'BALL',
          });
          if (b1) {
            const m1 = api.getMeta(b1);
            if (m1) m1.lastActionAt = now;
          }
          if (b2) {
            const m2 = api.getMeta(b2);
            if (m2) m2.lastActionAt = now;
          }
          api.audio.play('pop', 0.7, 300 + Math.min(900, api.count() * 1.5));
          cutsThisTick++;
        }
      }
    },
    getCounter(api) {
      return api.count();
    },
    isFinished(api, params) {
      const target = params.targetBalls ?? 420;
      const cap = params.endTimeCap ?? 34;
      const elapsed = api.elapsed();
      if (elapsed >= cap) return true;
      if (elapsed >= 24 && (api.count() >= target || api.arena().filledPct() >= 82)) {
        return true;
      }
      return false;
    },
  },

  // =========================================================================
  // ORIGINAL 02: EVERY BOUNCE GROWS THE BALL — WILL THE RINGS FILL IT?
  // =========================================================================
  {
    id: 'grow-rings-fill',
    name: '02 — Every bounce grows the ball (Rings)',
    category: 'original15',
    counterLabel: 'BOUNCES',
    defaultParams: {
      growthPx: 4.5,
      fillTargetPct: 92,
      initialSpeed: 6.5,
    },
    paramDefs: [
      { key: 'growthPx', label: 'Growth Per Bounce', min: 1, max: 18, step: 0.5, defaultValue: 4.5, unit: 'px' },
      { key: 'fillTargetPct', label: 'Fill Target', min: 50, max: 98, step: 1, defaultValue: 92, unit: '%' },
      { key: 'initialSpeed', label: 'Launch Speed', min: 2, max: 15, step: 0.5, defaultValue: 6.5 },
    ],
    setup(_world, params, api) {
      const a = api.arena();
      api.variables.set('bounces', 0);
      const speed = params.initialSpeed ?? 6.5;
      const ball = api.spawnBall({
        x: a.cx,
        y: a.cy - a.radius * 0.25,
        radius: a.radius * 0.08,
        vx: speed,
        vy: -speed * 0.65,
        restitution: 1.0,
        friction: 0,
        frictionAir: 0.001,
        color: api.nextColor(0),
        name: 'BALL',
      });
      if (ball) {
        const m = api.getMeta(ball);
        if (m) m.ringRadii = [a.radius * 0.08];
      }
    },
    onCollision(ev, api) {
      const a = api.arena();
      const dynamicBody = ev.metaA?.kind === 'dynamic' ? ev.bodyA : ev.metaB?.kind === 'dynamic' ? ev.bodyB : null;
      const otherMeta = ev.metaA?.kind === 'dynamic' ? ev.metaB : ev.metaA;
      if (!dynamicBody || otherMeta?.kind !== 'arena') return;

      const meta = api.getMeta(dynamicBody);
      if (!meta) return;
      const now = api.elapsed();
      if (now - meta.lastActionAt < 0.08) return;
      meta.lastActionAt = now;

      const bounces = api.variables.inc('bounces', 1);
      const nextR = Math.min(a.radius * 0.94, meta.radius + Math.max(2.5, a.radius * 0.014));
      api.resizeBody(dynamicBody, nextR);
      meta.color = api.nextColor(bounces);
      meta.ringRadii = [...(meta.ringRadii ?? []), nextR];
      api.audio.play('pop', 0.6, 260 + bounces * 14);
    },
    getCounter(api) {
      return api.variables.get('bounces', 0);
    },
    isFinished(api, params) {
      const balls = api.allBalls();
      if (balls.length === 0) return false;
      const m = api.getMeta(balls[0]);
      if (!m) return false;
      const pct = (m.radius / api.arena().radius) * 100;
      return pct >= (params.fillTargetPct ?? 92);
    },
  },

  // =========================================================================
  // ORIGINAL 03: WILL IT OVERFLOW? (SPAWNER + FUNNEL)
  // =========================================================================
  {
    id: 'overflow-funnel',
    name: '03 — Will it OVERFLOW? (Spawner + Funnel)',
    category: 'original15',
    counterLabel: 'BALLS',
    defaultParams: {
      spawnRate: 18,
      ballRadiusRatio: 0.042,
      targetFillPct: 78,
    },
    paramDefs: [
      { key: 'spawnRate', label: 'Spawn Rate', min: 2, max: 50, step: 1, defaultValue: 18, unit: '/s' },
      { key: 'ballRadiusRatio', label: 'Ball Size Ratio', min: 0.02, max: 0.08, step: 0.002, defaultValue: 0.042 },
      { key: 'targetFillPct', label: 'Overflow Threshold', min: 45, max: 92, step: 1, defaultValue: 78, unit: '%' },
    ],
    setup(_world, _params, api) {
      api.variables.set('spawnAcc', 0);
      api.variables.set('spawned', 0);
    },
    onTick(api, dt, params) {
      const a = api.arena();
      const rate = params.spawnRate ?? 18;
      let acc = api.variables.get('spawnAcc', 0) + dt * rate;
      const r = a.radius * (params.ballRadiusRatio ?? 0.042);

      // Draw spout at top
      api.setCustomDraw((ctx) => {
        ctx.save();
        ctx.fillStyle = '#FF2D2D';
        ctx.fillRect(a.cx - a.radius * 0.14, a.cy - a.radius * 0.96, a.radius * 0.28, a.radius * 0.12);
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 2;
        ctx.strokeRect(a.cx - a.radius * 0.14, a.cy - a.radius * 0.96, a.radius * 0.28, a.radius * 0.12);
        ctx.restore();
      });

      while (acc >= 1 && !api.capReached()) {
        acc -= 1;
        const n = api.variables.inc('spawned', 1);
        const jitter = ((n % 7) - 3) * (r * 0.45);
        api.spawnBall({
          x: a.cx + jitter,
          y: a.cy - a.radius * 0.78,
          radius: r,
          vx: ((n % 5) - 2) * 0.6,
          vy: 2.5,
          restitution: 0.55,
          color: api.nextColor(n),
          name: 'BALL',
        });
        if (n % 3 === 0) api.audio.play('drop', 0.5, 320 + Math.min(700, n * 1.4));
      }
      api.variables.set('spawnAcc', acc);
    },
    getCounter(api) {
      return api.count();
    },
    isFinished(api, params) {
      return api.arena().filledPct() >= (params.targetFillPct ?? 78);
    },
  },

  // =========================================================================
  // ORIGINAL 04: EVERY BOUNCE SHRINKS THE BALL AND GROWS THE WALL
  // =========================================================================
  {
    id: 'shrink-ball-grow-wall',
    name: '04 — Shrink ball & grow wall',
    category: 'original15',
    counterLabel: 'BOUNCES',
    defaultParams: {
      shrinkFactor: 0.972,
      wallGrowStep: 0.0085,
      targetBounces: 55,
    },
    paramDefs: [
      { key: 'shrinkFactor', label: 'Ball Shrink Factor', min: 0.9, max: 0.995, step: 0.002, defaultValue: 0.972 },
      { key: 'wallGrowStep', label: 'Wall Grow Step', min: 0.002, max: 0.03, step: 0.001, defaultValue: 0.0085 },
      { key: 'targetBounces', label: 'Max Bounces', min: 15, max: 120, step: 1, defaultValue: 55 },
    ],
    setup(_world, _params, api) {
      const a = api.arena();
      api.variables.set('bounces', 0);
      api.variables.set('wallFrac', 0.045);
      a.setWallThickness(0.045);
      api.spawnBall({
        x: a.cx - a.radius * 0.15,
        y: a.cy - a.radius * 0.25,
        radius: a.radius * 0.22,
        vx: 7.2,
        vy: -5.4,
        restitution: 1.0,
        friction: 0,
        frictionAir: 0.0005,
        color: '#FFD166',
        name: 'BALL',
      });
    },
    onCollision(ev, api) {
      const a = api.arena();
      const dynamicBody = ev.metaA?.kind === 'dynamic' ? ev.bodyA : ev.metaB?.kind === 'dynamic' ? ev.bodyB : null;
      const otherMeta = ev.metaA?.kind === 'dynamic' ? ev.metaB : ev.metaA;
      if (!dynamicBody || otherMeta?.kind !== 'arena') return;

      const meta = api.getMeta(dynamicBody);
      if (!meta) return;
      const now = api.elapsed();
      if (now - meta.lastActionAt < 0.09) return;
      meta.lastActionAt = now;

      const bounces = api.variables.inc('bounces', 1);
      const nextR = Math.max(a.radius * 0.025, meta.radius * 0.972);
      api.resizeBody(dynamicBody, nextR);
      const nextWall = Math.min(0.68, api.variables.get('wallFrac', 0.045) + 0.0085);
      api.variables.set('wallFrac', nextWall);
      a.setWallThickness(nextWall);
      meta.color = api.nextColor(bounces);
      api.audio.play('blip', 0.75, 320 + bounces * 15);
    },
    getCounter(api) {
      return api.variables.get('bounces', 0);
    },
    isFinished(api, params) {
      return (
        api.variables.get('bounces', 0) >= (params.targetBounces ?? 55) ||
        api.variables.get('wallFrac', 0.045) >= 0.65
      );
    },
  },

  // =========================================================================
  // ORIGINAL 05: CRUSHED BALLS SPLIT INTO 3 (HYDRAULIC PRESS)
  // =========================================================================
  {
    id: 'press-split-x3',
    name: '05 — Crushed balls SPLIT into 3 (Press)',
    category: 'original15',
    counterLabel: 'BALLS',
    defaultParams: {
      pressPeriod: 3.4,
      splitCount: 3,
      targetBalls: 360,
    },
    paramDefs: [
      { key: 'pressPeriod', label: 'Press Cycle Period', min: 1.2, max: 7, step: 0.2, defaultValue: 3.4, unit: 's' },
      { key: 'splitCount', label: 'Split Copies', min: 2, max: 5, step: 1, defaultValue: 3 },
      { key: 'targetBalls', label: 'Target Balls', min: 30, max: 1500, step: 10, defaultValue: 360 },
    ],
    setup(_world, _params, api) {
      const a = api.arena();
      api.variables.set('phase', 0);
      api.variables.set('splits', 0);
      api.spawnBall({
        x: a.cx,
        y: a.cy + a.radius * 0.3,
        radius: a.radius * 0.14,
        vx: 2.2,
        vy: 0,
        restitution: 0.75,
        color: api.nextColor(0),
        name: 'BALL',
      });
    },
    onTick(api, dt, params) {
      const a = api.arena();
      const period = params.pressPeriod ?? 3.4;
      const phase = api.variables.get('phase', 0) + (dt / period) * Math.PI * 2;
      api.variables.set('phase', phase);

      const stroke = (1 - Math.cos(phase)) * 0.5; // 0 (top) -> 1 (bottom crush)
      const plateY = a.cy - a.radius * 0.78 + stroke * a.radius * 1.44;
      const plateW = a.radius * 1.65;
      const plateH = a.radius * 0.12;

      api.setCustomDraw((ctx) => {
        ctx.save();
        // Hydraulic piston rod
        ctx.fillStyle = '#475569';
        ctx.fillRect(a.cx - a.radius * 0.1, a.cy - a.radius * 0.98, a.radius * 0.2, plateY - (a.cy - a.radius * 0.98));
        // Heavy press head
        const g = ctx.createLinearGradient(0, plateY - plateH, 0, plateY);
        g.addColorStop(0, '#64748B');
        g.addColorStop(1, '#FF2D2D');
        ctx.fillStyle = g;
        ctx.fillRect(a.cx - plateW / 2, plateY - plateH, plateW, plateH);
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 2;
        ctx.strokeRect(a.cx - plateW / 2, plateY - plateH, plateW, plateH);
        ctx.restore();
      });

      const now = api.elapsed();
      const splitCount = Math.max(2, Math.min(5, Math.round(params.splitCount ?? 3)));
      const bodies = api.allBalls();
      const floorY = a.cy + a.radius * 0.86;
      let splitThisTick = 0;

      for (const b of bodies) {
        const meta = api.getMeta(b);
        if (!meta) continue;
        // Push balls beneath moving press downward
        if (b.position.y - meta.radius < plateY && b.position.y > plateY - plateH * 1.6) {
          b.position.y = Math.min(floorY - meta.radius, plateY + meta.radius + 1);
        }
        // Crush condition near bottom of stroke
        if (
          stroke > 0.88 &&
          splitThisTick < 6 &&
          !api.capReached() &&
          now - meta.lastActionAt > period * 0.65 &&
          b.position.y + meta.radius > floorY - meta.radius * 1.2
        ) {
          const newR = Math.max(a.radius * 0.032, meta.radius * 0.72);
          const sp = api.variables.inc('splits', 1);
          api.removeBody(b);
          for (let i = 0; i < splitCount; i++) {
            const spread = (i - (splitCount - 1) / 2) * newR * 1.5;
            const child = api.spawnBall({
              x: b.position.x + spread,
              y: b.position.y - newR * 0.8,
              radius: newR,
              vx: (i - (splitCount - 1) / 2) * 3.8,
              vy: -5.5 - (i % 2) * 1.5,
              restitution: 0.78,
              color: api.nextColor(sp * splitCount + i),
              name: 'BALL',
            });
            if (child) {
              const cm = api.getMeta(child);
              if (cm) cm.lastActionAt = now;
            }
          }
          api.audio.play('pop', 0.85, 240 + Math.min(800, api.count() * 2));
          api.triggerShake(0.35);
          splitThisTick++;
        }
      }
    },
    getCounter(api) {
      return api.count();
    },
    isFinished(api, params) {
      return api.count() >= (params.targetBalls ?? 360) || api.arena().filledPct() >= 76;
    },
  },

  // =========================================================================
  // ORIGINAL 06: EVERY BOUNCE, THE SNAKE GROWS
  // =========================================================================
  {
    id: 'growing-snake',
    name: '06 — Every bounce, the snake GROWS',
    category: 'original15',
    counterLabel: 'LENGTH',
    defaultParams: {
      growthPerBounce: 5,
      targetLength: 160,
      speed: 8.0,
    },
    paramDefs: [
      { key: 'growthPerBounce', label: 'Segments Per Bounce', min: 1, max: 15, step: 1, defaultValue: 5 },
      { key: 'targetLength', label: 'Target Length', min: 30, max: 500, step: 10, defaultValue: 160 },
      { key: 'speed', label: 'Head Speed', min: 3, max: 16, step: 0.5, defaultValue: 8.0 },
    ],
    setup(_world, params, api) {
      const a = api.arena();
      const spd = params.speed ?? 8.0;
      api.variables.set('snakeLength', 8);
      const head = api.spawnBall({
        x: a.cx,
        y: a.cy,
        radius: a.radius * 0.065,
        vx: spd,
        vy: spd * 0.74,
        restitution: 1.0,
        friction: 0,
        frictionAir: 0,
        color: '#22C55E',
        name: 'SNAKE',
        isSnakeHead: true,
        maxTrailLength: 8,
      });
      if (head) {
        const m = api.getMeta(head);
        if (m) m.maxTrailLength = 8;
      }
    },
    onCollision(ev, api) {
      const head = ev.metaA?.isSnakeHead ? ev.bodyA : ev.metaB?.isSnakeHead ? ev.bodyB : null;
      const otherMeta = ev.metaA?.isSnakeHead ? ev.metaB : ev.metaA;
      if (!head || otherMeta?.kind !== 'arena') return;
      const meta = api.getMeta(head);
      if (!meta) return;
      const now = api.elapsed();
      if (now - meta.lastActionAt < 0.08) return;
      meta.lastActionAt = now;
      const len = api.variables.inc('snakeLength', 5);
      meta.maxTrailLength = len;
      meta.color = api.nextColor(Math.floor(len / 5));
      api.audio.play('blip', 0.7, 300 + len * 3);
    },
    getCounter(api) {
      return api.variables.get('snakeLength', 8);
    },
    isFinished(api, params) {
      return api.variables.get('snakeLength', 8) >= (params.targetLength ?? 160);
    },
  },

  // =========================================================================
  // ORIGINAL 07: CAN 1 BALL CLEAR THE CIRCLE? (ERASER + PAINT)
  // =========================================================================
  {
    id: 'eraser-clear-paint',
    name: '07 — Can 1 ball CLEAR the circle? (Eraser)',
    category: 'original15',
    counterLabel: 'CLEARED %',
    defaultParams: {
      ballSpeed: 10.5,
      ballRadiusRatio: 0.12,
      targetClearedPct: 95,
    },
    paramDefs: [
      { key: 'ballSpeed', label: 'Eraser Speed', min: 3, max: 20, step: 0.5, defaultValue: 10.5 },
      { key: 'ballRadiusRatio', label: 'Eraser Size', min: 0.05, max: 0.22, step: 0.01, defaultValue: 0.12 },
      { key: 'targetClearedPct', label: 'Target Cleared %', min: 50, max: 99, step: 1, defaultValue: 95, unit: '%' },
    ],
    setup(_world, params, api) {
      const a = api.arena();
      const spd = params.ballSpeed ?? 10.5;
      api.spawnBall({
        x: a.cx - a.radius * 0.2,
        y: a.cy - a.radius * 0.15,
        radius: a.radius * (params.ballRadiusRatio ?? 0.12),
        vx: spd,
        vy: spd * 0.83,
        restitution: 1.0,
        friction: 0,
        frictionAir: 0,
        color: '#FFFFFF',
        name: 'ERASER',
        isEraser: true,
      });
    },
    onTick(api, _dt, params) {
      // Keep constant energetic speed so eraser covers the whole circle smoothly
      const spd = params.ballSpeed ?? 10.5;
      for (const b of api.allBalls()) {
        const cur = Math.hypot(b.velocity.x, b.velocity.y);
        if (cur > 0.01 && Math.abs(cur - spd) > 0.5) {
          const factor = spd / cur;
          b.velocity.x *= factor;
          b.velocity.y *= factor;
        }
      }
    },
    getCounter(api) {
      return Number(api.arena().paintClearedPct().toFixed(1));
    },
    isFinished(api, params) {
      return api.arena().paintClearedPct() >= (params.targetClearedPct ?? 95);
    },
  },

  // =========================================================================
  // ORIGINAL 08: EACH ESCAPED TRIANGLE SPAWNS 3 MORE
  // =========================================================================
  {
    id: 'escaped-triangles-x3',
    name: '08 — Each escaped triangle spawns 3 MORE',
    category: 'original15',
    counterLabel: 'TRIANGLES',
    defaultParams: {
      spawnCount: 3,
      targetCount: 240,
      gapRadiusMult: 1.04,
    },
    paramDefs: [
      { key: 'spawnCount', label: 'Spawns Per Escape', min: 2, max: 6, step: 1, defaultValue: 3 },
      { key: 'targetCount', label: 'Target Triangles', min: 20, max: 1200, step: 10, defaultValue: 240 },
    ],
    setup(_world, _params, api) {
      const a = api.arena();
      api.variables.set('escaped', 0);
      api.spawnObject({
        type: 'polygon',
        sides: 3,
        x: a.cx,
        y: a.cy - a.radius * 0.2,
        radius: a.radius * 0.085,
        vx: 4.5,
        vy: 3.2,
        restitution: 0.94,
        color: api.nextColor(0),
        name: 'TRIANGLE',
      });
    },
    onTick(api, _dt, params) {
      const a = api.arena();
      const spawnCount = Math.max(2, Math.min(6, Math.round(params.spawnCount ?? 3)));
      const balls = api.allBalls();
      for (const b of balls) {
        const d = Math.hypot(b.position.x - a.cx, b.position.y - a.cy);
        if (d > a.radius * 1.05) {
          const esc = api.variables.inc('escaped', 1);
          api.removeBody(b);
          if (!api.capReached()) {
            const newR = Math.max(a.radius * 0.036, (api.getMeta(b)?.radius ?? a.radius * 0.07) * 0.94);
            for (let i = 0; i < spawnCount; i++) {
              const ang = (esc * 1.1 + i * ((Math.PI * 2) / spawnCount));
              api.spawnObject({
                type: 'polygon',
                sides: 3,
                x: a.cx + Math.cos(ang) * a.radius * 0.18,
                y: a.cy - a.radius * 0.15 + Math.sin(ang) * a.radius * 0.18,
                radius: newR,
                vx: Math.cos(ang) * 4.5,
                vy: Math.sin(ang) * 4.5,
                restitution: 0.92,
                color: api.nextColor(esc * spawnCount + i),
                name: 'TRIANGLE',
              });
            }
          }
          api.audio.play('chime', 0.65, 520 + Math.min(800, esc * 12));
        }
      }
    },
    getCounter(api) {
      return api.count();
    },
    isFinished(api, params) {
      return api.count() >= (params.targetCount ?? 240);
    },
  },

  // =========================================================================
  // ORIGINAL 09: EVERY BOUNCE ADDS A SIDE UNTIL IT'S A CIRCLE
  // =========================================================================
  {
    id: 'polygon-add-side',
    name: '09 — Every bounce adds a SIDE until CIRCLE',
    category: 'original15',
    counterLabel: 'SIDES',
    defaultParams: {
      startSides: 3,
      targetSides: 36,
      speed: 8.5,
    },
    paramDefs: [
      { key: 'startSides', label: 'Starting Sides', min: 3, max: 8, step: 1, defaultValue: 3 },
      { key: 'targetSides', label: 'Circle Threshold Sides', min: 16, max: 64, step: 1, defaultValue: 36 },
      { key: 'speed', label: 'Speed', min: 3, max: 16, step: 0.5, defaultValue: 8.5 },
    ],
    setup(_world, params, api) {
      const a = api.arena();
      const sides = Math.max(3, Math.round(params.startSides ?? 3));
      const spd = params.speed ?? 8.5;
      api.variables.set('sides', sides);
      api.spawnObject({
        type: 'polygon',
        sides,
        x: a.cx,
        y: a.cy - a.radius * 0.15,
        radius: a.radius * 0.24,
        vx: spd,
        vy: -spd * 0.72,
        restitution: 1.0,
        friction: 0,
        frictionAir: 0,
        color: api.nextColor(0),
        name: 'POLY',
      });
    },
    onCollision(ev, api) {
      const poly = ev.metaA?.kind === 'dynamic' ? ev.bodyA : ev.metaB?.kind === 'dynamic' ? ev.bodyB : null;
      const other = ev.metaA?.kind === 'dynamic' ? ev.metaB : ev.metaA;
      if (!poly || other?.kind !== 'arena') return;
      const meta = api.getMeta(poly);
      if (!meta) return;
      const now = api.elapsed();
      if (now - meta.lastActionAt < 0.12) return;
      meta.lastActionAt = now;
      const nextSides = api.variables.inc('sides', 1);
      api.setBodySides(poly, nextSides);
      meta.color = api.nextColor(nextSides);
      api.audio.play('blip', 0.8, 280 + nextSides * 18);
    },
    getCounter(api) {
      return api.variables.get('sides', 3);
    },
    isFinished(api, params) {
      return api.variables.get('sides', 3) >= (params.targetSides ?? 36);
    },
  },

  // =========================================================================
  // ORIGINAL 10: WILL THEY ALL HIT THE SAME POINT? (TRAILS + TARGET)
  // =========================================================================
  {
    id: 'target-trails',
    name: '10 — Will they ALL hit the same point?',
    category: 'original15',
    counterLabel: 'HITS',
    defaultParams: {
      ballCount: 24,
      targetRadiusRatio: 0.11,
    },
    paramDefs: [
      { key: 'ballCount', label: 'Ball Count', min: 6, max: 60, step: 1, defaultValue: 24 },
      { key: 'targetRadiusRatio', label: 'Target Size Ratio', min: 0.05, max: 0.2, step: 0.01, defaultValue: 0.11 },
    ],
    setup(_world, params, api) {
      const a = api.arena();
      const count = Math.round(params.ballCount ?? 24);
      api.variables.set('hits', 0);
      api.variables.set('totalBalls', count);
      for (let i = 0; i < count; i++) {
        const frac = i / Math.max(1, count - 1);
        const ang = -Math.PI * 0.8 + frac * Math.PI * 0.6;
        api.spawnBall({
          x: a.cx + Math.cos(ang) * a.radius * 0.65,
          y: a.cy + Math.sin(ang) * a.radius * 0.65,
          radius: a.radius * 0.036,
          vx: Math.cos(ang + 1.35) * (4.2 + frac * 1.4),
          vy: Math.sin(ang + 1.35) * (4.2 + frac * 1.4),
          restitution: 0.99,
          friction: 0,
          frictionAir: 0.0005,
          color: api.nextColor(i),
          name: 'TRAIL_BALL',
          maxTrailLength: 48,
        });
      }
    },
    onTick(api, _dt, params) {
      const a = api.arena();
      const tx = a.cx;
      const ty = a.cy + a.radius * 0.22;
      const tr = a.radius * (params.targetRadiusRatio ?? 0.11);

      api.setCustomDraw((ctx) => {
        ctx.save();
        ctx.strokeStyle = '#FF2D2D';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(tx, ty, tr, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(tx, ty, tr * 0.5, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#FF2D2D';
        ctx.beginPath();
        ctx.arc(tx, ty, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });

      for (const b of api.allBalls()) {
        const meta = api.getMeta(b);
        if (!meta || meta.hitTarget) continue;
        if (Math.hypot(b.position.x - tx, b.position.y - ty) <= tr + meta.radius) {
          meta.hitTarget = true;
          meta.color = '#FFD700';
          const hits = api.variables.inc('hits', 1);
          api.audio.play('chime', 0.65, 420 + hits * 28);
        }
      }
    },
    getCounter(api) {
      return api.variables.get('hits', 0);
    },
    isFinished(api) {
      return api.variables.get('hits', 0) >= api.variables.get('totalBalls', 24);
    },
  },

  // =========================================================================
  // ORIGINAL 11: EVERY CELL SPLITS IN TWO UNTIL FULL
  // =========================================================================
  {
    id: 'cell-mitosis',
    name: '11 — Every cell SPLITS in two until FULL',
    category: 'original15',
    counterLabel: 'CELLS',
    defaultParams: {
      splitInterval: 2.8,
      targetFillPct: 80,
      targetCells: 512,
    },
    paramDefs: [
      { key: 'splitInterval', label: 'Mitosis Interval', min: 1, max: 6, step: 0.2, defaultValue: 2.8, unit: 's' },
      { key: 'targetFillPct', label: 'Fill Target', min: 50, max: 90, step: 1, defaultValue: 80, unit: '%' },
      { key: 'targetCells', label: 'Cell Cap Target', min: 64, max: 1024, step: 32, defaultValue: 512 },
    ],
    setup(_world, _params, api) {
      const a = api.arena();
      api.variables.set('nextSplitAt', 1.8);
      api.variables.set('gen', 0);
      api.spawnBall({
        x: a.cx,
        y: a.cy,
        radius: a.radius * 0.13,
        vx: 1.5,
        vy: -1.1,
        restitution: 0.82,
        frictionAir: 0.015,
        color: api.nextColor(0),
        name: 'CELL',
      });
    },
    onTick(api, _dt, params) {
      const now = api.elapsed();
      const nextAt = api.variables.get('nextSplitAt', 1.8);
      if (now < nextAt || api.capReached()) return;
      api.variables.set('nextSplitAt', now + (params.splitInterval ?? 2.8));
      const gen = api.variables.inc('gen', 1);
      const a = api.arena();
      const cells = [...api.allBalls()];

      for (const b of cells) {
        if (api.capReached()) break;
        const meta = api.getMeta(b);
        if (!meta) continue;
        const newR = Math.max(a.radius * 0.032, meta.radius * 0.82);
        const ang = (gen * 1.7 + b.id) % (Math.PI * 2);
        api.removeBody(b);
        for (const dir of [-1, 1]) {
          api.spawnBall({
            x: b.position.x + Math.cos(ang) * newR * 0.85 * dir,
            y: b.position.y + Math.sin(ang) * newR * 0.85 * dir,
            radius: newR,
            vx: Math.cos(ang) * 2.2 * dir,
            vy: Math.sin(ang) * 2.2 * dir,
            restitution: 0.8,
            frictionAir: 0.015,
            color: api.nextColor(gen),
            name: 'CELL',
          });
        }
      }
      api.audio.play('pop', 0.8, 280 + gen * 55);
    },
    getCounter(api) {
      return api.count();
    },
    isFinished(api, params) {
      return (
        api.count() >= (params.targetCells ?? 512) ||
        api.arena().filledPct() >= (params.targetFillPct ?? 80)
      );
    },
  },

  // =========================================================================
  // ORIGINAL 12: EVERY TIME IT FILLS, IT SPLITS AGAIN (SQUARES)
  // =========================================================================
  {
    id: 'squares-fill-split',
    name: '12 — Every time it fills, it SPLITS again (Squares)',
    category: 'original15',
    counterLabel: 'SQUARES',
    defaultParams: {
      spawnRate: 14,
      targetSquares: 320,
    },
    paramDefs: [
      { key: 'spawnRate', label: 'Drop Rate', min: 2, max: 35, step: 1, defaultValue: 14, unit: '/s' },
      { key: 'targetSquares', label: 'Target Squares', min: 40, max: 1200, step: 20, defaultValue: 320 },
    ],
    setup(_world, _params, api) {
      api.variables.set('acc', 0);
      api.variables.set('splits', 0);
      api.variables.set('sizeRatio', 0.14);
    },
    onTick(api, dt, params) {
      const a = api.arena();
      const rate = params.spawnRate ?? 14;
      let acc = api.variables.get('acc', 0) + dt * rate;
      const curSize = api.variables.get('sizeRatio', 0.14);

      if (api.arena().filledPct() >= 58 && curSize > 0.048 && !api.capReached()) {
        const nextSize = Math.max(0.045, curSize * 0.68);
        api.variables.set('sizeRatio', nextSize);
        const sp = api.variables.inc('splits', 1);
        const existing = [...api.allBalls()];
        for (const b of existing) {
          if (api.capReached()) break;
          api.removeBody(b);
          const side = a.radius * nextSize * 2;
          for (const ox of [-0.5, 0.5]) {
            api.spawnObject({
              type: 'box',
              x: b.position.x + ox * side * 0.6,
              y: b.position.y,
              radius: a.radius * nextSize,
              width: side,
              height: side,
              vx: ox * 2.5,
              vy: -3.5,
              restitution: 0.45,
              color: api.nextColor(sp),
              name: 'SQUARE',
            });
          }
        }
        api.audio.play('pop', 0.9, 260 + sp * 90);
        api.triggerFlash();
      }

      while (acc >= 1 && !api.capReached()) {
        acc -= 1;
        const side = a.radius * curSize * 2;
        const n = api.count();
        api.spawnObject({
          type: 'box',
          x: a.cx + (((n % 9) - 4) * a.radius * 0.14),
          y: a.cy - a.radius * 0.72,
          radius: a.radius * curSize,
          width: side,
          height: side,
          vx: ((n % 3) - 1) * 0.8,
          vy: 2,
          restitution: 0.4,
          color: api.nextColor(api.variables.get('splits', 0) + (n % 3)),
          name: 'SQUARE',
        });
      }
      api.variables.set('acc', acc);
    },
    getCounter(api) {
      return api.count();
    },
    isFinished(api, params) {
      return api.count() >= (params.targetSquares ?? 320) || api.arena().filledPct() >= 82;
    },
  },

  // =========================================================================
  // ORIGINAL 13: EVERY CIRCLE GROWS UNTIL IT TOUCHES ANOTHER
  // =========================================================================
  {
    id: 'circle-packing-grow',
    name: '13 — Every circle GROWS until it TOUCHES another',
    category: 'original15',
    counterLabel: 'CIRCLES',
    defaultParams: {
      spawnRate: 8,
      growRate: 38,
      targetCircles: 180,
    },
    paramDefs: [
      { key: 'spawnRate', label: 'Seed Rate', min: 1, max: 25, step: 1, defaultValue: 8, unit: '/s' },
      { key: 'growRate', label: 'Growth Speed', min: 8, max: 90, step: 2, defaultValue: 38, unit: 'px/s' },
      { key: 'targetCircles', label: 'Target Circles', min: 30, max: 500, step: 10, defaultValue: 180 },
    ],
    setup(_world, _params, api) {
      api.variables.set('acc', 0);
      api.variables.set('seed', 1);
    },
    onTick(api, dt, params) {
      const a = api.arena();
      const rate = params.spawnRate ?? 8;
      const growRate = params.growRate ?? 38;
      let acc = api.variables.get('acc', 0) + dt * rate;
      const all = api.allBalls();

      // Grow non-frozen circles until touching another circle or arena boundary
      for (const b of all) {
        const m = api.getMeta(b);
        if (!m || m.isFrozen) continue;
        const distCenter = Math.hypot(b.position.x - a.cx, b.position.y - a.cy);
        if (distCenter + m.radius >= a.radius * 0.94) {
          m.isFrozen = true;
          continue;
        }
        let touched = false;
        for (const other of all) {
          if (other === b) continue;
          const om = api.getMeta(other);
          if (!om) continue;
          const d = Math.hypot(b.position.x - other.position.x, b.position.y - other.position.y);
          if (d <= m.radius + om.radius + 2.5) {
            touched = true;
            break;
          }
        }
        if (touched) {
          m.isFrozen = true;
          api.audio.play('blip', 0.4, 340 + Math.min(700, all.length * 4));
        } else {
          api.resizeBody(b, m.radius + growRate * dt);
        }
      }

      // Deterministic pseudo-random packing placement
      while (acc >= 1 && !api.capReached()) {
        acc -= 1;
        let placed = false;
        for (let attempt = 0; attempt < 16; attempt++) {
          const s = api.variables.inc('seed', 1);
          const ang = s * 2.399963; // golden angle
          const rad = Math.sqrt(((s * 7919) % 1000) / 1000) * a.radius * 0.86;
          const px = a.cx + Math.cos(ang) * rad;
          const py = a.cy + Math.sin(ang) * rad;
          const minR = a.radius * 0.024;

          let clear = true;
          for (const other of api.allBalls()) {
            const om = api.getMeta(other);
            if (!om) continue;
            if (Math.hypot(px - other.position.x, py - other.position.y) < om.radius + minR + 4) {
              clear = false;
              break;
            }
          }
          if (clear) {
            api.spawnBall({
              x: px,
              y: py,
              radius: minR,
              isStatic: true,
              color: api.nextColor(api.count()),
              name: 'CIRCLE',
            });
            placed = true;
            break;
          }
        }
        if (!placed) break;
      }
      api.variables.set('acc', acc);
    },
    getCounter(api) {
      return api.count();
    },
    isFinished(api, params) {
      return api.count() >= (params.targetCircles ?? 180) || api.arena().filledPct() >= 76;
    },
  },

  // =========================================================================
  // ORIGINAL 14: EVERY BALL IT EATS COMES OUT AS 3 (CHOMPER)
  // =========================================================================
  {
    id: 'chomper-eats-3',
    name: '14 — Every ball it EATS comes out as 3 (Chomper)',
    category: 'original15',
    counterLabel: 'BALLS',
    defaultParams: {
      chompPeriod: 1.6,
      spitCount: 3,
      targetBalls: 320,
    },
    paramDefs: [
      { key: 'chompPeriod', label: 'Chomp Period', min: 0.6, max: 4, step: 0.1, defaultValue: 1.6, unit: 's' },
      { key: 'spitCount', label: 'Output Per Eat', min: 2, max: 5, step: 1, defaultValue: 3 },
      { key: 'targetBalls', label: 'Target Balls', min: 40, max: 1200, step: 10, defaultValue: 320 },
    ],
    setup(_world, _params, api) {
      const a = api.arena();
      api.variables.set('eaten', 0);
      api.spawnBall({
        x: a.cx - a.radius * 0.4,
        y: a.cy - a.radius * 0.35,
        radius: a.radius * 0.085,
        vx: 4.5,
        vy: 1.2,
        restitution: 0.9,
        color: api.nextColor(0),
        name: 'BALL',
      });
    },
    onTick(api, _dt, params) {
      const a = api.arena();
      const now = api.elapsed();
      const period = params.chompPeriod ?? 1.6;
      const mouthOpen = (Math.sin((now / period) * Math.PI * 2) + 1) * 0.5; // 0..1
      const cx = a.cx;
      const cy = a.cy;
      const mr = a.radius * 0.19;

      api.setCustomDraw((ctx) => {
        ctx.save();
        ctx.translate(cx, cy);
        const jaw = 0.15 + mouthOpen * 0.65;
        ctx.fillStyle = '#FF2D2D';
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.arc(0, 0, mr, jaw, Math.PI * 2 - jaw);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 3;
        ctx.stroke();
        // Eye
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(-mr * 0.15, -mr * 0.45, mr * 0.16, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#000000';
        ctx.beginPath();
        ctx.arc(-mr * 0.1, -mr * 0.45, mr * 0.08, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });

      if (mouthOpen < 0.35 || api.capReached()) return;
      const spitCount = Math.max(2, Math.min(5, Math.round(params.spitCount ?? 3)));
      let eatenThisTick = 0;

      for (const b of api.allBalls()) {
        if (eatenThisTick >= 3 || api.capReached()) break;
        const meta = api.getMeta(b);
        if (!meta || now - meta.lastActionAt < 1.1) continue;
        const d = Math.hypot(b.position.x - cx, b.position.y - cy);
        if (d <= mr + meta.radius * 0.6) {
          const e = api.variables.inc('eaten', 1);
          const newR = Math.max(a.radius * 0.032, meta.radius * 0.88);
          api.removeBody(b);
          for (let i = 0; i < spitCount; i++) {
            const ang = (i - (spitCount - 1) / 2) * 0.45;
            const child = api.spawnBall({
              x: cx + Math.cos(ang) * (mr + newR * 1.4),
              y: cy + Math.sin(ang) * (mr + newR * 1.4),
              radius: newR,
              vx: Math.cos(ang) * 7.5,
              vy: Math.sin(ang) * 7.5 - 1.5,
              restitution: 0.9,
              color: api.nextColor(e * spitCount + i),
              name: 'BALL',
            });
            if (child) {
              const cm = api.getMeta(child);
              if (cm) cm.lastActionAt = now;
            }
          }
          api.audio.play('pop', 0.8, 250 + Math.min(800, api.count() * 2.5));
          eatenThisTick++;
        }
      }
    },
    getCounter(api) {
      return api.count();
    },
    isFinished(api, params) {
      return api.count() >= (params.targetBalls ?? 320);
    },
  },

  // =========================================================================
  // ORIGINAL 15: SAME SIZE BALLS MERGE — CAN 512 BECOME ONE?
  // =========================================================================
  {
    id: 'merge-512-to-1',
    name: '15 — Same size balls MERGE — 512 → 1',
    category: 'original15',
    counterLabel: 'BALLS LEFT',
    defaultParams: {
      startCount: 512,
      attractForce: 0.00055,
      sizeGrowth: 1.24,
    },
    paramDefs: [
      { key: 'startCount', label: 'Starting Balls (Power of 2)', min: 16, max: 512, step: 16, defaultValue: 512 },
      { key: 'attractForce', label: 'Center Pull Strength', min: 0.0001, max: 0.002, step: 0.00005, defaultValue: 0.00055 },
      { key: 'sizeGrowth', label: 'Merge Radius Multiplier', min: 1.1, max: 1.42, step: 0.02, defaultValue: 1.24 },
    ],
    setup(_world, params, api) {
      const a = api.arena();
      const count = Math.max(2, Math.round(params.startCount ?? 512));
      const baseR = Math.max(4.5, a.radius * 0.025);
      api.variables.set('merges', 0);

      for (let i = 0; i < count; i++) {
        // Golden spiral packing inside arena so all 512 start cleanly inside!
        const frac = (i + 0.5) / count;
        const r = Math.sqrt(frac) * a.radius * 0.84;
        const ang = i * 2.39996323;
        api.spawnBall({
          x: a.cx + Math.cos(ang) * r,
          y: a.cy + Math.sin(ang) * r,
          radius: baseR,
          vx: (Math.cos(ang + 1.5) * 1.4),
          vy: (Math.sin(ang + 1.5) * 1.4),
          restitution: 0.65,
          friction: 0.02,
          frictionAir: 0.006,
          tier: 0,
          color: api.nextColor(0, 0),
          name: 'MERGE_BALL',
        });
      }
    },
    onTick(api, _dt, params) {
      const a = api.arena();
      const balls = api.allBalls();
      if (balls.length <= 1) return;

      const growth = params.sizeGrowth ?? 1.24;
      const pull = params.attractForce ?? 0.00055;

      // Group balls by tier so same-tier balls actively seek each other & merge cleanly to 1
      const byTier = new Map<number, Matter.Body[]>();
      for (const b of balls) {
        const m = api.getMeta(b);
        if (!m) continue;
        const list = byTier.get(m.tier) ?? [];
        list.push(b);
        byTier.set(m.tier, list);
      }

      const removed = new Set<number>();
      let mergesThisTick = 0;
      const maxMergesPerTick = Math.max(4, Math.ceil(balls.length * 0.04));

      for (const [tier, group] of byTier.entries()) {
        for (let i = 0; i < group.length; i++) {
          const b1 = group[i];
          if (removed.has(b1.id)) continue;
          const m1 = api.getMeta(b1);
          if (!m1) continue;

          // Gentle gravity swirl toward center + attraction to nearest same-tier partner
          const dxC = a.cx - b1.position.x;
          const dyC = a.cy - b1.position.y;
          b1.force.x += dxC * pull * b1.mass * 0.12;
          b1.force.y += dyC * pull * b1.mass * 0.12;

          let nearest: Matter.Body | null = null;
          let bestDist = Infinity;
          for (let j = i + 1; j < group.length; j++) {
            const b2 = group[j];
            if (removed.has(b2.id)) continue;
            const d = Math.hypot(b2.position.x - b1.position.x, b2.position.y - b1.position.y);
            if (d < bestDist) {
              bestDist = d;
              nearest = b2;
            }
          }

          if (nearest) {
            const m2 = api.getMeta(nearest);
            const touchDist = (m1.radius + (m2?.radius ?? m1.radius)) * 1.18;
            if (bestDist <= touchDist && mergesThisTick < maxMergesPerTick) {
              removed.add(b1.id);
              removed.add(nearest.id);
              const nextTier = tier + 1;
              const newR = Math.min(a.radius * 0.42, m1.radius * growth);
              const mx = (b1.position.x + nearest.position.x) * 0.5;
              const my = (b1.position.y + nearest.position.y) * 0.5;
              api.removeBody(b1);
              api.removeBody(nearest);
              const isFinalGold = balls.length - 1 === 1;
              api.spawnBall({
                x: mx,
                y: my,
                radius: isFinalGold ? a.radius * 0.34 : newR,
                vx: (b1.velocity.x + nearest.velocity.x) * 0.45,
                vy: (b1.velocity.y + nearest.velocity.y) * 0.45,
                restitution: 0.72,
                frictionAir: 0.008,
                tier: nextTier,
                color: isFinalGold ? '#FFD700' : api.nextColor(nextTier, nextTier),
                name: 'MERGE_BALL',
              });
              api.variables.inc('merges', 1);
              api.audio.play('thunk', 0.75, 160 + nextTier * 42);
              mergesThisTick++;
            } else {
              // Gentle attraction between same-tier partners so final pairs always meet
              const dx = nearest.position.x - b1.position.x;
              const dy = nearest.position.y - b1.position.y;
              const inv = 1 / Math.max(1, bestDist);
              const pairBoost = group.length <= 8 ? 3.2 : 1.0;
              b1.force.x += dx * inv * pull * b1.mass * 18 * pairBoost;
              b1.force.y += dy * inv * pull * b1.mass * 18 * pairBoost;
              nearest.force.x -= dx * inv * pull * nearest.mass * 18 * pairBoost;
              nearest.force.y -= dy * inv * pull * nearest.mass * 18 * pairBoost;
            }
          }
        }
      }
    },
    getCounter(api) {
      return api.count();
    },
    isFinished(api) {
      return api.count() <= 1 && api.elapsed() > 0.5;
    },
  },

  // =========================================================================
  // CREATOR MODE 1: MUSIC SYNC (BALLENGINE SIGNATURE)
  // =========================================================================
  {
    id: 'creator-music-sync',
    name: 'Creator — Music Sync',
    category: 'creator',
    counterLabel: 'NOTES',
    defaultParams: {
      speed: 9.5,
      growPerNote: 1.5,
      targetNotes: 64,
    },
    paramDefs: [
      { key: 'speed', label: 'Ball Speed', min: 3, max: 18, step: 0.5, defaultValue: 9.5 },
      { key: 'growPerNote', label: 'Grow Per Note', min: 0, max: 6, step: 0.5, defaultValue: 1.5, unit: 'px' },
      { key: 'targetNotes', label: 'Target Notes', min: 16, max: 200, step: 4, defaultValue: 64 },
    ],
    setup(_world, params, api) {
      const a = api.arena();
      const spd = params.speed ?? 9.5;
      api.variables.set('notes', 0);
      api.spawnBall({
        x: a.cx - a.radius * 0.25,
        y: a.cy - a.radius * 0.3,
        radius: a.radius * 0.085,
        vx: spd,
        vy: -spd * 0.6,
        restitution: 1.0,
        friction: 0,
        frictionAir: 0,
        color: '#00F5D4',
        name: 'NOTE_BALL',
        maxTrailLength: 42,
      });
    },
    onCollision(ev, api) {
      const ball = ev.metaA?.kind === 'dynamic' ? ev.bodyA : ev.metaB?.kind === 'dynamic' ? ev.bodyB : null;
      const other = ev.metaA?.kind === 'dynamic' ? ev.metaB : ev.metaA;
      if (!ball || other?.kind !== 'arena') return;
      const meta = api.getMeta(ball);
      if (!meta) return;
      const now = api.elapsed();
      if (now - meta.lastActionAt < 0.07) return;
      meta.lastActionAt = now;
      const notes = api.variables.inc('notes', 1);
      meta.color = api.nextColor(notes);
    },
    getCounter(api) {
      return api.variables.get('notes', 0);
    },
    isFinished(api, params) {
      return api.variables.get('notes', 0) >= (params.targetNotes ?? 64);
    },
  },

  // =========================================================================
  // CREATOR MODE 2: ACCUMULATE
  // =========================================================================
  {
    id: 'creator-accumulate',
    name: 'Creator — Accumulate',
    category: 'creator',
    counterLabel: 'COLLECTED',
    defaultParams: {
      foodCount: 80,
      collectorSpeed: 7.5,
    },
    paramDefs: [
      { key: 'foodCount', label: 'Pellets to Collect', min: 20, max: 250, step: 10, defaultValue: 80 },
      { key: 'collectorSpeed', label: 'Collector Speed', min: 3, max: 15, step: 0.5, defaultValue: 7.5 },
    ],
    setup(_world, params, api) {
      const a = api.arena();
      const count = Math.round(params.foodCount ?? 80);
      const spd = params.collectorSpeed ?? 7.5;
      api.variables.set('collected', 0);
      api.variables.set('totalFood', count);
      api.spawnBall({
        x: a.cx,
        y: a.cy,
        radius: a.radius * 0.085,
        vx: spd,
        vy: spd * 0.78,
        restitution: 1.0,
        friction: 0,
        frictionAir: 0,
        color: '#FF2D2D',
        name: 'COLLECTOR',
        isCollector: true,
      });
      for (let i = 0; i < count; i++) {
        const frac = (i + 1) / (count + 1);
        const r = Math.sqrt(frac) * a.radius * 0.82;
        const ang = i * 2.39996;
        if (r < a.radius * 0.15) continue;
        api.spawnBall({
          x: a.cx + Math.cos(ang) * r,
          y: a.cy + Math.sin(ang) * r,
          radius: a.radius * 0.025,
          isStatic: true,
          color: api.nextColor(i),
          name: 'PELLET',
        });
      }
    },
    onTick(api) {
      const a = api.arena();
      const all = api.allBalls();
      const collector = all.find((b) => api.getMeta(b)?.isCollector);
      if (!collector) return;
      const cm = api.getMeta(collector);
      if (!cm) return;
      for (const b of all) {
        if (b === collector) continue;
        const bm = api.getMeta(b);
        if (!bm) continue;
        const d = Math.hypot(b.position.x - collector.position.x, b.position.y - collector.position.y);
        if (d <= cm.radius + bm.radius + 3) {
          api.removeBody(b);
          const c = api.variables.inc('collected', 1);
          api.resizeBody(collector, Math.min(a.radius * 0.45, cm.radius + a.radius * 0.004));
          api.audio.play('pop', 0.65, 320 + c * 9);
        }
      }
    },
    getCounter(api) {
      return api.variables.get('collected', 0);
    },
    isFinished(api) {
      return api.count() <= 1 && api.elapsed() > 0.5;
    },
  },

  // =========================================================================
  // CREATOR MODE 3: ESCAPE
  // =========================================================================
  {
    id: 'creator-escape',
    name: 'Creator — Escape',
    category: 'creator',
    counterLabel: 'ESCAPED',
    defaultParams: {
      racerCount: 40,
      targetEscaped: 30,
    },
    paramDefs: [
      { key: 'racerCount', label: 'Racers', min: 10, max: 120, step: 5, defaultValue: 40 },
      { key: 'targetEscaped', label: 'Escape Target', min: 5, max: 120, step: 5, defaultValue: 30 },
    ],
    setup(_world, params, api) {
      const a = api.arena();
      const n = Math.round(params.racerCount ?? 40);
      api.variables.set('escaped', 0);
      for (let i = 0; i < n; i++) {
        const ang = (i / n) * Math.PI * 2;
        api.spawnBall({
          x: a.cx + Math.cos(ang) * a.radius * 0.45,
          y: a.cy + Math.sin(ang) * a.radius * 0.45,
          radius: a.radius * 0.042,
          vx: Math.cos(ang + 1.2) * 6,
          vy: Math.sin(ang + 1.2) * 6,
          restitution: 0.96,
          color: api.nextColor(i),
          name: 'RACER',
        });
      }
    },
    onTick(api) {
      const a = api.arena();
      for (const b of api.allBalls()) {
        if (Math.hypot(b.position.x - a.cx, b.position.y - a.cy) > a.radius * 1.06) {
          const e = api.variables.inc('escaped', 1);
          api.removeBody(b);
          api.audio.play('chime', 0.7, 480 + e * 20);
        }
      }
    },
    getCounter(api) {
      return api.variables.get('escaped', 0);
    },
    isFinished(api, params) {
      return api.variables.get('escaped', 0) >= (params.targetEscaped ?? 30) || api.count() === 0;
    },
  },

  // =========================================================================
  // CREATOR MODE 4: MERGE EVOLUTION
  // =========================================================================
  {
    id: 'creator-merge-evolution',
    name: 'Creator — Merge Evolution',
    category: 'creator',
    counterLabel: 'TOP TIER',
    defaultParams: {
      spawnRate: 5,
      targetTier: 6,
    },
    paramDefs: [
      { key: 'spawnRate', label: 'Spawn Rate', min: 1, max: 15, step: 0.5, defaultValue: 5, unit: '/s' },
      { key: 'targetTier', label: 'Gold Evolution Tier', min: 4, max: 8, step: 1, defaultValue: 6 },
    ],
    setup(_world, _params, api) {
      api.variables.set('acc', 0);
      api.variables.set('maxTier', 1);
    },
    onTick(api, dt, params) {
      const a = api.arena();
      let acc = api.variables.get('acc', 0) + dt * (params.spawnRate ?? 5);
      while (acc >= 1 && !api.capReached() && api.count() < 120) {
        acc -= 1;
        const n = api.count();
        api.spawnBall({
          x: a.cx + (((n % 7) - 3) * a.radius * 0.16),
          y: a.cy - a.radius * 0.65,
          radius: a.radius * 0.045,
          vx: ((n % 5) - 2) * 1.2,
          vy: 2,
          tier: 1,
          color: api.nextColor(1, 1),
          name: 'EVO',
        });
      }
      api.variables.set('acc', acc);

      const balls = api.allBalls();
      const removed = new Set<number>();
      for (let i = 0; i < balls.length; i++) {
        const b1 = balls[i];
        if (removed.has(b1.id)) continue;
        const m1 = api.getMeta(b1);
        if (!m1) continue;
        for (let j = i + 1; j < balls.length; j++) {
          const b2 = balls[j];
          if (removed.has(b2.id)) continue;
          const m2 = api.getMeta(b2);
          if (!m2 || m2.tier !== m1.tier) continue;
          if (Math.hypot(b1.position.x - b2.position.x, b1.position.y - b2.position.y) <= m1.radius + m2.radius + 2) {
            removed.add(b1.id);
            removed.add(b2.id);
            const nextTier = m1.tier + 1;
            const targetTier = params.targetTier ?? 6;
            api.removeBody(b1);
            api.removeBody(b2);
            api.spawnBall({
              x: (b1.position.x + b2.position.x) * 0.5,
              y: (b1.position.y + b2.position.y) * 0.5,
              radius: Math.min(a.radius * 0.34, m1.radius * 1.28),
              vx: (b1.velocity.x + b2.velocity.x) * 0.5,
              vy: -2.2,
              tier: nextTier,
              color: nextTier >= targetTier ? '#FFD700' : api.nextColor(nextTier, nextTier),
              name: 'EVO',
            });
            if (nextTier > api.variables.get('maxTier', 1)) {
              api.variables.set('maxTier', nextTier);
            }
            api.audio.play('thunk', 0.75, 180 + nextTier * 65);
            break;
          }
        }
      }
    },
    getCounter(api) {
      return api.variables.get('maxTier', 1);
    },
    isFinished(api, params) {
      return api.variables.get('maxTier', 1) >= (params.targetTier ?? 6);
    },
  },

  // =========================================================================
  // CREATOR MODE 5: MARBLE RACE
  // =========================================================================
  {
    id: 'creator-marble-race',
    name: 'Creator — Marble Race',
    category: 'creator',
    counterLabel: 'FINISHED',
    defaultParams: {
      marbleCount: 6,
    },
    paramDefs: [
      { key: 'marbleCount', label: 'Marbles', min: 2, max: 6, step: 1, defaultValue: 6 },
    ],
    setup(_world, params, api) {
      const a = api.arena();
      const n = Math.max(2, Math.min(6, Math.round(params.marbleCount ?? 6)));
      api.variables.set('finished', 0);
      // Spawn pegs inside arena
      for (let row = 0; row < 4; row++) {
        const cols = 4 + (row % 2);
        for (let col = 0; col < cols; col++) {
          const px = a.cx + ((col - (cols - 1) / 2) * a.radius * 0.36);
          const py = a.cy - a.radius * 0.35 + row * a.radius * 0.25;
          api.spawnBall({
            x: px,
            y: py,
            radius: a.radius * 0.032,
            isStatic: true,
            color: '#475569',
            name: 'PEG',
          });
        }
      }
      for (let i = 0; i < n; i++) {
        api.spawnBall({
          x: a.cx + (i - (n - 1) / 2) * a.radius * 0.2,
          y: a.cy - a.radius * 0.75,
          radius: a.radius * 0.052,
          vx: ((i % 2) * 2 - 1) * 1.4,
          vy: 0.5,
          restitution: 0.72,
          color: api.nextColor(i),
          name: `MARBLE_${i + 1}`,
          maxTrailLength: 28,
        });
      }
    },
    onTick(api) {
      const a = api.arena();
      const finishY = a.cy + a.radius * 0.72;
      api.setCustomDraw((ctx) => {
        ctx.save();
        ctx.strokeStyle = '#FF2D2D';
        ctx.lineWidth = 4;
        ctx.setLineDash([12, 10]);
        ctx.beginPath();
        ctx.moveTo(a.cx - a.radius * 0.75, finishY);
        ctx.lineTo(a.cx + a.radius * 0.75, finishY);
        ctx.stroke();
        ctx.restore();
      });

      for (const b of api.allBalls()) {
        const m = api.getMeta(b);
        if (!m || b.isStatic || m.hitTarget) continue;
        if (b.position.y >= finishY) {
          m.hitTarget = true;
          const fin = api.variables.inc('finished', 1);
          api.audio.play('chime', 0.85, 520 + fin * 70);
        }
      }
    },
    getCounter(api) {
      return api.variables.get('finished', 0);
    },
    isFinished(api, params) {
      return api.variables.get('finished', 0) >= Math.round(params.marbleCount ?? 6);
    },
  },

  // =========================================================================
  // CREATOR MODE 6: WAVE
  // =========================================================================
  {
    id: 'creator-wave',
    name: 'Creator — Wave',
    category: 'creator',
    counterLabel: 'WAVE',
    defaultParams: {
      wavePeriod: 3.0,
      maxWaves: 8,
    },
    paramDefs: [
      { key: 'wavePeriod', label: 'Wave Interval', min: 1, max: 8, step: 0.5, defaultValue: 3.0, unit: 's' },
      { key: 'maxWaves', label: 'Total Waves', min: 3, max: 15, step: 1, defaultValue: 8 },
    ],
    setup(_world, _params, api) {
      api.variables.set('wave', 0);
      api.variables.set('nextWaveAt', 0.2);
    },
    onTick(api, _dt, params) {
      const now = api.elapsed();
      if (now < api.variables.get('nextWaveAt', 0.2) || api.capReached()) return;
      const w = api.variables.inc('wave', 1);
      api.variables.set('nextWaveAt', now + (params.wavePeriod ?? 3.0));
      const a = api.arena();
      const count = w * 6;
      for (let i = 0; i < count; i++) {
        if (api.capReached()) break;
        const ang = (i / count) * Math.PI * 2;
        api.spawnBall({
          x: a.cx + Math.cos(ang) * a.radius * 0.22,
          y: a.cy - a.radius * 0.45 + Math.sin(ang) * a.radius * 0.14,
          radius: a.radius * 0.038,
          vx: Math.cos(ang) * 4.5,
          vy: Math.sin(ang) * 4.5 + 1.5,
          restitution: 0.85,
          color: api.nextColor(w),
          name: 'WAVE_BALL',
        });
      }
      api.audio.play('drop', 0.8, 280 + w * 65);
    },
    getCounter(api) {
      return api.variables.get('wave', 0);
    },
    isFinished(api, params) {
      return api.variables.get('wave', 0) >= (params.maxWaves ?? 8) && api.elapsed() > (params.maxWaves ?? 8) * (params.wavePeriod ?? 3.0);
    },
  },

  // =========================================================================
  // CREATOR MODE 7: DRAWER (COLOR COMPARTMENT SORTING)
  // =========================================================================
  {
    id: 'creator-drawer',
    name: 'Creator — Drawer (Color Sorter)',
    category: 'creator',
    counterLabel: 'SORTED',
    defaultParams: {
      ballCount: 60,
    },
    paramDefs: [
      { key: 'ballCount', label: 'Objects to Sort', min: 20, max: 200, step: 10, defaultValue: 60 },
    ],
    setup(_world, params, api) {
      const a = api.arena();
      const n = Math.round(params.ballCount ?? 60);
      const colors = ['#FF2D55', '#00C7BE', '#FFD166'];
      api.variables.set('sorted', 0);
      for (let i = 0; i < n; i++) {
        const team = i % 3;
        api.spawnBall({
          x: a.cx + (((i * 37) % 100) / 100 - 0.5) * a.radius * 1.1,
          y: a.cy - a.radius * 0.65 + (i % 5) * a.radius * 0.06,
          radius: a.radius * 0.04,
          vx: ((i % 3) - 1) * 1.5,
          vy: 1,
          restitution: 0.45,
          team,
          color: colors[team],
          name: `SORT_${team}`,
        });
      }
    },
    onTick(api) {
      const a = api.arena();
      const colW = (a.radius * 1.6) / 3;
      const startX = a.cx - a.radius * 0.8;
      const colors = ['#FF2D55', '#00C7BE', '#FFD166'];

      api.setCustomDraw((ctx) => {
        ctx.save();
        for (let i = 0; i < 3; i++) {
          ctx.fillStyle = `${colors[i]}22`;
          ctx.fillRect(startX + i * colW, a.cy + a.radius * 0.15, colW, a.radius * 0.72);
          ctx.strokeStyle = colors[i];
          ctx.lineWidth = 2;
          ctx.strokeRect(startX + i * colW, a.cy + a.radius * 0.15, colW, a.radius * 0.72);
        }
        ctx.restore();
      });

      let sorted = 0;
      for (const b of api.allBalls()) {
        const m = api.getMeta(b);
        if (!m) continue;
        const targetX = startX + (m.team + 0.5) * colW;
        const dx = targetX - b.position.x;
        b.force.x += dx * 0.000018 * b.mass;
        if (b.position.y > a.cy + a.radius * 0.15 && Math.abs(dx) < colW * 0.48) {
          sorted++;
        }
      }
      api.variables.set('sorted', sorted);
    },
    getCounter(api) {
      return api.variables.get('sorted', 0);
    },
    isFinished(api, params) {
      return api.variables.get('sorted', 0) >= Math.round((params.ballCount ?? 60) * 0.92);
    },
  },

  // =========================================================================
  // CREATOR MODE 8: VERSUS (TWO TEAMS CONVERT ON COLLISION)
  // =========================================================================
  {
    id: 'creator-versus',
    name: 'Creator — Versus (Team Clash)',
    category: 'creator',
    counterLabel: 'RED TEAM',
    defaultParams: {
      teamSize: 28,
      speed: 6.5,
    },
    paramDefs: [
      { key: 'teamSize', label: 'Balls Per Team', min: 8, max: 80, step: 4, defaultValue: 28 },
      { key: 'speed', label: 'Clash Speed', min: 3, max: 14, step: 0.5, defaultValue: 6.5 },
    ],
    setup(_world, params, api) {
      const a = api.arena();
      const n = Math.round(params.teamSize ?? 28);
      const spd = params.speed ?? 6.5;
      api.variables.set('redCount', n);
      api.variables.set('blueCount', n);

      for (let i = 0; i < n; i++) {
        api.spawnBall({
          x: a.cx - a.radius * 0.45 + ((i % 4) - 1.5) * a.radius * 0.12,
          y: a.cy + (Math.floor(i / 4) - n / 8) * a.radius * 0.11,
          radius: a.radius * 0.044,
          vx: spd * 0.8,
          vy: ((i % 5) - 2) * 1.4,
          restitution: 1.0,
          friction: 0,
          frictionAir: 0,
          team: 0,
          color: '#FF2D2D',
          name: 'TEAM_RED',
        });
        api.spawnBall({
          x: a.cx + a.radius * 0.45 + ((i % 4) - 1.5) * a.radius * 0.12,
          y: a.cy + (Math.floor(i / 4) - n / 8) * a.radius * 0.11,
          radius: a.radius * 0.044,
          vx: -spd * 0.8,
          vy: ((i % 5) - 2) * 1.4,
          restitution: 1.0,
          friction: 0,
          frictionAir: 0,
          team: 1,
          color: '#00BBF9',
          name: 'TEAM_BLUE',
        });
      }
    },
    onCollision(ev, api) {
      if (!ev.metaA || !ev.metaB) return;
      if (ev.metaA.kind !== 'dynamic' || ev.metaB.kind !== 'dynamic') return;
      if (ev.metaA.team === ev.metaB.team) return;
      const speedA = Math.hypot(ev.bodyA.velocity.x, ev.bodyA.velocity.y);
      const speedB = Math.hypot(ev.bodyB.velocity.x, ev.bodyB.velocity.y);
      if (speedA >= speedB) {
        ev.metaB.team = ev.metaA.team;
        ev.metaB.color = ev.metaA.color;
      } else {
        ev.metaA.team = ev.metaB.team;
        ev.metaA.color = ev.metaB.color;
      }
      api.audio.play('blip', 0.6, ev.metaA.team === 0 ? 520 : 340);
    },
    onTick(api) {
      let red = 0;
      let blue = 0;
      for (const b of api.allBalls()) {
        const m = api.getMeta(b);
        if (!m) continue;
        if (m.team === 0) red++;
        else blue++;
      }
      api.variables.set('redCount', red);
      api.variables.set('blueCount', blue);
    },
    getCounter(api) {
      return api.variables.get('redCount', 0);
    },
    isFinished(api) {
      const red = api.variables.get('redCount', 1);
      const blue = api.variables.get('blueCount', 1);
      return (red === 0 || blue === 0) && api.elapsed() > 1;
    },
  },

  // =========================================================================
  // (b) EMPTY COMMENTED TEMPLATE MODULE (FOR PROGRAMMERS)
  // =========================================================================
  {
    id: 'custom-template',
    name: 'Custom Coded Rule Template',
    category: 'template',
    counterLabel: 'COUNT',
    defaultParams: {
      speed: 6,
      targetCount: 50,
    },
    paramDefs: [
      { key: 'speed', label: 'Initial Speed', min: 1, max: 20, step: 0.5, defaultValue: 6 },
      { key: 'targetCount', label: 'Target Count', min: 5, max: 500, step: 5, defaultValue: 50 },
    ],
    setup(_world, params, api) {
      // Spawn your initial bodies here using api.spawnBall / api.spawnObject
      const a = api.arena();
      api.spawnBall({
        x: a.cx,
        y: a.cy - a.radius * 0.2,
        radius: a.radius * 0.08,
        vx: params.speed ?? 6,
        vy: -2,
        restitution: 0.95,
        color: api.nextColor(0),
        name: 'CUSTOM_BALL',
      });
    },
    onCollision(_event, _api) {
      // Handle collisions between bodies, walls, or props here
    },
    onTick(_api, _dt, _params) {
      // Per-step custom physics, forces, timers, or overlays via api.setCustomDraw(...)
    },
    getCounter(api) {
      // Always compute live from simulation state — never hardcode!
      return api.count();
    },
    isFinished(api, params) {
      return api.count() >= (params.targetCount ?? 50);
    },
  },
];

export function getCodedRuleById(id: string): CodedRuleModule | undefined {
  return CODED_RULE_REGISTRY.find((r) => r.id === id);
}
