import React from 'react';
import {
  Copy,
  Eraser,
  MousePointer,
  PenTool,
  Redo2,
  Trash2,
  Undo2,
} from 'lucide-react';
import type {
  ArenaShape,
  BehaviourProp,
  EditTool,
  PaletteId,
  PropType,
  RenderStyle,
  SceneObject,
  Segment,
  SimTelemetry,
} from '../../types/studio';
import { ParamSlider } from '../ParamSlider';

interface ScenePanelProps {
  segment: Segment;
  editTool: EditTool;
  selectedEntityId: string | null;
  canUndo: boolean;
  canRedo: boolean;
  telemetry: SimTelemetry;
  onSetEditTool: (tool: EditTool) => void;
  onUndo: () => void;
  onRedo: () => void;
  onUpdateSegment: (updater: (seg: Segment) => Segment, pushUndo?: boolean, resetSim?: boolean) => void;
  onSelectEntity: (id: string | null) => void;
}

const ARENA_SHAPES: { id: ArenaShape; label: string }[] = [
  { id: 'circle', label: 'Circle' },
  { id: 'square', label: 'Square' },
  { id: 'triangle', label: 'Triangle' },
  { id: 'hexagon', label: 'Hexagon' },
  { id: 'ellipse', label: 'Ellipse' },
  { id: 'u-container', label: 'U-Cup' },
  { id: 'polygon', label: 'Polygon' },
];

const PROP_CATALOG: { type: PropType; label: string; color: string }[] = [
  { type: 'blade', label: 'Rotating Blade', color: '#FF2D2D' },
  { type: 'press', label: 'Hydraulic Press', color: '#F97316' },
  { type: 'chomper', label: 'Chomper Mouth', color: '#EF4444' },
  { type: 'spinner', label: 'Spinner', color: '#E2E8F0' },
  { type: 'portal', label: 'Portal Pair', color: '#A855F7' },
  { type: 'magnet', label: 'Magnet', color: '#3B82F6' },
  { type: 'fan', label: 'Fan / Wind', color: '#06B6D4' },
  { type: 'gravity_flip', label: 'Gravity Flip', color: '#8B5CF6' },
  { type: 'color_zone', label: 'Color Zone', color: '#EC4899' },
  { type: 'kill_zone', label: 'Kill Zone', color: '#DC2626' },
  { type: 'spawn_zone', label: 'Spawn Zone', color: '#22C55E' },
  { type: 'sensor_zone', label: 'Sensor Zone', color: '#FACC15' },
];

export const ScenePanel: React.FC<ScenePanelProps> = ({
  segment,
  editTool,
  selectedEntityId,
  canUndo,
  canRedo,
  telemetry,
  onSetEditTool,
  onUndo,
  onRedo,
  onUpdateSegment,
  onSelectEntity,
}) => {
  const selectedObj = segment.scene.objects.find((o) => o.id === selectedEntityId);
  const selectedProp = segment.scene.props.find((p) => p.id === selectedEntityId);

  const addPrimitive = (type: SceneObject['type']) => {
    const id = `obj-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`;
    const idx = segment.scene.objects.length + 1;
    const obj: SceneObject = {
      id,
      name: `${type.toUpperCase()}_${idx}`,
      type,
      rx: (Math.random() - 0.5) * 0.45,
      ry: -0.25 + (Math.random() - 0.5) * 0.3,
      radius: 0.08,
      width: type === 'plank' ? 0.36 : 0.14,
      height: type === 'plank' ? 0.05 : 0.14,
      sides: 5,
      angle: 0,
      color: '#FF2D2D',
      density: 0.002,
      restitution: segment.physics.defaultRestitution,
      friction: segment.physics.defaultFriction,
      isStatic: type === 'plank',
      vx: type === 'plank' ? 0 : 4.2,
      vy: type === 'plank' ? 0 : -1.5,
      angularVelocity: 0,
    };
    onUpdateSegment(
      (s) => ({ ...s, scene: { ...s.scene, objects: [...s.scene.objects, obj] } }),
      true,
      true
    );
    onSelectEntity(id);
  };

  const addProp = (type: PropType, defaultColor: string) => {
    const id = `prop-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`;
    const idx = segment.scene.props.length + 1;
    const prop: BehaviourProp = {
      id,
      name: `${type.toUpperCase()}_${idx}`,
      type,
      rx: 0,
      ry: 0,
      size: type === 'blade' || type === 'spinner' ? 0.55 : 0.22,
      angle: 0,
      color: defaultColor,
      speed: 2.2,
      direction: 1,
      period: 2.4,
      strokeLength: 0.6,
      portalExitRx: 0.35,
      portalExitRy: -0.35,
      strength: 1.5,
      attract: true,
      forceX: 0,
      forceY: -2.0,
      spawnRate: 3,
      spawnType: 'ball',
      spawnRadius: 0.05,
      zoneShape: 'circle',
    };
    onUpdateSegment(
      (s) => ({ ...s, scene: { ...s.scene, props: [...s.scene.props, prop] } }),
      true,
      true
    );
    onSelectEntity(id);
  };

  const duplicateSelected = () => {
    if (selectedObj) {
      const copy: SceneObject = {
        ...structuredClone(selectedObj),
        id: `obj-${Date.now().toString(36)}`,
        name: `${selectedObj.name}_COPY`,
        rx: Math.min(0.65, selectedObj.rx + 0.1),
        ry: Math.min(0.65, selectedObj.ry + 0.1),
      };
      onUpdateSegment(
        (s) => ({ ...s, scene: { ...s.scene, objects: [...s.scene.objects, copy] } }),
        true,
        true
      );
      onSelectEntity(copy.id);
    } else if (selectedProp) {
      const copy: BehaviourProp = {
        ...structuredClone(selectedProp),
        id: `prop-${Date.now().toString(36)}`,
        name: `${selectedProp.name}_COPY`,
        rx: Math.min(0.65, selectedProp.rx + 0.12),
      };
      onUpdateSegment(
        (s) => ({ ...s, scene: { ...s.scene, props: [...s.scene.props, copy] } }),
        true,
        true
      );
      onSelectEntity(copy.id);
    }
  };

  const deleteSelected = () => {
    if (!selectedEntityId) return;
    onUpdateSegment(
      (s) => ({
        ...s,
        scene: {
          ...s.scene,
          objects: s.scene.objects.filter((o) => o.id !== selectedEntityId),
          props: s.scene.props.filter((p) => p.id !== selectedEntityId),
        },
      }),
      true,
      true
    );
    onSelectEntity(null);
  };

  return (
    <div className="space-y-6 pb-8">
      {/* Sandbox Tools + Undo/Redo */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold text-white">Sandbox Tools</h3>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={onUndo}
              disabled={!canUndo}
              aria-label="Undo scene edit"
              title="Undo (Ctrl+Z)"
              className="p-1.5 rounded bg-[#1A1F2B] border border-[#282F3F] text-slate-200 disabled:opacity-35 hover:bg-[#232938]"
            >
              <Undo2 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={onRedo}
              disabled={!canRedo}
              aria-label="Redo scene edit"
              title="Redo (Ctrl+Shift+Z)"
              className="p-1.5 rounded bg-[#1A1F2B] border border-[#282F3F] text-slate-200 disabled:opacity-35 hover:bg-[#232938]"
            >
              <Redo2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-1.5">
          {[
            { id: 'select' as EditTool, label: 'Select', icon: MousePointer },
            { id: 'draw_wall' as EditTool, label: 'Free Wall', icon: PenTool },
            { id: 'erase_wall' as EditTool, label: 'Erase Wall', icon: Eraser },
          ].map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => onSetEditTool(t.id)}
                className={`flex items-center justify-center gap-1.5 px-2 py-1.5 rounded text-xs font-medium border transition-colors ${
                  editTool === t.id
                    ? 'border-[#FF2D2D] bg-[#FF2D2D]/15 text-white'
                    : 'border-[#252B38] bg-[#0F1218] text-slate-300 hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-5 gap-1">
          {(['ball', 'box', 'polygon', 'plank', 'capsule'] as const).map((prim) => (
            <button
              key={prim}
              type="button"
              onClick={() => addPrimitive(prim)}
              className="px-1.5 py-1.5 rounded bg-[#161A23] hover:bg-[#222836] border border-[#252B38] text-[11px] font-medium text-slate-200 capitalize"
            >
              + {prim}
            </button>
          ))}
        </div>
      </section>

      {/* Scene Objects & Props List + Selected Inspector */}
      {(segment.scene.objects.length > 0 || segment.scene.props.length > 0) && (
        <section className="space-y-2.5 pt-4 border-t border-[#1E2330]">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold text-white">
              Scene Entities ({segment.scene.objects.length + segment.scene.props.length})
            </h3>
            {selectedEntityId && (
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={duplicateSelected}
                  aria-label="Duplicate selected"
                  className="p-1 rounded bg-[#1A1F2B] text-slate-300 hover:text-white"
                >
                  <Copy className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={deleteSelected}
                  aria-label="Delete selected"
                  className="p-1 rounded bg-[#1A1F2B] text-red-400 hover:text-red-300"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>

          <div className="max-h-28 overflow-y-auto space-y-1">
            {segment.scene.objects.map((o) => (
              <button
                key={o.id}
                type="button"
                onClick={() => onSelectEntity(o.id)}
                className={`w-full flex items-center justify-between px-2.5 py-1 rounded text-xs text-left ${
                  selectedEntityId === o.id
                    ? 'bg-[#FF2D2D]/20 text-white border border-[#FF2D2D]/50'
                    : 'bg-[#0F1218] text-slate-300 hover:bg-[#171C26]'
                }`}
              >
                <span className="truncate font-mono">{o.name}</span>
                <span className="text-[11px] text-slate-500 capitalize">{o.type}</span>
              </button>
            ))}
            {segment.scene.props.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => onSelectEntity(p.id)}
                className={`w-full flex items-center justify-between px-2.5 py-1 rounded text-xs text-left ${
                  selectedEntityId === p.id
                    ? 'bg-[#FF2D2D]/20 text-white border border-[#FF2D2D]/50'
                    : 'bg-[#0F1218] text-slate-300 hover:bg-[#171C26]'
                }`}
              >
                <span className="truncate font-mono">{p.name}</span>
                <span className="text-[11px] text-slate-500">{p.type}</span>
              </button>
            ))}
          </div>

          {selectedObj && (
            <div className="space-y-2.5 pt-2 border-t border-[#1E2330]">
              <div className="flex items-center gap-2">
                <input
                  aria-label="Object name"
                  type="text"
                  value={selectedObj.name}
                  onChange={(e) =>
                    onUpdateSegment(
                      (s) => ({
                        ...s,
                        scene: {
                          ...s.scene,
                          objects: s.scene.objects.map((o) =>
                            o.id === selectedObj.id ? { ...o, name: e.target.value } : o
                          ),
                        },
                      }),
                      false,
                      false
                    )
                  }
                  className="flex-1 rounded bg-[#0B0D11] border border-[#2A3040] px-2 py-1 text-xs font-mono text-white"
                />
                <input
                  aria-label="Object color"
                  type="color"
                  value={selectedObj.color}
                  onChange={(e) =>
                    onUpdateSegment(
                      (s) => ({
                        ...s,
                        scene: {
                          ...s.scene,
                          objects: s.scene.objects.map((o) =>
                            o.id === selectedObj.id ? { ...o, color: e.target.value } : o
                          ),
                        },
                      }),
                      true,
                      true
                    )
                  }
                  className="w-8 h-7 rounded bg-transparent cursor-pointer"
                />
              </div>
              <ParamSlider
                label="Size (Radius Ratio)"
                value={selectedObj.radius}
                min={0.02}
                max={0.45}
                step={0.005}
                onChange={(v) =>
                  onUpdateSegment(
                    (s) => ({
                      ...s,
                      scene: {
                        ...s.scene,
                        objects: s.scene.objects.map((o) =>
                          o.id === selectedObj.id ? { ...o, radius: v } : o
                        ),
                      },
                    }),
                    false,
                    true
                  )
                }
              />
              <ParamSlider
                label="Initial Velocity X"
                value={selectedObj.vx}
                min={-20}
                max={20}
                step={0.5}
                onChange={(v) =>
                  onUpdateSegment(
                    (s) => ({
                      ...s,
                      scene: {
                        ...s.scene,
                        objects: s.scene.objects.map((o) =>
                          o.id === selectedObj.id ? { ...o, vx: v } : o
                        ),
                      },
                    }),
                    false,
                    true
                  )
                }
              />
              <ParamSlider
                label="Restitution (Bounce)"
                value={selectedObj.restitution}
                min={0}
                max={1.15}
                step={0.02}
                onChange={(v) =>
                  onUpdateSegment(
                    (s) => ({
                      ...s,
                      scene: {
                        ...s.scene,
                        objects: s.scene.objects.map((o) =>
                          o.id === selectedObj.id ? { ...o, restitution: v } : o
                        ),
                      },
                    }),
                    false,
                    true
                  )
                }
              />
              <label className="flex items-center gap-2 text-xs text-slate-300">
                <input
                  type="checkbox"
                  checked={selectedObj.isStatic}
                  onChange={(e) =>
                    onUpdateSegment(
                      (s) => ({
                        ...s,
                        scene: {
                          ...s.scene,
                          objects: s.scene.objects.map((o) =>
                            o.id === selectedObj.id ? { ...o, isStatic: e.target.checked } : o
                          ),
                        },
                      }),
                      true,
                      true
                    )
                  }
                />
                Static body (pinned in place)
              </label>
            </div>
          )}

          {selectedProp && (
            <div className="space-y-2.5 pt-2 border-t border-[#1E2330]">
              <div className="flex items-center gap-2">
                <input
                  aria-label="Prop name"
                  type="text"
                  value={selectedProp.name}
                  onChange={(e) =>
                    onUpdateSegment(
                      (s) => ({
                        ...s,
                        scene: {
                          ...s.scene,
                          props: s.scene.props.map((p) =>
                            p.id === selectedProp.id ? { ...p, name: e.target.value } : p
                          ),
                        },
                      }),
                      false,
                      false
                    )
                  }
                  className="flex-1 rounded bg-[#0B0D11] border border-[#2A3040] px-2 py-1 text-xs font-mono text-white"
                />
                <input
                  aria-label="Prop color"
                  type="color"
                  value={selectedProp.color}
                  onChange={(e) =>
                    onUpdateSegment(
                      (s) => ({
                        ...s,
                        scene: {
                          ...s.scene,
                          props: s.scene.props.map((p) =>
                            p.id === selectedProp.id ? { ...p, color: e.target.value } : p
                          ),
                        },
                      }),
                      true,
                      true
                    )
                  }
                  className="w-8 h-7 rounded bg-transparent cursor-pointer"
                />
              </div>
              <ParamSlider
                label="Prop Size"
                value={selectedProp.size}
                min={0.08}
                max={0.95}
                step={0.02}
                onChange={(v) =>
                  onUpdateSegment(
                    (s) => ({
                      ...s,
                      scene: {
                        ...s.scene,
                        props: s.scene.props.map((p) =>
                          p.id === selectedProp.id ? { ...p, size: v } : p
                        ),
                      },
                    }),
                    false,
                    true
                  )
                }
              />
              {(selectedProp.type === 'blade' || selectedProp.type === 'spinner') && (
                <ParamSlider
                  label="Rotation Speed"
                  value={selectedProp.speed ?? 2}
                  min={-8}
                  max={8}
                  step={0.1}
                  unit="rad/s"
                  onChange={(v) =>
                    onUpdateSegment(
                      (s) => ({
                        ...s,
                        scene: {
                          ...s.scene,
                          props: s.scene.props.map((p) =>
                            p.id === selectedProp.id ? { ...p, speed: v } : p
                          ),
                        },
                      }),
                      false,
                      false
                    )
                  }
                />
              )}
              {selectedProp.type === 'spawn_zone' && (
                <ParamSlider
                  label="Spawn Rate"
                  value={selectedProp.spawnRate ?? 3}
                  min={0.5}
                  max={25}
                  step={0.5}
                  unit="/s"
                  onChange={(v) =>
                    onUpdateSegment(
                      (s) => ({
                        ...s,
                        scene: {
                          ...s.scene,
                          props: s.scene.props.map((p) =>
                            p.id === selectedProp.id ? { ...p, spawnRate: v } : p
                          ),
                        },
                      }),
                      false,
                      false
                    )
                  }
                />
              )}
            </div>
          )}
        </section>
      )}

      {/* Arena Builder */}
      <section className="space-y-3 pt-4 border-t border-[#1E2330]">
        <h3 className="text-xs font-semibold text-white">Arena Builder</h3>
        <div className="grid grid-cols-4 gap-1">
          {ARENA_SHAPES.map((sh) => (
            <button
              key={sh.id}
              type="button"
              onClick={() =>
                onUpdateSegment(
                  (s) => ({ ...s, scene: { ...s.scene, arena: { ...s.scene.arena, shape: sh.id } } }),
                  true,
                  false
                )
              }
              className={`px-2 py-1.5 rounded text-[11px] font-medium border ${
                segment.scene.arena.shape === sh.id
                  ? 'border-[#FF2D2D] bg-[#FF2D2D]/15 text-white'
                  : 'border-[#252B38] bg-[#0F1218] text-slate-400 hover:text-white'
              }`}
            >
              {sh.label}
            </button>
          ))}
        </div>

        <ParamSlider
          label="Wall Thickness"
          value={segment.scene.arena.wallThickness}
          min={0.015}
          max={0.2}
          step={0.005}
          onChange={(v) =>
            onUpdateSegment(
              (s) => ({ ...s, scene: { ...s.scene, arena: { ...s.scene.arena, wallThickness: v } } }),
              false,
              false
            )
          }
        />
        <ParamSlider
          label="Escape Gap Opening"
          value={segment.scene.arena.gapSizeDeg}
          min={0}
          max={140}
          step={2}
          unit="°"
          onChange={(v) =>
            onUpdateSegment(
              (s) => ({
                ...s,
                scene: { ...s.scene, arena: { ...s.scene.arena, gapSizeDeg: v } },
                physics: v > 0 ? { ...s.physics, containmentGuard: false } : s.physics,
              }),
              false,
              false
            )
          }
        />
        <ParamSlider
          label="Arena Rotation"
          value={segment.scene.arena.rotationSpeed}
          min={-3}
          max={3}
          step={0.05}
          unit="rad/s"
          onChange={(v) =>
            onUpdateSegment(
              (s) => ({ ...s, scene: { ...s.scene, arena: { ...s.scene.arena, rotationSpeed: v } } }),
              false,
              false
            )
          }
        />
      </section>

      {/* 12 Behaviour Props Palette */}
      <section className="space-y-2.5 pt-4 border-t border-[#1E2330]">
        <h3 className="text-xs font-semibold text-white">Behaviour Props</h3>
        <div className="grid grid-cols-2 gap-1.5">
          {PROP_CATALOG.map((p) => (
            <button
              key={p.type}
              type="button"
              onClick={() => addProp(p.type, p.color)}
              className="px-2 py-1.5 rounded text-left text-[11px] font-medium bg-[#141821] hover:bg-[#1E2432] border border-[#242A38] text-slate-200 truncate"
            >
              + {p.label}
            </button>
          ))}
        </div>

        <label className="flex items-center justify-between pt-2 text-xs text-slate-300">
          <span>Paint Layer (Eraser Canvas)</span>
          <input
            type="checkbox"
            checked={segment.scene.paintLayer.enabled}
            onChange={(e) =>
              onUpdateSegment(
                (s) => ({
                  ...s,
                  scene: {
                    ...s.scene,
                    paintLayer: { ...s.scene.paintLayer, enabled: e.target.checked },
                  },
                }),
                true,
                true
              )
            }
          />
        </label>
      </section>

      {/* Physics Globals */}
      <section className="space-y-3 pt-4 border-t border-[#1E2330]">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold text-white">Physics Core</h3>
          {telemetry.capReached && (
            <span className="text-[11px] font-mono font-bold text-amber-400">CAP REACHED</span>
          )}
        </div>
        {telemetry.qualityLevel !== 'full' && (
          <p className="text-[11px] text-amber-300 bg-amber-500/10 border border-amber-500/30 rounded px-2 py-1">
            Auto-quality active: {telemetry.qualityLevel} (physics steps intact)
          </p>
        )}
        <ParamSlider
          label="Gravity X"
          value={segment.physics.gravityX}
          min={-2}
          max={2}
          step={0.05}
          onChange={(v) => onUpdateSegment((s) => ({ ...s, physics: { ...s.physics, gravityX: v } }))}
        />
        <ParamSlider
          label="Gravity Y"
          value={segment.physics.gravityY}
          min={-2}
          max={2}
          step={0.05}
          onChange={(v) => onUpdateSegment((s) => ({ ...s, physics: { ...s.physics, gravityY: v } }))}
        />
        <ParamSlider
          label="Time Scale"
          value={segment.physics.timeScale}
          min={0.1}
          max={3}
          step={0.05}
          unit="x"
          onChange={(v) => onUpdateSegment((s) => ({ ...s, physics: { ...s.physics, timeScale: v } }))}
        />
        <ParamSlider
          label="Default Restitution"
          value={segment.physics.defaultRestitution}
          min={0}
          max={1.1}
          step={0.02}
          onChange={(v) =>
            onUpdateSegment((s) => ({ ...s, physics: { ...s.physics, defaultRestitution: v } }))
          }
        />
        <ParamSlider
          label="Safety Object Cap"
          value={segment.physics.objectCap}
          min={50}
          max={5000}
          step={50}
          onChange={(v) =>
            onUpdateSegment((s) => ({ ...s, physics: { ...s.physics, objectCap: Math.round(v) } }))
          }
        />
        <div className="flex items-center justify-between text-xs text-slate-300">
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={segment.physics.containmentGuard}
              onChange={(e) =>
                onUpdateSegment((s) => ({
                  ...s,
                  physics: { ...s.physics, containmentGuard: e.target.checked },
                }))
              }
            />
            Containment Guard
          </label>
          <select
            aria-label="Render quality mode"
            value={segment.physics.qualityMode}
            onChange={(e) =>
              onUpdateSegment((s) => ({
                ...s,
                physics: { ...s.physics, qualityMode: e.target.value as Segment['physics']['qualityMode'] },
              }))
            }
            className="rounded bg-[#0B0D11] border border-[#2A3040] px-2 py-1 text-xs text-slate-200"
          >
            <option value="auto">Auto Quality</option>
            <option value="full">Full Quality</option>
            <option value="performance">Performance</option>
          </select>
        </div>
      </section>

      {/* Look, Feel & Palettes (Section 8) */}
      <section className="space-y-3 pt-4 border-t border-[#1E2330]">
        <h3 className="text-xs font-semibold text-white">Look & Palette</h3>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="block text-[11px] text-slate-400 mb-1">Render Style</label>
            <select
              aria-label="Object render style"
              value={segment.visual.renderStyle}
              onChange={(e) =>
                onUpdateSegment((s) => ({
                  ...s,
                  visual: { ...s.visual, renderStyle: e.target.value as RenderStyle },
                }))
              }
              className="w-full rounded bg-[#0B0D11] border border-[#2A3040] px-2 py-1.5 text-xs text-slate-100"
            >
              <option value="glossy">Glossy</option>
              <option value="flat">Flat</option>
              <option value="neon">Neon Glow</option>
              <option value="outline">Outline Only</option>
              <option value="gradient-size">Gradient by Size</option>
            </select>
          </div>
          <div>
            <label className="block text-[11px] text-slate-400 mb-1">Color Palette</label>
            <select
              aria-label="Color palette"
              value={segment.visual.paletteId}
              onChange={(e) =>
                onUpdateSegment(
                  (s) => ({
                    ...s,
                    visual: { ...s.visual, paletteId: e.target.value as PaletteId },
                  }),
                  false,
                  true
                )
              }
              className="w-full rounded bg-[#0B0D11] border border-[#2A3040] px-2 py-1.5 text-xs text-slate-100"
            >
              <option value="gold">Gold</option>
              <option value="rainbow">Rainbow</option>
              <option value="pastel">Pastel</option>
              <option value="neon">Neon</option>
              <option value="fire">Fire</option>
              <option value="ocean">Ocean</option>
              <option value="mono">Mono</option>
              <option value="custom">Custom (6)</option>
            </select>
          </div>
        </div>

        {segment.visual.paletteId === 'custom' && (
          <div className="flex items-center gap-1.5">
            {segment.visual.customColors.slice(0, 6).map((c, idx) => (
              <input
                key={idx}
                aria-label={`Custom color ${idx + 1}`}
                type="color"
                value={c}
                onChange={(e) => {
                  const next = [...segment.visual.customColors];
                  next[idx] = e.target.value;
                  onUpdateSegment((s) => ({ ...s, visual: { ...s.visual, customColors: next } }));
                }}
                className="w-8 h-7 rounded bg-transparent cursor-pointer"
              />
            ))}
          </div>
        )}

        <div className="space-y-2 text-xs text-slate-300">
          <label className="flex items-center justify-between">
            <span>Motion Trails</span>
            <input
              type="checkbox"
              checked={segment.visual.trailsEnabled}
              onChange={(e) =>
                onUpdateSegment((s) => ({
                  ...s,
                  visual: { ...s.visual, trailsEnabled: e.target.checked },
                }))
              }
            />
          </label>
          {segment.visual.trailsEnabled && (
            <ParamSlider
              label="Trail Length"
              value={segment.visual.trailLength}
              min={4}
              max={160}
              step={2}
              onChange={(v) =>
                onUpdateSegment((s) => ({ ...s, visual: { ...s.visual, trailLength: v } }))
              }
            />
          )}
          <label className="flex items-center justify-between">
            <span>Screen Shake on Big Impacts</span>
            <input
              type="checkbox"
              checked={segment.visual.screenShakeEnabled}
              onChange={(e) =>
                onUpdateSegment((s) => ({
                  ...s,
                  visual: { ...s.visual, screenShakeEnabled: e.target.checked },
                }))
              }
            />
          </label>
          {segment.visual.screenShakeEnabled && (
            <ParamSlider
              label="Shake Intensity"
              value={segment.visual.screenShakeIntensity}
              min={0.1}
              max={1.5}
              step={0.05}
              onChange={(v) =>
                onUpdateSegment((s) => ({
                  ...s,
                  visual: { ...s.visual, screenShakeIntensity: v },
                }))
              }
            />
          )}
          <label className="flex items-center justify-between">
            <span>Impact Flash</span>
            <input
              type="checkbox"
              checked={segment.visual.impactFlashEnabled}
              onChange={(e) =>
                onUpdateSegment((s) => ({
                  ...s,
                  visual: { ...s.visual, impactFlashEnabled: e.target.checked },
                }))
              }
            />
          </label>
        </div>
      </section>
    </div>
  );
};
