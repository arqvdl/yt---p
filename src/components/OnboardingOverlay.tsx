import React, { useEffect, useState } from 'react';
import { Check, Copy, Download, FolderDown, Play, Terminal, X } from 'lucide-react';

interface OnboardingOverlayProps {
  open: boolean;
  onClose: () => void;
}

const QUICK_START_STEPS = [
  {
    num: '01',
    title: 'Pick a preset',
    body: 'Choose from the Original 15 physics simulations, 8 creator modes, AI Code, or build rules in the Rule tab.',
  },
  {
    num: '02',
    title: 'Press Play',
    body: 'Hit Space or Play for deterministic 60Hz physics, live counter, and synthesized audio. Press F for 16:9 ↔ 9:16.',
  },
  {
    num: '03',
    title: 'Press Record',
    body: 'Capture native 1920×1080 or 1080×1920 WebM video (segment or full playlist) plus split before/after thumbnails.',
  },
  {
    num: '04',
    title: 'Publish to YouTube / Shorts',
    body: 'Upload your WebM directly and copy generated titles, numbered rule descriptions, and timestamps in Publish.',
  },
];

interface LocalSetupStep {
  id: string;
  num: string;
  title: string;
  description: string;
  command: string;
  hint?: string;
}

const LOCAL_SETUP_STEPS: LocalSetupStep[] = [
  {
    id: 'prereq',
    num: '01',
    title: 'Install Node.js & verify npm',
    description:
      'Install Node.js v18+ (v20 LTS recommended) from nodejs.org, which bundles npm automatically. Confirm both tools are available in your terminal:',
    command: 'node -v && npm -v',
  },
  {
    id: 'download',
    num: '02',
    title: 'Download & open the project folder',
    description:
      'Export or download the project ZIP (or clone your repository), extract it, and navigate into the root directory containing package.json and vite.config.ts:',
    command: 'cd sim-studio-unlimited',
  },
  {
    id: 'install',
    num: '03',
    title: 'Install npm dependencies',
    description:
      'Download React, Vite, Matter.js, Tailwind CSS, Lucide icons, and TypeScript tooling defined in package.json:',
    command: 'npm install',
  },
  {
    id: 'run',
    num: '04',
    title: 'Run locally with Vite',
    description:
      'Start the local Vite development server on port 3000, then open http://localhost:3000 in Chromium, Chrome, Edge, or Firefox:',
    command: 'npm run dev',
    hint: 'Serves live at http://localhost:3000 (runs vite --port=3000 --host=0.0.0.0)',
  },
  {
    id: 'build',
    num: '05',
    title: 'Production build & preview (optional)',
    description:
      'Create an optimized static bundle in dist/ and test the production build locally (or run npm run lint for TypeScript verification):',
    command: 'npm run build && npm run preview',
  },
];

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      return true;
    } catch {
      return false;
    }
  }
}

export const OnboardingOverlay: React.FC<OnboardingOverlayProps> = ({ open, onClose }) => {
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const handleCopy = async (id: string, text: string) => {
    const ok = await copyText(text);
    if (ok) {
      setCopiedId(id);
      window.setTimeout(() => {
        setCopiedId((cur) => (cur === id ? null : cur));
      }, 1800);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Help and getting started guide"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
    >
      <div className="w-full max-w-2xl max-h-[88vh] flex flex-col bg-[#131720] border border-[#262C3A] rounded-xl overflow-hidden shadow-2xl">
        {/* Pinned Header */}
        <div className="flex items-start justify-between gap-4 px-6 py-4 border-b border-[#1E2330] shrink-0">
          <div>
            <h2 className="font-display text-lg font-bold text-white">
              Sim Studio Unlimited — Help &amp; Guide
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Quick studio workflow and step-by-step instructions to run this project locally with Vite.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close help guide"
            className="p-1.5 rounded-md text-slate-400 hover:text-white hover:bg-[#1E2431] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto px-6 py-4 space-y-5 min-h-0">
          {/* Section 1: Quick Start */}
          <section aria-labelledby="onboarding-quickstart-heading" className="space-y-2.5">
            <div className="flex items-center gap-2">
              <Play className="w-3.5 h-3.5 text-[#FF2D2D]" />
              <h3
                id="onboarding-quickstart-heading"
                className="text-xs font-semibold uppercase tracking-wider text-slate-200"
              >
                Quick Start
              </h3>
            </div>
            <ol className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {QUICK_START_STEPS.map((step) => (
                <li
                  key={step.num}
                  className="flex items-start gap-3 p-3 rounded-lg bg-[#0D1016] border border-[#1E2330]"
                >
                  <span className="font-mono text-xs font-bold text-[#FF2D2D] shrink-0 pt-0.5">
                    {step.num}
                  </span>
                  <div className="min-w-0">
                    <h4 className="text-xs font-semibold text-white">{step.title}</h4>
                    <p className="text-[11px] text-slate-400 mt-0.5 leading-relaxed">{step.body}</p>
                  </div>
                </li>
              ))}
            </ol>
          </section>

          {/* Section 2: Getting Started (Local Vite Setup) */}
          <section
            aria-labelledby="onboarding-getting-started-heading"
            className="space-y-3 pt-4 border-t border-[#1E2330]"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Terminal className="w-3.5 h-3.5 text-[#FF2D2D]" />
                <h3
                  id="onboarding-getting-started-heading"
                  className="text-xs font-semibold uppercase tracking-wider text-slate-200"
                >
                  Getting Started — Run Locally with Vite
                </h3>
              </div>
              <button
                type="button"
                onClick={() => handleCopy('all-cmds', 'npm install && npm run dev')}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-[#181D29] hover:bg-[#22293A] border border-[#2B3245] text-[11px] font-medium text-slate-200 transition-colors"
              >
                {copiedId === 'all-cmds' ? (
                  <>
                    <Check className="w-3 h-3 text-emerald-400" />
                    <span className="text-emerald-400">Copied setup commands</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3 h-3 text-slate-400" />
                    <span>Copy install &amp; run</span>
                  </>
                )}
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 px-3 py-2 rounded-lg bg-[#0D1016] border border-[#1E2330] text-[11px] text-slate-400">
              <span className="inline-flex items-center gap-1.5 text-slate-300 font-medium">
                <FolderDown className="w-3.5 h-3.5 text-slate-400" />
                Stack:
              </span>
              <span>React 19 · TypeScript · Vite 8 · Tailwind CSS v4 · Matter.js</span>
              <span className="inline-flex items-center gap-1 text-slate-300 ml-auto">
                <Download className="w-3 h-3 text-slate-400" />
                Requires Node.js v18+ &amp; npm
              </span>
            </div>

            <ol className="space-y-2.5">
              {LOCAL_SETUP_STEPS.map((step) => (
                <li
                  key={step.id}
                  className="p-3 rounded-lg bg-[#0D1016] border border-[#1E2330] space-y-2"
                >
                  <div className="flex items-start gap-3">
                    <span className="font-mono text-xs font-bold text-[#FF2D2D] shrink-0 pt-0.5">
                      {step.num}
                    </span>
                    <div className="min-w-0 flex-1">
                      <h4 className="text-xs font-semibold text-white">{step.title}</h4>
                      <p className="text-[11px] text-slate-400 mt-0.5 leading-relaxed">
                        {step.description}
                      </p>
                    </div>
                  </div>

                  <div className="ml-7 flex items-center justify-between gap-2 px-3 py-1.5 rounded bg-[#080A0F] border border-[#1D2330]">
                    <code className="font-mono text-xs text-emerald-300 truncate">
                      <span className="text-slate-500 select-none mr-2">$</span>
                      {step.command}
                    </code>
                    <button
                      type="button"
                      onClick={() => handleCopy(step.id, step.command)}
                      aria-label={`Copy command: ${step.command}`}
                      className="shrink-0 inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] text-slate-400 hover:text-white hover:bg-[#1A202E] transition-colors"
                    >
                      {copiedId === step.id ? (
                        <>
                          <Check className="w-3 h-3 text-emerald-400" />
                          <span className="text-emerald-400">Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3 h-3" />
                          <span>Copy</span>
                        </>
                      )}
                    </button>
                  </div>

                  {step.hint && (
                    <p className="ml-7 text-[11px] text-slate-500 font-mono">{step.hint}</p>
                  )}
                </li>
              ))}
            </ol>
          </section>
        </div>

        {/* Pinned Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-3.5 border-t border-[#1E2330] bg-[#10131B] text-[11px] text-slate-400 shrink-0">
          <span>
            Shortcuts: <span className="font-mono text-slate-300">Space</span> Play ·{' '}
            <span className="font-mono text-slate-300">R</span> Restart ·{' '}
            <span className="font-mono text-slate-300">F</span> Format ·{' '}
            <span className="font-mono text-slate-300">H</span> Clean Stage ·{' '}
            <span className="font-mono text-slate-300">C</span> Snapshot ·{' '}
            <span className="font-mono text-slate-300">Ctrl+Z</span> Undo
          </span>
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
