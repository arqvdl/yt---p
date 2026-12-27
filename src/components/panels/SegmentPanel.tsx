import React, { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import type {
  CounterType,
  EndCondition,
  EndConditionType,
  LayoutPreset,
  Segment,
  StageFormat,
  TemplateConfig,
} from '../../types/studio';
import { getCodedRuleById } from '../../engine/codedRules';
import { ParamSlider } from '../ParamSlider';

interface SegmentPanelProps {
  segment: Segment;
  template: TemplateConfig;
  activeFormat: StageFormat;
  layouts: Record<string, LayoutPreset>;
  activeLayoutId: string;
  onUpdateSegment: (updater: (seg: Segment) => Segment, pushUndo?: boolean, resetSim?: boolean) => void;
  onUpdateTemplate: (updater: (tpl: TemplateConfig) => TemplateConfig) => void;
  onSelectLayout: (id: string) => void;
  onSaveLayoutPreset: (name: string) => void;
  onUpdateActiveLayout: (updater: (l: LayoutPreset) => LayoutPreset) => void;
}

export const SegmentPanel: React.FC<SegmentPanelProps> = ({
  segment,
  template,
  activeFormat,
  layouts,
  activeLayoutId,
  onUpdateSegment,
  onUpdateTemplate,
  onSelectLayout,
  onSaveLayoutPreset,
  onUpdateActiveLayout,
}) => {
  const [newLayoutName, setNewLayoutName] = useState('');
  const codedMod = segment.ruleMode === 'coded' ? getCodedRuleById(segment.codedRuleId) : undefined;
  const activeParamDefs =
    segment.ruleMode === 'coded'
      ? segment.codedRuleId === 'custom-script'
        ? (segment.customParamDefs ?? [])
        : (codedMod?.paramDefs ?? [])
      : [];
  const activeLayout = layouts[activeLayoutId];

  const addEndCondition = () => {
    const next: EndCondition = {
      id: `ec-${Date.now().toString(36)}`,
      enabled: true,
      type: 'arena_filled',
      value: 80,
    };
    onUpdateSegment((s) => ({ ...s, endConditions: [...s.endConditions, next] }));
  };

  return (
    <div className="space-y-6 pb-8">
      {/* Segment Text & Typography */}
      <section className="space-y-2.5">
        <h3 className="text-xs font-semibold text-white">On-Stage Copy</h3>
        <div className="grid grid-cols-3 gap-2">
          <div>
            <label className="block text-[11px] text-slate-400 mb-1">Number</label>
            <input
              aria-label="Segment number"
              type="text"
              value={segment.number}
              onChange={(e) => onUpdateSegment((s) => ({ ...s, number: e.target.value }))}
              className="w-full rounded bg-[#0B0D11] border border-[#2A3040] px-2 py-1.5 text-xs font-mono text-white"
            />
          </div>
          <div className="col-span-2">
            <label className="block text-[11px] text-slate-400 mb-1">Highlight Words (Red)</label>
            <div className="flex items-center gap-1.5">
              <input
                aria-label="Highlight words"
                type="text"
                placeholder="e.g. SPLITS 2"
                value={segment.highlightWords}
                onChange={(e) => onUpdateSegment((s) => ({ ...s, highlightWords: e.target.value }))}
                className="flex-1 rounded bg-[#0B0D11] border border-[#2A3040] px-2 py-1.5 text-xs text-white"
              />
              <input
                aria-label="Highlight color"
                type="color"
                value={template.highlightColor}
                onChange={(e) =>
                  onUpdateTemplate((t) => ({ ...t, highlightColor: e.target.value }))
                }
                className="w-7 h-7 rounded bg-transparent cursor-pointer shrink-0"
              />
            </div>
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between mb-1">
            <label className="text-[11px] text-slate-400">Rule Text</label>
            <button
              type="button"
              onClick={() =>
                onUpdateSegment((s) => ({ ...s, ruleText: s.ruleText.toUpperCase() }))
              }
              className="text-[11px] font-mono text-slate-300 hover:text-white px-1.5 py-0.5 rounded bg-[#181C26] border border-[#283042]"
            >
              ALL-CAPS
            </button>
          </div>
          <textarea
            aria-label="Rule text"
            rows={2}
            value={segment.ruleText}
            onChange={(e) => onUpdateSegment((s) => ({ ...s, ruleText: e.target.value }))}
            className="w-full rounded bg-[#0B0D11] border border-[#2A3040] px-2.5 py-1.5 text-xs text-white"
          />
        </div>

        <div>
          <label className="block text-[11px] text-slate-400 mb-1">Question Line (Optional)</label>
          <input
            aria-label="Question line"
            type="text"
            value={segment.questionText}
            onChange={(e) => onUpdateSegment((s) => ({ ...s, questionText: e.target.value }))}
            className="w-full rounded bg-[#0B0D11] border border-[#2A3040] px-2.5 py-1.5 text-xs text-white"
          />
        </div>

        <div>
          <label className="block text-[11px] text-slate-400 mb-1">End-Card Text (Last 2s)</label>
          <input
            aria-label="End-card text"
            type="text"
            value={segment.endCardText}
            onChange={(e) => onUpdateSegment((s) => ({ ...s, endCardText: e.target.value }))}
            className="w-full rounded bg-[#0B0D11] border border-[#2A3040] px-2.5 py-1.5 text-xs text-white"
          />
        </div>
      </section>

      {/* Rule Parameters (Every parameter is a slider + numeric input) */}
      {activeParamDefs.length > 0 && (
        <section className="space-y-3 pt-4 border-t border-[#1E2330]">
          <h3 className="text-xs font-semibold text-white">Rule Parameters</h3>
          {activeParamDefs.map((p) => (
            <ParamSlider
              key={p.key}
              label={p.label}
              value={segment.params[p.key] ?? p.defaultValue}
              min={p.min}
              max={p.max}
              step={p.step}
              unit={p.unit}
              onChange={(v) =>
                onUpdateSegment(
                  (s) => ({ ...s, params: { ...s.params, [p.key]: v } }),
                  false,
                  false
                )
              }
            />
          ))}
        </section>
      )}

      {/* Live Counter Configuration */}
      <section className="space-y-2.5 pt-4 border-t border-[#1E2330]">
        <h3 className="text-xs font-semibold text-white">Live Counter (Computed Per Frame)</h3>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="block text-[11px] text-slate-400 mb-1">Metric Source</label>
            <select
              aria-label="Counter metric source"
              value={segment.counter.type}
              onChange={(e) =>
                onUpdateSegment((s) => ({
                  ...s,
                  counter: { ...s.counter, type: e.target.value as CounterType },
                }))
              }
              className="w-full rounded bg-[#0B0D11] border border-[#2A3040] px-2 py-1.5 text-xs text-slate-100"
            >
              <option value="count_all">Count: All Objects</option>
              <option value="count_type">Count: By Type</option>
              <option value="count_color">Count: By Color</option>
              <option value="count_name">Count: By Name</option>
              <option value="count_zone">Count: Inside Zone</option>
              <option value="total_area">Total Area</option>
              <option value="avg_size">Average Size</option>
              <option value="max_size">Largest Object Size</option>
              <option value="chain_length">Snake Chain Length</option>
              <option value="arena_filled_pct">Arena Filled %</option>
              <option value="paint_cleared_pct">Paint Cleared %</option>
              <option value="custom_var">Custom Variable</option>
            </select>
          </div>
          <div>
            <label className="block text-[11px] text-slate-400 mb-1">Display Label</label>
            <input
              aria-label="Counter display label"
              type="text"
              value={segment.counter.label}
              onChange={(e) =>
                onUpdateSegment((s) => ({
                  ...s,
                  counter: { ...s.counter, label: e.target.value },
                }))
              }
              className="w-full rounded bg-[#0B0D11] border border-[#2A3040] px-2 py-1.5 text-xs font-mono text-white"
            />
          </div>
        </div>
        <ParamSlider
          label="Countdown From (0 = count up)"
          value={segment.counter.countdownFrom}
          min={0}
          max={1024}
          step={1}
          onChange={(v) =>
            onUpdateSegment((s) => ({
              ...s,
              counter: { ...s.counter, countdownFrom: Math.round(v) },
            }))
          }
        />
      </section>

      {/* End Conditions */}
      <section className="space-y-2.5 pt-4 border-t border-[#1E2330]">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold text-white">End Conditions</h3>
          <button
            type="button"
            onClick={addEndCondition}
            className="inline-flex items-center gap-1 px-2 py-1 rounded bg-[#181D29] text-xs text-slate-200 border border-[#2A3244] hover:bg-[#232A3B]"
          >
            <Plus className="w-3 h-3" /> Add
          </button>
        </div>

        <div className="space-y-2">
          {segment.endConditions.map((ec) => (
            <div
              key={ec.id}
              className="flex items-center gap-1.5 p-2 rounded bg-[#0D1016] border border-[#222836]"
            >
              <input
                type="checkbox"
                checked={ec.enabled}
                onChange={(e) =>
                  onUpdateSegment((s) => ({
                    ...s,
                    endConditions: s.endConditions.map((c) =>
                      c.id === ec.id ? { ...c, enabled: e.target.checked } : c
                    ),
                  }))
                }
              />
              <select
                aria-label="End condition type"
                value={ec.type}
                onChange={(e) =>
                  onUpdateSegment((s) => ({
                    ...s,
                    endConditions: s.endConditions.map((c) =>
                      c.id === ec.id ? { ...c, type: e.target.value as EndConditionType } : c
                    ),
                  }))
                }
                className="flex-1 rounded bg-[#141821] border border-[#2A3040] px-1.5 py-1 text-xs text-slate-100"
              >
                <option value="time_cap">Time Cap (s)</option>
                <option value="arena_filled">Arena Filled ≥ %</option>
                <option value="paint_cleared">Paint Cleared ≥ %</option>
                <option value="counter_above">Counter ≥ X</option>
                <option value="counter_below">Counter ≤ X</option>
                <option value="object_count_equals">Object Count = N</option>
                <option value="object_count_gte">Object Count ≥ N</option>
                <option value="event_count">Event Count ≥ X</option>
              </select>
              <input
                aria-label="End condition value"
                type="number"
                value={ec.value}
                min={0}
                max={ec.type === 'time_cap' ? 120 : 10000}
                onChange={(e) =>
                  onUpdateSegment((s) => ({
                    ...s,
                    endConditions: s.endConditions.map((c) =>
                      c.id === ec.id ? { ...c, value: parseFloat(e.target.value) || 0 } : c
                    ),
                  }))
                }
                className="w-16 rounded bg-[#141821] border border-[#2A3040] px-1.5 py-1 text-xs font-mono text-white text-right"
              />
              {ec.type !== 'time_cap' && (
                <button
                  type="button"
                  onClick={() =>
                    onUpdateSegment((s) => ({
                      ...s,
                      endConditions: s.endConditions.filter((c) => c.id !== ec.id),
                    }))
                  }
                  aria-label="Remove end condition"
                  className="text-slate-500 hover:text-red-400"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* Stage Template & Layout Presets (Section 2) */}
      <section className="space-y-3 pt-4 border-t border-[#1E2330]">
        <h3 className="text-xs font-semibold text-white">Stage Layout & Template</h3>
        {activeLayout && (
          <ParamSlider
            label="Arena Scale"
            value={activeLayout.arenaScale}
            min={0.22}
            max={0.47}
            step={0.01}
            onChange={(v) => onUpdateActiveLayout((l) => ({ ...l, arenaScale: v }))}
          />
        )}

        <div className="space-y-1.5">
          <label className="block text-[11px] text-slate-400">Saved Layout Presets</label>
          <select
            aria-label="Saved layout preset"
            value={activeLayoutId}
            onChange={(e) => onSelectLayout(e.target.value)}
            className="w-full rounded bg-[#0B0D11] border border-[#2A3040] px-2 py-1.5 text-xs text-slate-100"
          >
            {Object.values(layouts).map((l) => (
              <option key={l.id} value={l.id}>
                {l.name} ({l.format})
              </option>
            ))}
          </select>
          <div className="flex items-center gap-1.5">
            <input
              aria-label="New layout preset name"
              type="text"
              placeholder="Save layout as..."
              value={newLayoutName}
              onChange={(e) => setNewLayoutName(e.target.value)}
              className="flex-1 rounded bg-[#0B0D11] border border-[#2A3040] px-2 py-1 text-xs text-white"
            />
            <button
              type="button"
              onClick={() => {
                if (!newLayoutName.trim()) return;
                onSaveLayoutPreset(newLayoutName.trim());
                setNewLayoutName('');
              }}
              className="px-2.5 py-1 rounded bg-[#1A202D] hover:bg-[#242C3D] border border-[#2B3446] text-xs font-medium text-white"
            >
              Save
            </button>
          </div>
        </div>

        <div className="space-y-1.5 text-xs text-slate-300">
          <div className="flex items-center justify-between">
            <span>Stage Background</span>
            <input
              aria-label="Stage background color"
              type="color"
              value={template.backgroundColor}
              onChange={(e) =>
                onUpdateTemplate((t) => ({ ...t, backgroundColor: e.target.value }))
              }
              className="w-7 h-6 rounded bg-transparent cursor-pointer"
            />
          </div>
          <label className="flex items-center justify-between">
            <span>Subtle Radial Glow</span>
            <input
              type="checkbox"
              checked={template.radialGlow}
              onChange={(e) => onUpdateTemplate((t) => ({ ...t, radialGlow: e.target.checked }))}
            />
          </label>
          <label className="flex items-center justify-between">
            <span>Edit Grid Overlay</span>
            <input
              type="checkbox"
              checked={template.editGrid}
              onChange={(e) => onUpdateTemplate((t) => ({ ...t, editGrid: e.target.checked }))}
            />
          </label>
          {activeFormat === '9:16' && (
            <label className="flex items-center justify-between">
              <span>Shorts 9:16 Safe-Zone Guides</span>
              <input
                type="checkbox"
                checked={template.showSafeZones}
                onChange={(e) =>
                  onUpdateTemplate((t) => ({ ...t, showSafeZones: e.target.checked }))
                }
              />
            </label>
          )}
          <label className="flex items-center justify-between">
            <span>Show Watermark</span>
            <input
              type="checkbox"
              checked={template.watermark.visible}
              onChange={(e) =>
                onUpdateTemplate((t) => ({
                  ...t,
                  watermark: { ...t.watermark, visible: e.target.checked },
                }))
              }
            />
          </label>
          {template.watermark.visible && (
            <input
              aria-label="Watermark text"
              type="text"
              value={template.watermark.text}
              onChange={(e) =>
                onUpdateTemplate((t) => ({
                  ...t,
                  watermark: { ...t.watermark, text: e.target.value },
                }))
              }
              className="w-full rounded bg-[#0B0D11] border border-[#2A3040] px-2 py-1 text-xs text-white"
            />
          )}
          <label className="flex items-center justify-between">
            <span>Show End-Card (Last 2s)</span>
            <input
              type="checkbox"
              checked={template.endCard.visible}
              onChange={(e) =>
                onUpdateTemplate((t) => ({
                  ...t,
                  endCard: { ...t.endCard, visible: e.target.checked },
                }))
              }
            />
          </label>
        </div>
      </section>
    </div>
  );
};
