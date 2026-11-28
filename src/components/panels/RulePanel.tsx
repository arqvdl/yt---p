import React, { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import type { ActionType, RuleBlock, Segment, TriggerType } from '../../types/studio';
import { CODED_RULE_REGISTRY } from '../../engine/codedRules';
import {
  CREATOR_MODE_PRESETS,
  MY_RULE_SLOTS,
  ORIGINAL_15_PRESETS,
  createDefaultRuleBlock,
} from '../../engine/presets';
import { ParamSlider } from '../ParamSlider';

interface RulePanelProps {
  segment: Segment;
  userPresets: Segment[];
  onApplyPreset: (preset: Segment) => void;
  onUpdateSegment: (updater: (seg: Segment) => Segment, pushUndo?: boolean, resetSim?: boolean) => void;
}

const TRIGGERS: { value: TriggerType; label: string }[] = [
  { value: 'collision_arena', label: 'Hits Arena Wall' },
  { value: 'collision_wall', label: 'Hits Any Wall' },
  { value: 'collision_prop', label: 'Hits Named Prop' },
  { value: 'collision_object', label: 'Hits Another Object' },
  { value: 'zone_enter', label: 'Enters Sensor Zone' },
  { value: 'escape_arena', label: 'Escapes Arena' },
  { value: 'prop_cut', label: 'Cut by Blade' },
  { value: 'prop_crush', label: 'Crushed by Press' },
  { value: 'prop_eat', label: 'Eaten by Chomper' },
  { value: 'prop_teleport', label: 'Teleported by Portal' },
  { value: 'prop_recolor', label: 'Recolored by Zone' },
  { value: 'state_age', label: 'Object Age > X sec' },
  { value: 'state_speed_above', label: 'Speed Above X' },
  { value: 'state_speed_below', label: 'Speed Below X' },
  { value: 'state_equal_touch', label: 'Two Equal-Size Touch' },
  { value: 'timer_interval', label: 'Every X Seconds' },
  { value: 'timer_once', label: 'Once at Second X' },
  { value: 'every_n_collisions', label: 'Every X Collisions' },
  { value: 'count_reaches', label: 'Object Count Reaches N' },
  { value: 'chance_collision', label: 'Chance % on Collision' },
  { value: 'chance_second', label: 'Chance % per Second' },
];

const ACTIONS: { value: ActionType; label: string }[] = [
  { value: 'split', label: 'Split into N Copies' },
  { value: 'spawn', label: 'Spawn N Objects' },
  { value: 'grow_shrink', label: 'Grow / Shrink' },
  { value: 'merge', label: 'Merge Touching Pair' },
  { value: 'add_side', label: 'Add a Side (Polygon)' },
  { value: 'color_change', label: 'Change Color' },
  { value: 'trail_mode', label: 'Set Trail / Snake Chain' },
  { value: 'erase_paint', label: 'Wipe Paint Layer' },
  { value: 'remove', label: 'Remove Object(s)' },
  { value: 'velocity', label: 'Modify Velocity' },
  { value: 'teleport', label: 'Teleport to Prop/Center' },
  { value: 'counter_var', label: 'Update Counter Variable' },
  { value: 'sound', label: 'Play Synth Sound' },
  { value: 'slow_mo', label: 'Brief Slow-Motion' },
];

export const RulePanel: React.FC<RulePanelProps> = ({
  segment,
  userPresets,
  onApplyPreset,
  onUpdateSegment,
}) => {
  const [presetCat, setPresetCat] = useState<'orig15' | 'creator' | 'my' | 'saved'>('orig15');

  const presetList =
    presetCat === 'orig15'
      ? ORIGINAL_15_PRESETS
      : presetCat === 'creator'
      ? CREATOR_MODE_PRESETS
      : presetCat === 'my'
      ? MY_RULE_SLOTS
      : userPresets;

  const updateBlock = (blockId: string, updater: (b: RuleBlock) => RuleBlock) => {
    onUpdateSegment(
      (s) => ({
        ...s,
        ruleBlocks: s.ruleBlocks.map((b) => (b.id === blockId ? updater(b) : b)),
      }),
      true,
      false
    );
  };

  return (
    <div className="space-y-6 pb-8">
      {/* Preset Library (Section 7) */}
      <section className="space-y-2.5">
        <h3 className="text-xs font-semibold text-white">Preset Library</h3>
        <div className="grid grid-cols-4 gap-1 bg-[#0B0D11] p-0.5 rounded-md border border-[#222734]">
          {[
            { id: 'orig15' as const, label: 'Orig 15' },
            { id: 'creator' as const, label: 'Creator' },
            { id: 'my' as const, label: 'My Rules' },
            { id: 'saved' as const, label: `Saved (${userPresets.length})` },
          ].map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setPresetCat(c.id)}
              className={`py-1 px-1 text-[11px] font-medium rounded whitespace-nowrap ${
                presetCat === c.id ? 'bg-[#FF2D2D] text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>

        <div className="max-h-48 overflow-y-auto space-y-1 pr-0.5">
          {presetList.length === 0 ? (
            <p className="text-xs text-slate-500 py-3 text-center">
              No saved presets yet. Save one from the Project tab.
            </p>
          ) : (
            presetList.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => onApplyPreset(preset)}
                className={`w-full text-left px-2.5 py-2 rounded border transition-colors ${
                  segment.presetId === preset.id
                    ? 'border-[#FF2D2D] bg-[#FF2D2D]/12 text-white'
                    : 'border-[#202633] bg-[#0F1218] text-slate-300 hover:bg-[#161B26]'
                }`}
              >
                <div className="text-xs font-medium truncate">{preset.name}</div>
                <div className="text-[11px] text-slate-500 truncate mt-0.5">
                  {preset.ruleMode === 'builder' ? 'Visual Builder' : `Coded · ${preset.counter.label}`}
                </div>
              </button>
            ))
          )}
        </div>
      </section>

      {/* Mode Switcher: Visual Builder vs Coded Rule API */}
      <section className="space-y-3 pt-4 border-t border-[#1E2330]">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-xs font-semibold text-white whitespace-nowrap">Rule Engine</h3>
          <div className="flex bg-[#0B0D11] border border-[#222734] rounded p-0.5 shrink-0">
            <button
              type="button"
              onClick={() =>
                onUpdateSegment(
                  (s) => {
                    const hasObj = s.scene.objects.length > 0;
                    return {
                      ...s,
                      ruleMode: 'builder',
                      ruleBlocks: s.ruleBlocks.length ? s.ruleBlocks : [createDefaultRuleBlock()],
                      scene: hasObj
                        ? s.scene
                        : {
                            ...s.scene,
                            objects: [
                              {
                                id: 'obj-builder-ball',
                                name: 'BALL_1',
                                type: 'ball',
                                rx: 0,
                                ry: -0.25,
                                radius: 0.095,
                                angle: 0,
                                color: '#FF2D2D',
                                density: 0.002,
                                restitution: 0.96,
                                friction: 0.01,
                                isStatic: false,
                                vx: 5.5,
                                vy: -2.0,
                                angularVelocity: 0,
                              },
                            ],
                          },
                    };
                  },
                  true,
                  true
                )
              }
              className={`px-2 py-1 text-[11px] font-medium rounded whitespace-nowrap shrink-0 ${
                segment.ruleMode === 'builder'
                  ? 'bg-[#FF2D2D] text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Visual Builder
            </button>
            <button
              type="button"
              onClick={() =>
                onUpdateSegment((s) => ({ ...s, ruleMode: 'coded' }), true, true)
              }
              className={`px-2 py-1 text-[11px] font-medium rounded whitespace-nowrap shrink-0 ${
                segment.ruleMode === 'coded'
                  ? 'bg-[#FF2D2D] text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Coded API
            </button>
          </div>
        </div>

        {/* SECTION 5: VISUAL NO-CODE RULE BUILDER */}
        {segment.ruleMode === 'builder' ? (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[11px] text-slate-400">
                WHEN → DO Blocks ({segment.ruleBlocks.length})
              </span>
              <button
                type="button"
                onClick={() =>
                  onUpdateSegment(
                    (s) => ({ ...s, ruleBlocks: [...s.ruleBlocks, createDefaultRuleBlock()] }),
                    true,
                    false
                  )
                }
                className="inline-flex items-center gap-1 px-2 py-1 rounded bg-[#1A202D] hover:bg-[#242C3D] text-xs font-medium text-white border border-[#2C3548]"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Rule Block
              </button>
            </div>

            {segment.ruleBlocks.length === 0 ? (
              <p className="text-xs text-slate-500 p-3 rounded border border-dashed border-[#262C3A] text-center">
                No WHEN → DO blocks yet. Click "Add Rule Block" to invent any rule without code.
              </p>
            ) : (
              segment.ruleBlocks.map((block, idx) => (
                <div
                  key={block.id}
                  className="p-3 rounded-lg bg-[#0D1016] border border-[#232938] space-y-2.5"
                >
                  <div className="flex items-center justify-between">
                    <label className="flex items-center gap-2 text-xs font-semibold text-white">
                      <input
                        type="checkbox"
                        checked={block.enabled}
                        onChange={(e) =>
                          updateBlock(block.id, (b) => ({ ...b, enabled: e.target.checked }))
                        }
                      />
                      Rule #{idx + 1}
                    </label>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateSegment(
                          (s) => ({
                            ...s,
                            ruleBlocks: s.ruleBlocks.filter((b) => b.id !== block.id),
                          }),
                          true,
                          false
                        )
                      }
                      aria-label={`Remove rule block ${idx + 1}`}
                      className="p-1 text-slate-500 hover:text-red-400"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {/* WHEN Trigger */}
                  <div className="space-y-1.5">
                    <span className="text-[11px] font-semibold text-[#FF6B6B]">WHEN</span>
                    <div className="grid grid-cols-2 gap-1.5">
                      <select
                        aria-label={`Rule ${idx + 1} subject`}
                        value={block.trigger.subjectFilter}
                        onChange={(e) =>
                          updateBlock(block.id, (b) => ({
                            ...b,
                            trigger: {
                              ...b.trigger,
                              subjectFilter: e.target.value as RuleBlock['trigger']['subjectFilter'],
                            },
                          }))
                        }
                        className="rounded bg-[#141821] border border-[#2A3040] px-2 py-1 text-xs text-slate-100"
                      >
                        <option value="any">Any Object</option>
                        <option value="ball">Ball</option>
                        <option value="box">Box</option>
                        <option value="polygon">Polygon</option>
                        <option value="name">By Name</option>
                        <option value="color">By Color</option>
                      </select>

                      <select
                        aria-label={`Rule ${idx + 1} trigger`}
                        value={block.trigger.type}
                        onChange={(e) =>
                          updateBlock(block.id, (b) => ({
                            ...b,
                            trigger: { ...b.trigger, type: e.target.value as TriggerType },
                          }))
                        }
                        className="rounded bg-[#141821] border border-[#2A3040] px-2 py-1 text-xs text-slate-100"
                      >
                        {TRIGGERS.map((t) => (
                          <option key={t.value} value={t.value}>
                            {t.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    {(block.trigger.subjectFilter === 'name' ||
                      block.trigger.subjectFilter === 'color') && (
                      <input
                        aria-label="Subject filter value"
                        type="text"
                        placeholder={
                          block.trigger.subjectFilter === 'name' ? 'e.g. BALL_1' : 'e.g. #FF2D2D'
                        }
                        value={block.trigger.subjectValue}
                        onChange={(e) =>
                          updateBlock(block.id, (b) => ({
                            ...b,
                            trigger: { ...b.trigger, subjectValue: e.target.value },
                          }))
                        }
                        className="w-full rounded bg-[#141821] border border-[#2A3040] px-2 py-1 text-xs text-white"
                      />
                    )}

                    {(block.trigger.type === 'collision_prop' ||
                      block.trigger.type === 'zone_enter' ||
                      block.trigger.type === 'collision_object') && (
                      <input
                        aria-label="Target prop or zone name"
                        type="text"
                        placeholder="Target name (blank = any)"
                        value={block.trigger.targetName}
                        onChange={(e) =>
                          updateBlock(block.id, (b) => ({
                            ...b,
                            trigger: { ...b.trigger, targetName: e.target.value },
                          }))
                        }
                        className="w-full rounded bg-[#141821] border border-[#2A3040] px-2 py-1 text-xs text-white"
                      />
                    )}

                    {(block.trigger.type === 'timer_interval' ||
                      block.trigger.type === 'timer_once' ||
                      block.trigger.type === 'every_n_collisions' ||
                      block.trigger.type === 'count_reaches' ||
                      block.trigger.type === 'state_age' ||
                      block.trigger.type === 'state_speed_above' ||
                      block.trigger.type === 'state_speed_below') && (
                      <ParamSlider
                        label="Threshold"
                        value={block.trigger.threshold}
                        min={0.1}
                        max={200}
                        step={0.1}
                        onChange={(v) =>
                          updateBlock(block.id, (b) => ({
                            ...b,
                            trigger: { ...b.trigger, threshold: v },
                          }))
                        }
                      />
                    )}

                    <ParamSlider
                      label="Cooldown"
                      value={block.trigger.cooldownMs}
                      min={0}
                      max={3000}
                      step={50}
                      unit="ms"
                      onChange={(v) =>
                        updateBlock(block.id, (b) => ({
                          ...b,
                          trigger: { ...b.trigger, cooldownMs: v },
                        }))
                      }
                    />
                  </div>

                  {/* DO Action */}
                  <div className="space-y-1.5 pt-2 border-t border-[#1B202C]">
                    <span className="text-[11px] font-semibold text-sky-400">DO</span>
                    <select
                      aria-label={`Rule ${idx + 1} action`}
                      value={block.action.type}
                      onChange={(e) =>
                        updateBlock(block.id, (b) => ({
                          ...b,
                          action: { ...b.action, type: e.target.value as ActionType },
                        }))
                      }
                      className="w-full rounded bg-[#141821] border border-[#2A3040] px-2 py-1 text-xs text-slate-100"
                    >
                      {ACTIONS.map((a) => (
                        <option key={a.value} value={a.value}>
                          {a.label}
                        </option>
                      ))}
                    </select>

                    {block.action.type === 'split' && (
                      <div className="space-y-2 pt-1">
                        <ParamSlider
                          label="Split Copies (N)"
                          value={block.action.count}
                          min={2}
                          max={10}
                          step={1}
                          onChange={(v) =>
                            updateBlock(block.id, (b) => ({
                              ...b,
                              action: { ...b.action, count: Math.round(v) },
                            }))
                          }
                        />
                        <ParamSlider
                          label="Size Factor"
                          value={block.action.sizeFactor}
                          min={0.5}
                          max={1.0}
                          step={0.02}
                          onChange={(v) =>
                            updateBlock(block.id, (b) => ({
                              ...b,
                              action: { ...b.action, sizeFactor: v },
                            }))
                          }
                        />
                        <ParamSlider
                          label="Velocity Spread"
                          value={block.action.velocitySpread}
                          min={0}
                          max={12}
                          step={0.5}
                          onChange={(v) =>
                            updateBlock(block.id, (b) => ({
                              ...b,
                              action: { ...b.action, velocitySpread: v },
                            }))
                          }
                        />
                      </div>
                    )}

                    {block.action.type === 'spawn' && (
                      <div className="space-y-2 pt-1">
                        <ParamSlider
                          label="Spawn Count"
                          value={block.action.count}
                          min={1}
                          max={10}
                          step={1}
                          onChange={(v) =>
                            updateBlock(block.id, (b) => ({
                              ...b,
                              action: { ...b.action, count: Math.round(v) },
                            }))
                          }
                        />
                        <ParamSlider
                          label="Rate Limit / Sec"
                          value={block.action.rateLimitPerSec}
                          min={1}
                          max={60}
                          step={1}
                          onChange={(v) =>
                            updateBlock(block.id, (b) => ({
                              ...b,
                              action: { ...b.action, rateLimitPerSec: Math.round(v) },
                            }))
                          }
                        />
                      </div>
                    )}

                    {block.action.type === 'grow_shrink' && (
                      <div className="space-y-2 pt-1">
                        <ParamSlider
                          label="Delta Amount (+ grow / - shrink)"
                          value={block.action.amount}
                          min={-50}
                          max={50}
                          step={1}
                          unit={block.action.unit}
                          onChange={(v) =>
                            updateBlock(block.id, (b) => ({
                              ...b,
                              action: { ...b.action, amount: v },
                            }))
                          }
                        />
                      </div>
                    )}

                    {block.action.type === 'counter_var' && (
                      <div className="grid grid-cols-2 gap-1.5 pt-1">
                        <input
                          aria-label="Variable name"
                          type="text"
                          value={block.action.varName}
                          onChange={(e) =>
                            updateBlock(block.id, (b) => ({
                              ...b,
                              action: { ...b.action, varName: e.target.value },
                            }))
                          }
                          placeholder="var name"
                          className="rounded bg-[#141821] border border-[#2A3040] px-2 py-1 text-xs font-mono text-white"
                        />
                        <select
                          aria-label="Variable operation"
                          value={block.action.varOp}
                          onChange={(e) =>
                            updateBlock(block.id, (b) => ({
                              ...b,
                              action: {
                                ...b.action,
                                varOp: e.target.value as RuleBlock['action']['varOp'],
                              },
                            }))
                          }
                          className="rounded bg-[#141821] border border-[#2A3040] px-2 py-1 text-xs text-white"
                        >
                          <option value="inc">Increment</option>
                          <option value="dec">Decrement</option>
                          <option value="set">Set</option>
                        </select>
                      </div>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        ) : (
          /* SECTION 6: CODED RULE API SELECTOR */
          <div className="space-y-3">
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">
                Registered JS/TS Rule Module (CODED_RULE_REGISTRY)
              </label>
              <select
                aria-label="Coded rule module"
                value={segment.codedRuleId}
                onChange={(e) => {
                  const mod = CODED_RULE_REGISTRY.find((r) => r.id === e.target.value);
                  onUpdateSegment(
                    (s) => ({
                      ...s,
                      codedRuleId: e.target.value,
                      counter: { ...s.counter, label: mod?.counterLabel ?? s.counter.label },
                      params: { ...(mod?.defaultParams ?? {}) },
                    }),
                    true,
                    true
                  );
                }}
                className="w-full rounded bg-[#0B0D11] border border-[#2A3040] px-2.5 py-1.5 text-xs text-slate-100"
              >
                {CODED_RULE_REGISTRY.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </select>
            </div>
            <p className="text-[11px] text-slate-400 leading-relaxed">
              Coded modules live in <code className="text-slate-200">src/engine/codedRules.ts</code> and expose{' '}
              <code className="text-slate-200">setup / onCollision / onTick / getCounter / isFinished</code>. Adjust live
              parameters in the Segment tab, or switch to Visual Builder above to add no-code blocks.
            </p>
          </div>
        )}
      </section>
    </div>
  );
};
