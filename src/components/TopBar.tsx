import React from 'react';
import {
  Camera,
  Eye,
  EyeOff,
  HelpCircle,
  Pause,
  Play,
  RotateCcw,
} from 'lucide-react';
import type { SimTelemetry, StageFormat } from '../types/studio';

interface TopBarProps {
  projectName: string;
  activeFormat: StageFormat;
  customWidth: number;
  customHeight: number;
  isPlaying: boolean;
  isRecording: boolean;
  recordingSeconds: number;
  cleanStage: boolean;
  telemetry: SimTelemetry;
  onFormatChange: (fmt: StageFormat) => void;
  onCustomSizeChange: (w: number, h: number) => void;
  onTogglePlay: () => void;
  onRestart: () => void;
  onToggleCleanStage: () => void;
  onCaptureFrame: () => void;
  onOpenHelp: () => void;
}

const FORMATS: { id: StageFormat; label: string }[] = [
  { id: '16:9', label: '16:9' },
  { id: '9:16', label: '9:16' },
  { id: '1:1', label: '1:1' },
  { id: '4:5', label: '4:5' },
  { id: 'custom', label: 'Custom' },
];

export const TopBar: React.FC<TopBarProps> = ({
  projectName,
  activeFormat,
  customWidth,
  customHeight,
  isPlaying,
  isRecording,
  recordingSeconds,
  cleanStage,
  telemetry,
  onFormatChange,
  onCustomSizeChange,
  onTogglePlay,
  onRestart,
  onToggleCleanStage,
  onCaptureFrame,
  onOpenHelp,
}) => {
  return (
    <header className="h-13 shrink-0 bg-[#11141B] border-b border-[#222734] px-4 flex items-center justify-between gap-4 select-none">
      {/* Zone 1: Brand & Project Title */}
      <div className="flex items-center gap-3 min-w-0">
        <span className="font-display font-bold text-sm tracking-tight text-white whitespace-nowrap shrink-0">
          Sim Studio Unlimited
        </span>
        <span aria-hidden="true" className="text-slate-600">/</span>
        <span className="text-xs text-slate-300 truncate max-w-[180px]" title={projectName}>
          {projectName}
        </span>
      </div>

      {/* Zone 2: Format Switcher & Playback Transport */}
      <div className="flex items-center gap-3 shrink-0">
        <div
          role="group"
          aria-label="Stage format"
          className="flex items-center bg-[#0B0D11] border border-[#222734] rounded-md p-0.5"
        >
          {FORMATS.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => onFormatChange(f.id)}
              aria-pressed={activeFormat === f.id}
              className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                activeFormat === f.id
                  ? 'bg-[#FF2D2D] text-white'
                  : 'text-slate-400 hover:text-slate-100'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        {activeFormat === 'custom' && (
          <div className="flex items-center gap-1 text-xs font-mono">
            <input
              aria-label="Custom width"
              type="number"
              min={320}
              max={3840}
              value={customWidth}
              onChange={(e) => onCustomSizeChange(parseInt(e.target.value, 10) || 1920, customHeight)}
              className="w-16 rounded bg-[#0B0D11] border border-[#2A3040] px-1.5 py-1 text-slate-100 text-xs"
            />
            <span className="text-slate-500">×</span>
            <input
              aria-label="Custom height"
              type="number"
              min={320}
              max={3840}
              value={customHeight}
              onChange={(e) => onCustomSizeChange(customWidth, parseInt(e.target.value, 10) || 1080)}
              className="w-16 rounded bg-[#0B0D11] border border-[#2A3040] px-1.5 py-1 text-slate-100 text-xs"
            />
          </div>
        )}

        <div className="h-5 w-px bg-[#222734]" />

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onTogglePlay}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold bg-[#FF2D2D] hover:bg-[#E02424] text-white transition-colors whitespace-nowrap shrink-0"
          >
            {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            {isPlaying ? 'Pause' : 'Play'}
          </button>
          <button
            type="button"
            onClick={onRestart}
            title="Restart segment (R)"
            aria-label="Restart segment"
            className="p-1.5 rounded-md border border-[#262C3A] bg-[#161A23] text-slate-200 hover:bg-[#1E2431] transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onCaptureFrame}
            title="Capture PNG frame (C)"
            aria-label="Capture PNG frame"
            className="p-1.5 rounded-md border border-[#262C3A] bg-[#161A23] text-slate-200 hover:bg-[#1E2431] transition-colors"
          >
            <Camera className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onToggleCleanStage}
            title="Clean Stage (H)"
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium border transition-colors whitespace-nowrap shrink-0 ${
              cleanStage
                ? 'border-[#FF2D2D] bg-[#FF2D2D]/15 text-[#FF6B6B]'
                : 'border-[#262C3A] bg-[#161A23] text-slate-300 hover:text-white'
            }`}
          >
            {cleanStage ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
            Clean Stage
          </button>
        </div>
      </div>

      {/* Zone 3: Live Readout (strictly outside recorded canvas) + Help */}
      <div className="flex items-center gap-3 shrink-0">
        {isRecording && (
          <span className="inline-flex items-center gap-1.5 text-xs font-mono font-semibold text-[#FF2D2D] whitespace-nowrap">
            REC {recordingSeconds.toFixed(1)}s
          </span>
        )}
        <div
          data-testid="live-telemetry"
          className="hidden lg:flex items-center gap-2 text-xs font-mono tabular-nums text-slate-400 whitespace-nowrap"
        >
          <span>{telemetry.fps} fps</span>
          <span aria-hidden="true">·</span>
          <span>{telemetry.objectCount} obj</span>
          <span aria-hidden="true">·</span>
          <span>{telemetry.elapsed.toFixed(1)}s</span>
        </div>
        <button
          type="button"
          onClick={onOpenHelp}
          aria-label="Help and getting started guide"
          title="Help & Getting Started"
          className="p-1.5 rounded-md border border-[#262C3A] bg-[#161A23] text-slate-300 hover:text-white transition-colors"
        >
          <HelpCircle className="w-3.5 h-3.5" />
        </button>
      </div>
    </header>
  );
};
