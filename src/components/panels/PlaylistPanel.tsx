import React from 'react';
import {
  ArrowDown,
  ArrowUp,
  Copy,
  Film,
  Play,
  Plus,
  Smartphone,
  Trash2,
} from 'lucide-react';
import type { Segment } from '../../types/studio';
import { formatTimestamp } from '../../engine/pureLogic';

interface PlaylistPanelProps {
  segments: Segment[];
  activeIndex: number;
  playAllActive: boolean;
  onSelectSegment: (idx: number) => void;
  onAddSegment: () => void;
  onDuplicateSegment: (idx: number) => void;
  onDeleteSegment: (idx: number) => void;
  onMoveSegment: (from: number, to: number) => void;
  onLoadOriginal15: () => void;
  onCreateShortsVersion: () => void;
  onPlayAll: () => void;
  onStopPlayAll: () => void;
}

export const PlaylistPanel: React.FC<PlaylistPanelProps> = ({
  segments,
  activeIndex,
  playAllActive,
  onSelectSegment,
  onAddSegment,
  onDuplicateSegment,
  onDeleteSegment,
  onMoveSegment,
  onLoadOriginal15,
  onCreateShortsVersion,
  onPlayAll,
  onStopPlayAll,
}) => {
  const totalSec = segments.reduce((sum, s) => sum + (s.estimatedDuration || 28), 0);

  return (
    <div className="space-y-4 pb-8">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-xs font-semibold text-white">Playlist ({segments.length} segments)</h3>
          <p className="text-[11px] font-mono text-slate-400 mt-0.5">
            Total runtime ≈ {formatTimestamp(totalSec)} · Hard cuts only
          </p>
        </div>
        <button
          type="button"
          onClick={playAllActive ? onStopPlayAll : onPlayAll}
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded bg-[#FF2D2D] hover:bg-[#E02424] text-white text-xs font-semibold"
        >
          <Play className="w-3.5 h-3.5" />
          {playAllActive ? 'Stop All' : 'Play All'}
        </button>
      </div>

      {/* Quick Batch Actions */}
      <div className="grid grid-cols-2 gap-1.5">
        <button
          type="button"
          onClick={onLoadOriginal15}
          className="inline-flex items-center justify-center gap-1.5 px-2 py-2 rounded bg-[#161B26] hover:bg-[#202736] border border-[#283042] text-xs font-medium text-slate-100"
        >
          <Film className="w-3.5 h-3.5 text-[#FF2D2D]" />
          Load Original 15
        </button>
        <button
          type="button"
          onClick={onCreateShortsVersion}
          className="inline-flex items-center justify-center gap-1.5 px-2 py-2 rounded bg-[#161B26] hover:bg-[#202736] border border-[#283042] text-xs font-medium text-slate-100"
        >
          <Smartphone className="w-3.5 h-3.5 text-sky-400" />
          Shorts Version (9:16)
        </button>
      </div>

      {/* Segment List */}
      <div className="space-y-1.5">
        {segments.map((seg, idx) => (
          <div
            key={seg.id}
            draggable
            onDragStart={(e) => e.dataTransfer.setData('text/plain', String(idx))}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              const from = parseInt(e.dataTransfer.getData('text/plain'), 10);
              if (!Number.isNaN(from) && from !== idx) {
                onMoveSegment(from, idx);
              }
            }}
            className={`p-2.5 rounded-lg border transition-colors ${
              idx === activeIndex
                ? 'border-[#FF2D2D] bg-[#FF2D2D]/12'
                : 'border-[#202634] bg-[#0D1016] hover:bg-[#141923]'
            }`}
          >
            <div className="flex items-start justify-between gap-2">
              <button
                type="button"
                onClick={() => onSelectSegment(idx)}
                className="flex-1 text-left min-w-0"
              >
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs font-bold text-[#FF2D2D]">
                    {seg.number || String(idx + 1).padStart(2, '0')}
                  </span>
                  <span className="text-xs font-medium text-white truncate">
                    {seg.ruleText || seg.name}
                  </span>
                </div>
                <div className="text-[11px] font-mono text-slate-400 mt-0.5">
                  {seg.formatOverride === 'inherit' ? 'Inherit format' : seg.formatOverride} · ~{seg.estimatedDuration}s · {seg.ruleMode}
                </div>
              </button>

              <div className="flex items-center gap-0.5 shrink-0">
                <button
                  type="button"
                  onClick={() => idx > 0 && onMoveSegment(idx, idx - 1)}
                  disabled={idx === 0}
                  aria-label={`Move segment ${idx + 1} up`}
                  className="p-1 text-slate-400 hover:text-white disabled:opacity-25"
                >
                  <ArrowUp className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => idx < segments.length - 1 && onMoveSegment(idx, idx + 1)}
                  disabled={idx === segments.length - 1}
                  aria-label={`Move segment ${idx + 1} down`}
                  className="p-1 text-slate-400 hover:text-white disabled:opacity-25"
                >
                  <ArrowDown className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onDuplicateSegment(idx)}
                  aria-label={`Duplicate segment ${idx + 1}`}
                  className="p-1 text-slate-400 hover:text-white"
                >
                  <Copy className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteSegment(idx)}
                  disabled={segments.length <= 1}
                  aria-label={`Delete segment ${idx + 1}`}
                  className="p-1 text-slate-400 hover:text-red-400 disabled:opacity-25"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      <button
        type="button"
        onClick={onAddSegment}
        className="w-full py-2 rounded-lg border border-dashed border-[#2C3448] hover:border-[#FF2D2D] text-xs font-medium text-slate-300 hover:text-white inline-flex items-center justify-center gap-1.5"
      >
        <Plus className="w-3.5 h-3.5" />
        Add New Segment
      </button>
    </div>
  );
};
