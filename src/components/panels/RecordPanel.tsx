import React, { useState } from 'react';
import { Camera, Circle, Download, Film, Image as ImageIcon, Square } from 'lucide-react';
import type { Segment, SimTelemetry, StageFormat } from '../../types/studio';

interface RecordPanelProps {
  activeFormat: StageFormat;
  stageWidth: number;
  stageHeight: number;
  segment: Segment;
  telemetry: SimTelemetry;
  isRecording: boolean;
  recordingMode: 'segment' | 'playlist' | null;
  recordingSeconds: number;
  audioCaptureSupported: boolean;
  recorderError: string | null;
  lastRecordingInfo: { filename: string; sizeKB: number; width: number; height: number; hasAudio: boolean } | null;
  onStartRecordSegment: () => void;
  onStartRecordPlaylist: () => void;
  onStopRecording: () => void;
  onCaptureFrame: () => void;
  onCaptureBeforeFrame: () => void;
  onGenerateThumbnail: (beforeLabel: string, afterLabel: string) => Promise<string | null>;
  onDownloadThumbnail: (beforeLabel: string, afterLabel: string) => Promise<void>;
}

export const RecordPanel: React.FC<RecordPanelProps> = ({
  activeFormat,
  stageWidth,
  stageHeight,
  segment,
  telemetry,
  isRecording,
  recordingMode,
  recordingSeconds,
  audioCaptureSupported,
  recorderError,
  lastRecordingInfo,
  onStartRecordSegment,
  onStartRecordPlaylist,
  onStopRecording,
  onCaptureFrame,
  onCaptureBeforeFrame,
  onGenerateThumbnail,
  onDownloadThumbnail,
}) => {
  const [beforeLabel, setBeforeLabel] = useState('1 BALL');
  const [customAfterLabel, setCustomAfterLabel] = useState('');
  const [thumbPreview, setThumbPreview] = useState<string | null>(null);

  const liveAfterLabel =
    customAfterLabel.trim() || `${telemetry.counterFormatted} ${segment.counter.label.toUpperCase()}`;

  return (
    <div className="space-y-6 pb-8">
      {/* Audio Capture Status (Non-negotiable warning if unsupported) */}
      <section
        className={`p-3 rounded-lg border text-xs ${
          audioCaptureSupported
            ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-200'
            : 'border-amber-500/50 bg-amber-500/15 text-amber-100 font-medium'
        }`}
      >
        {audioCaptureSupported
          ? `Recording ready at ${stageWidth}×${stageHeight} (${activeFormat}) with synthesized audio.`
          : 'Audio is not captured in this browser — record video here, add sound in your editor.'}
      </section>

      {/* Video Recorder (Section 11) */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold text-white">Direct WebM Recorder (60 fps)</h3>
          <span className="text-[11px] font-mono text-slate-400">
            {stageWidth}×{stageHeight}
          </span>
        </div>

        {isRecording ? (
          <div className="p-3 rounded-lg bg-[#FF2D2D]/15 border border-[#FF2D2D]/50 space-y-2.5">
            <div className="flex items-center justify-between text-xs font-mono">
              <span className="font-bold text-[#FF6B6B]">
                REC ({recordingMode === 'playlist' ? 'FULL PLAYLIST' : 'SEGMENT'})
              </span>
              <span className="text-white">{recordingSeconds.toFixed(1)}s</span>
            </div>
            <button
              type="button"
              onClick={onStopRecording}
              className="w-full py-2 rounded-md bg-[#FF2D2D] hover:bg-[#E02424] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5"
            >
              <Square className="w-3.5 h-3.5 fill-current" />
              Stop & Download WebM
            </button>
          </div>
        ) : (
          <div className="space-y-2">
            <button
              type="button"
              onClick={onStartRecordSegment}
              className="w-full py-2.5 rounded-md bg-[#FF2D2D] hover:bg-[#E02424] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5"
            >
              <Circle className="w-3.5 h-3.5 fill-current" />
              Record Segment ({activeFormat})
            </button>
            <button
              type="button"
              onClick={onStartRecordPlaylist}
              className="w-full py-2 rounded-md bg-[#181D29] hover:bg-[#22293A] border border-[#2C3548] text-slate-100 text-xs font-medium inline-flex items-center justify-center gap-1.5"
            >
              <Film className="w-3.5 h-3.5 text-[#FF2D2D]" />
              Record Full Playlist (Hard Cuts)
            </button>
          </div>
        )}

        {recorderError && (
          <p className="text-xs text-red-300 bg-red-500/15 border border-red-500/40 rounded p-2">
            {recorderError}
          </p>
        )}

        {lastRecordingInfo && (
          <div className="text-[11px] font-mono text-slate-300 bg-[#0D1016] border border-[#222836] rounded p-2 space-y-0.5">
            <div className="truncate text-white">{lastRecordingInfo.filename}</div>
            <div>
              {lastRecordingInfo.width}×{lastRecordingInfo.height} · {lastRecordingInfo.sizeKB} KB · Audio:{' '}
              {lastRecordingInfo.hasAudio ? 'Captured' : 'Video Only'}
            </div>
          </div>
        )}

        <p className="text-[11px] text-slate-400 leading-relaxed">
          YouTube and Shorts accept WebM directly. Convert to MP4 in CapCut/VLC only if your editor requires it.
        </p>
        <p className="text-[11px] text-slate-500">
          ⚠ In-browser MP4 conversion via ffmpeg.wasm is omitted to keep zero-setup instant performance.
        </p>
      </section>

      {/* Frame Snapshot */}
      <section className="space-y-2 pt-4 border-t border-[#1E2330]">
        <h3 className="text-xs font-semibold text-white">Frame Snapshot</h3>
        <button
          type="button"
          onClick={onCaptureFrame}
          className="w-full py-2 rounded-md bg-[#161B26] hover:bg-[#202736] border border-[#283042] text-xs font-medium text-slate-100 inline-flex items-center justify-center gap-1.5"
        >
          <Camera className="w-3.5 h-3.5" />
          Download PNG Snapshot (C)
        </button>
      </section>

      {/* Thumbnail Studio (Before / After Split PNG) */}
      <section className="space-y-3 pt-4 border-t border-[#1E2330]">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold text-white">Thumbnail Studio (Split PNG)</h3>
          <button
            type="button"
            onClick={onCaptureBeforeFrame}
            className="text-[11px] text-sky-400 hover:text-sky-300"
          >
            Set Current as Before
          </button>
        </div>

        <div className="space-y-2">
          <div>
            <label className="block text-[11px] text-slate-400 mb-1">Left Half Label (Before)</label>
            <input
              aria-label="Before thumbnail label"
              type="text"
              value={beforeLabel}
              onChange={(e) => setBeforeLabel(e.target.value)}
              className="w-full rounded bg-[#0B0D11] border border-[#2A3040] px-2 py-1.5 text-xs font-mono text-white"
            />
          </div>
          <div>
            <label className="block text-[11px] text-slate-400 mb-1">
              Right Half Label (Blank = Live Counter: {telemetry.counterFormatted} {segment.counter.label})
            </label>
            <input
              aria-label="After thumbnail label"
              type="text"
              placeholder={`${telemetry.counterFormatted} ${segment.counter.label}`}
              value={customAfterLabel}
              onChange={(e) => setCustomAfterLabel(e.target.value)}
              className="w-full rounded bg-[#0B0D11] border border-[#2A3040] px-2 py-1.5 text-xs font-mono text-white"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={async () => {
              const url = await onGenerateThumbnail(beforeLabel, liveAfterLabel);
              if (url) setThumbPreview(url);
            }}
            className="py-2 rounded bg-[#161B26] hover:bg-[#202736] border border-[#283042] text-xs font-medium text-slate-200 inline-flex items-center justify-center gap-1.5"
          >
            <ImageIcon className="w-3.5 h-3.5" />
            Preview Split
          </button>
          <button
            type="button"
            onClick={() => onDownloadThumbnail(beforeLabel, liveAfterLabel)}
            className="py-2 rounded bg-[#FF2D2D] hover:bg-[#E02424] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" />
            Export PNG
          </button>
        </div>

        {thumbPreview && (
          <div className="rounded-lg overflow-hidden border border-[#2A3040]">
            <img
              src={thumbPreview}
              alt="Split before and after thumbnail preview"
              className="w-full h-auto block"
            />
          </div>
        )}
      </section>
    </div>
  );
};
