import React, { useState } from 'react';
import { Music, Trash2, Upload } from 'lucide-react';
import type { AudioConfig, SimTelemetry } from '../../types/studio';
import { ParamSlider } from '../ParamSlider';

interface AudioPanelProps {
  audio: AudioConfig;
  audioCaptureSupported: boolean;
  bgMusicName: string;
  telemetry: SimTelemetry;
  onUpdateAudio: (updater: (a: AudioConfig) => AudioConfig) => void;
  onUploadBgMusic: (file: File) => Promise<string | null>;
  onClearBgMusic: () => void;
}

export const AudioPanel: React.FC<AudioPanelProps> = ({
  audio,
  audioCaptureSupported,
  bgMusicName,
  telemetry,
  onUpdateAudio,
  onUploadBgMusic,
  onClearBgMusic,
}) => {
  const [uploadErr, setUploadErr] = useState<string | null>(null);

  return (
    <div className="space-y-6 pb-8">
      {/* Browser Recording Audio Capture Capability */}
      <section
        className={`p-3 rounded-lg border text-xs ${
          audioCaptureSupported
            ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-200'
            : 'border-amber-500/40 bg-amber-500/10 text-amber-200'
        }`}
      >
        {audioCaptureSupported
          ? 'Browser audio capture supported — synthesized blips and background music are mixed into WebM recordings.'
          : 'Audio is not captured in this browser — record video here, add sound in your editor.'}
      </section>

      {/* Master Controls */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold text-white">Synthesized Audio Engine</h3>
          <label className="flex items-center gap-2 text-xs text-slate-300">
            <input
              type="checkbox"
              checked={audio.enabled}
              onChange={(e) => onUpdateAudio((a) => ({ ...a, enabled: e.target.checked }))}
            />
            Enabled
          </label>
        </div>
        <ParamSlider
          label="Master Volume"
          value={audio.masterVolume}
          min={0}
          max={1}
          step={0.05}
          onChange={(v) => onUpdateAudio((a) => ({ ...a, masterVolume: v }))}
        />
      </section>

      {/* Collision Blips */}
      <section className="space-y-3 pt-4 border-t border-[#1E2330]">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold text-white">Collision Blips</h3>
          <input
            type="checkbox"
            aria-label="Enable collision blips"
            checked={audio.blipEnabled}
            onChange={(e) => onUpdateAudio((a) => ({ ...a, blipEnabled: e.target.checked }))}
          />
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="block text-[11px] text-slate-400 mb-1">Pitch Mapping</label>
            <select
              aria-label="Pitch mapping"
              value={audio.pitchMapping}
              onChange={(e) =>
                onUpdateAudio((a) => ({
                  ...a,
                  pitchMapping: e.target.value as AudioConfig['pitchMapping'],
                }))
              }
              className="w-full rounded bg-[#0B0D11] border border-[#2A3040] px-2 py-1.5 text-xs text-slate-100"
            >
              <option value="count">By Object Count (1→3000)</option>
              <option value="size">By Object Size</option>
              <option value="fixed">Fixed Pitch</option>
            </select>
          </div>
          <div>
            <label className="block text-[11px] text-slate-400 mb-1">Waveform</label>
            <select
              aria-label="Blip waveform"
              value={audio.blipWave}
              onChange={(e) =>
                onUpdateAudio((a) => ({
                  ...a,
                  blipWave: e.target.value as 'sine' | 'triangle',
                }))
              }
              className="w-full rounded bg-[#0B0D11] border border-[#2A3040] px-2 py-1.5 text-xs text-slate-100"
            >
              <option value="sine">Sine</option>
              <option value="triangle">Triangle</option>
            </select>
          </div>
        </div>
        <ParamSlider
          label="Base Pitch"
          value={audio.basePitch}
          min={100}
          max={1200}
          step={10}
          unit="Hz"
          onChange={(v) => onUpdateAudio((a) => ({ ...a, basePitch: v }))}
        />
        <ParamSlider
          label="Pitch Range"
          value={audio.pitchRange}
          min={0}
          max={1800}
          step={25}
          unit="Hz"
          onChange={(v) => onUpdateAudio((a) => ({ ...a, pitchRange: v }))}
        />
        <ParamSlider
          label="Max Simultaneous Blips / Frame"
          value={audio.maxBlipsPerFrame}
          min={1}
          max={16}
          step={1}
          onChange={(v) => onUpdateAudio((a) => ({ ...a, maxBlipsPerFrame: Math.round(v) }))}
        />
      </section>

      {/* Music Sync Scale Sequencer (Section 9) */}
      <section className="space-y-3 pt-4 border-t border-[#1E2330]">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <Music className="w-3.5 h-3.5 text-[#FF2D2D]" />
            <h3 className="text-xs font-semibold text-white">Music Sync Sequencer</h3>
          </div>
          <label className="flex items-center gap-2 text-xs text-slate-300">
            <input
              type="checkbox"
              checked={audio.musicSync.enabled}
              onChange={(e) =>
                onUpdateAudio((a) => ({
                  ...a,
                  musicSync: { ...a.musicSync, enabled: e.target.checked },
                }))
              }
            />
            Active
          </label>
        </div>

        <p className="text-[11px] text-slate-400">
          ⚠ Built-in scale & note sequencer implemented; raw .mid MIDI file import omitted.
        </p>

        <div className="grid grid-cols-3 gap-1.5">
          <div>
            <label className="block text-[11px] text-slate-400 mb-1">Scale</label>
            <select
              aria-label="Music Sync scale"
              value={audio.musicSync.scale}
              onChange={(e) =>
                onUpdateAudio((a) => ({
                  ...a,
                  musicSync: {
                    ...a.musicSync,
                    scale: e.target.value as AudioConfig['musicSync']['scale'],
                  },
                }))
              }
              className="w-full rounded bg-[#0B0D11] border border-[#2A3040] px-1.5 py-1 text-xs text-slate-100"
            >
              <option value="pentatonic">Pentatonic</option>
              <option value="major">Major</option>
              <option value="minor">Minor</option>
            </select>
          </div>
          <div>
            <label className="block text-[11px] text-slate-400 mb-1">Root</label>
            <select
              aria-label="Music Sync root note"
              value={audio.musicSync.rootNote}
              onChange={(e) =>
                onUpdateAudio((a) => ({
                  ...a,
                  musicSync: { ...a.musicSync, rootNote: e.target.value },
                }))
              }
              className="w-full rounded bg-[#0B0D11] border border-[#2A3040] px-1.5 py-1 text-xs font-mono text-slate-100"
            >
              {['C4', 'D4', 'E4', 'F4', 'G4', 'A4', 'B4', 'C5'].map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] text-slate-400 mb-1">Mode</label>
            <select
              aria-label="Music Sync direction"
              value={audio.musicSync.mode}
              onChange={(e) =>
                onUpdateAudio((a) => ({
                  ...a,
                  musicSync: {
                    ...a.musicSync,
                    mode: e.target.value as AudioConfig['musicSync']['mode'],
                  },
                }))
              }
              className="w-full rounded bg-[#0B0D11] border border-[#2A3040] px-1.5 py-1 text-xs text-slate-100"
            >
              <option value="ascending">Ascending</option>
              <option value="descending">Descending</option>
              <option value="sequence">Note Sequence</option>
            </select>
          </div>
        </div>

        <ParamSlider
          label="Tempo Gate"
          value={audio.musicSync.tempo}
          min={60}
          max={220}
          step={2}
          unit="BPM"
          onChange={(v) =>
            onUpdateAudio((a) => ({ ...a, musicSync: { ...a.musicSync, tempo: v } }))
          }
        />

        {audio.musicSync.mode === 'sequence' && (
          <div>
            <label className="block text-[11px] text-slate-400 mb-1">Note Sequence (space-separated)</label>
            <input
              aria-label="Music Sync note sequence"
              type="text"
              value={audio.musicSync.sequence}
              onChange={(e) =>
                onUpdateAudio((a) => ({
                  ...a,
                  musicSync: { ...a.musicSync, sequence: e.target.value },
                }))
              }
              className="w-full rounded bg-[#0B0D11] border border-[#2A3040] px-2 py-1.5 text-xs font-mono text-white"
            />
          </div>
        )}

        {telemetry.lastMusicNote && (
          <div className="text-[11px] font-mono text-slate-300">
            Last note: <span className="text-[#FF6B6B]">{telemetry.lastMusicNote.note}</span> ({Math.round(telemetry.lastMusicNote.freq)} Hz · step #{telemetry.lastMusicNote.step})
          </div>
        )}
      </section>

      {/* Action Sounds */}
      <section className="space-y-2.5 pt-4 border-t border-[#1E2330]">
        <h3 className="text-xs font-semibold text-white">Action Effects</h3>
        {(
          [
            ['split', 'Split (Pop)'],
            ['merge', 'Merge (Thunk)'],
            ['spawn', 'Spawn (Drop)'],
            ['escape', 'Escape (Chime)'],
            ['resolve', 'End-of-Segment Chord'],
          ] as const
        ).map(([key, label]) => (
          <div key={key} className="space-y-1">
            <label className="flex items-center justify-between text-xs text-slate-300">
              <span>{label}</span>
              <input
                type="checkbox"
                checked={audio.actionSounds[key].enabled}
                onChange={(e) =>
                  onUpdateAudio((a) => ({
                    ...a,
                    actionSounds: {
                      ...a.actionSounds,
                      [key]: { ...a.actionSounds[key], enabled: e.target.checked },
                    },
                  }))
                }
              />
            </label>
          </div>
        ))}
      </section>

      {/* Background Music MP3 */}
      <section className="space-y-2.5 pt-4 border-t border-[#1E2330]">
        <h3 className="text-xs font-semibold text-white">Background Music Loop</h3>
        <div className="flex items-center gap-2">
          <label className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded bg-[#161B26] hover:bg-[#202736] border border-[#283042] text-xs font-medium text-slate-200 cursor-pointer">
            <Upload className="w-3.5 h-3.5" />
            {bgMusicName || 'Load MP3 / Audio File'}
            <input
              type="file"
              accept="audio/*"
              className="hidden"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                const err = await onUploadBgMusic(file);
                setUploadErr(err);
              }}
            />
          </label>
          {bgMusicName && (
            <button
              type="button"
              onClick={onClearBgMusic}
              aria-label="Remove background music"
              className="p-2 rounded bg-[#161B26] border border-[#283042] text-red-400 hover:text-red-300"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
        {uploadErr && <p className="text-xs text-red-400">{uploadErr}</p>}
        <ParamSlider
          label="Background Music Volume"
          value={audio.bgMusicVolume}
          min={0}
          max={1}
          step={0.05}
          onChange={(v) => onUpdateAudio((a) => ({ ...a, bgMusicVolume: v }))}
        />
      </section>
    </div>
  );
};
