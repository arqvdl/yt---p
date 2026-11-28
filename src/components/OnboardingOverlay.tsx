import React from 'react';
import { X } from 'lucide-react';

interface OnboardingOverlayProps {
  open: boolean;
  onClose: () => void;
}

const STEPS = [
  {
    num: '01',
    title: 'Pick a preset',
    body: 'Choose from the Original 15 satisfying physics simulations, 8 BallEngine creator modes, or build your own in the Rule tab.',
  },
  {
    num: '02',
    title: 'Press Play',
    body: 'Hit Space or Play to preview deterministic 60Hz physics with a live counter and synthesized audio. Press F to switch 16:9 ↔ 9:16.',
  },
  {
    num: '03',
    title: 'Press Record',
    body: 'Open the Record tab to capture exact 1920×1080 or 1080×1920 WebM video (single segment or full playlist) and split before/after thumbnails.',
  },
  {
    num: '04',
    title: 'Take your WebM to YouTube/Shorts',
    body: 'Upload directly to YouTube or Shorts, and copy generated titles, numbered rule descriptions, and chapter timestamps from the Publish tab.',
  },
];

export const OnboardingOverlay: React.FC<OnboardingOverlayProps> = ({ open, onClose }) => {
  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Quick start guide"
      className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
    >
      <div className="w-full max-w-xl bg-[#131720] border border-[#262C3A] rounded-xl p-6 space-y-5">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="font-display text-xl font-bold text-white">
              Sim Studio Unlimited — Quick Start
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              From idea to publish-ready YouTube 16:9 or Shorts 9:16 physics video in four steps.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close quick start guide"
            className="p-1.5 rounded-md text-slate-400 hover:text-white hover:bg-[#1E2431]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <ol className="space-y-3">
          {STEPS.map((step) => (
            <li
              key={step.num}
              className="flex items-start gap-3.5 p-3 rounded-lg bg-[#0D1016] border border-[#1E2330]"
            >
              <span className="font-mono text-sm font-bold text-[#FF2D2D] shrink-0 pt-0.5">
                {step.num}
              </span>
              <div>
                <h3 className="text-sm font-semibold text-white">{step.title}</h3>
                <p className="text-xs text-slate-400 mt-0.5 leading-relaxed">{step.body}</p>
              </div>
            </li>
          ))}
        </ol>

        <div className="flex items-center justify-between pt-2 border-t border-[#1E2330] text-[11px] text-slate-400">
          <span>Shortcuts: Space Play · R Restart · F Format · H Clean Stage · C Snapshot · Ctrl+Z Undo</span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-md bg-[#FF2D2D] hover:bg-[#E02424] text-white text-xs font-semibold transition-colors whitespace-nowrap"
          >
            Start Creating
          </button>
        </div>
      </div>
    </div>
  );
};
