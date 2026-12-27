import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookmarkPlus,
  Check,
  Code2,
  Copy,
  Maximize2,
  Minimize2,
  Play,
  Sparkles,
  Wrench,
} from 'lucide-react';
import type { Segment } from '../../types/studio';
import {
  buildErrorFixPrompt,
  buildExternalAIPrompt,
  CODE_TEMPLATES,
  detectCodeKind,
  extractCodeBlock,
  NEEDLE_SPLIT_TEMPLATE_CODE,
  parseAndApplyCodeToSegment,
} from '../../engine/codeBlueprint';

interface CodePanelProps {
  segment: Segment;
  runtimeError: string | null;
  onApplySegment: (nextSegment: Segment, autoPlay: boolean) => void;
  onSaveAsPreset: (seg: Segment) => void;
}

export const CodePanel: React.FC<CodePanelProps> = ({
  segment,
  runtimeError,
  onApplySegment,
  onSaveAsPreset,
}) => {
  const [ideaInput, setIdeaInput] = useState(
    'یک توپ بزرگ داخل یک دایره هست، کف دایره یک سوزن برجسته هست، هر بار که این توپ به سوزن می‌خورد نصف می‌شود و تعدادش دو برابر می‌شود تا دایره پر شود.'
  );
  const [promptMode, setPromptMode] = useState<'js' | 'json'>('js');
  const [codeText, setCodeText] = useState<string>(
    segment.customCode?.trim() || NEEDLE_SPLIT_TEMPLATE_CODE
  );
  const [copiedPrompt, setCopiedPrompt] = useState(false);
  const [copiedFix, setCopiedFix] = useState(false);
  const [showPromptPreview, setShowPromptPreview] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{
    kind: 'ok' | 'err';
    text: string;
  } | null>(null);
  const [savedToast, setSavedToast] = useState(false);

  // Sync editor when user switches to a segment that already carries customCode
  useEffect(() => {
    if (segment.customCode && segment.customCode.trim()) {
      setCodeText(segment.customCode);
    }
  }, [segment.id, segment.customCode]);

  const masterPrompt = useMemo(
    () => buildExternalAIPrompt(ideaInput, promptMode),
    [ideaInput, promptMode]
  );

  const detectedKind = useMemo(() => {
    const { code, hint } = extractCodeBlock(codeText);
    if (!code) return null;
    return detectCodeKind(code, hint);
  }, [codeText]);

  const copyToClipboard = async (text: string, onSuccess: () => void) => {
    try {
      await navigator.clipboard.writeText(text);
      onSuccess();
    } catch {
      // Fallback for restricted clipboard environments
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      onSuccess();
    }
  };

  const handleCopyMasterPrompt = () => {
    void copyToClipboard(masterPrompt, () => {
      setCopiedPrompt(true);
      setTimeout(() => setCopiedPrompt(false), 2000);
    });
  };

  const handleLoadAndRun = (autoPlay: boolean) => {
    const result = parseAndApplyCodeToSegment(codeText, segment);
    if (!result.ok) {
      setStatusMessage({ kind: 'err', text: result.error });
      return;
    }
    setStatusMessage({ kind: 'ok', text: result.summary });
    onApplySegment(result.segment, autoPlay);
  };

  const handleSavePreset = () => {
    const result = parseAndApplyCodeToSegment(codeText, segment);
    if (!result.ok) {
      setStatusMessage({ kind: 'err', text: result.error });
      return;
    }
    onSaveAsPreset(result.segment);
    setStatusMessage({ kind: 'ok', text: `Saved "${result.segment.name}" to Rule → User Saved.` });
    setSavedToast(true);
    setTimeout(() => setSavedToast(false), 2200);
  };

  const activeError = runtimeError || (statusMessage?.kind === 'err' ? statusMessage.text : null);

  const renderCoreContent = (isModal: boolean) => (
    <div className={isModal ? 'grid grid-cols-12 gap-5 h-full min-h-0' : 'space-y-5 pb-8'}>
      {/* STEP 1: Copy Master Prompt for ANY External AI */}
      <section className={isModal ? 'col-span-5 flex flex-col gap-3 min-h-0 overflow-y-auto pr-1' : 'space-y-2.5'}>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <span className="w-4 h-4 rounded bg-[#FF2D2D] text-white text-[10px] font-bold flex items-center justify-center">
              1
            </span>
            <h3 className="text-xs font-semibold text-white">Copy Prompt for Any AI (Free)</h3>
          </div>
          {!isModal && (
            <button
              type="button"
              onClick={() => setExpanded(true)}
              title="Open wide code & prompt editor"
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#181D29] hover:bg-[#232A3B] border border-[#2A3244] text-[10px] text-slate-300 hover:text-white"
            >
              <Maximize2 className="w-3 h-3" /> Expand
            </button>
          )}
        </div>

        <p className="text-[11px] text-slate-400 leading-relaxed">
          Type your idea (Persian or English), copy the studio prompt below, paste it into{' '}
          <span className="text-slate-200 font-medium">ChatGPT, Claude, Gemini, or DeepSeek</span>,
          then paste the generated code in Step 2.
        </p>

        {/* Format Toggle */}
        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={() => setPromptMode('js')}
            className={`px-2 py-1.5 rounded text-[11px] font-medium border transition-colors ${
              promptMode === 'js'
                ? 'bg-[#FF2D2D] border-[#FF2D2D] text-white'
                : 'bg-[#141821] border-[#252B3B] text-slate-300 hover:text-white'
            }`}
          >
            JS Rule (Unlimited)
          </button>
          <button
            type="button"
            onClick={() => setPromptMode('json')}
            className={`px-2 py-1.5 rounded text-[11px] font-medium border transition-colors ${
              promptMode === 'json'
                ? 'bg-[#FF2D2D] border-[#FF2D2D] text-white'
                : 'bg-[#141821] border-[#252B3B] text-slate-300 hover:text-white'
            }`}
          >
            JSON Blueprint
          </button>
        </div>

        <div>
          <label className="block text-[11px] text-slate-400 mb-1">
            Your Simulation Idea (embedded in prompt)
          </label>
          <textarea
            aria-label="Your simulation idea"
            dir="auto"
            rows={3}
            value={ideaInput}
            onChange={(e) => setIdeaInput(e.target.value)}
            placeholder="Describe your simulation idea in Persian or English..."
            className="w-full rounded bg-[#0B0D11] border border-[#2A3040] px-2.5 py-2 text-xs text-slate-100 leading-relaxed focus:outline-none focus:border-[#FF2D2D]"
          />
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleCopyMasterPrompt}
            className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded bg-[#1A2130] hover:bg-[#232C40] border border-[#323D54] text-xs font-semibold text-white transition-colors"
          >
            {copiedPrompt ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-400" />
                Prompt Copied!
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5 text-[#FF2D2D]" />
                Copy AI Prompt + Spec
              </>
            )}
          </button>
          <button
            type="button"
            onClick={() => setShowPromptPreview((v) => !v)}
            className="px-2.5 py-2 rounded bg-[#141821] hover:bg-[#1D2330] border border-[#252B3B] text-[11px] text-slate-300"
          >
            {showPromptPreview ? 'Hide' : 'Preview'}
          </button>
        </div>

        {(showPromptPreview || isModal) && (
          <div className="flex-1 flex flex-col min-h-[140px]">
            <span className="text-[10px] font-mono text-slate-500 mb-1">
              Ready-to-paste Master Prompt ({masterPrompt.length.toLocaleString()} chars)
            </span>
            <textarea
              readOnly
              aria-label="Generated master AI prompt"
              value={masterPrompt}
              rows={isModal ? 12 : 6}
              className="w-full flex-1 rounded bg-[#080A0E] border border-[#202534] p-2 text-[10px] font-mono text-slate-300 leading-relaxed resize-none"
            />
          </div>
        )}
      </section>

      {/* STEP 2 & 3: Paste AI Code + Templates + Run on Stage */}
      <section
        className={
          isModal
            ? 'col-span-7 flex flex-col gap-3 min-h-0'
            : 'space-y-2.5 pt-4 border-t border-[#1E2330]'
        }
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <span className="w-4 h-4 rounded bg-[#FF2D2D] text-white text-[10px] font-bold flex items-center justify-center">
              2
            </span>
            <h3 className="text-xs font-semibold text-white">Paste AI Code / JSON Blueprint</h3>
          </div>
          {detectedKind && (
            <span className="px-1.5 py-0.5 rounded bg-[#161B26] border border-[#283145] text-[10px] font-mono text-sky-300 uppercase">
              {detectedKind === 'js' ? 'JS Rule' : 'JSON'}
            </span>
          )}
        </div>

        {/* Ready-to-Run Worked Templates */}
        <div className="space-y-1">
          <span className="block text-[10px] text-slate-400">
            Instant Examples (1-click load into editor):
          </span>
          <div className="grid grid-cols-1 gap-1">
            {CODE_TEMPLATES.map((tpl) => (
              <button
                key={tpl.id}
                type="button"
                onClick={() => {
                  setCodeText(tpl.code);
                  setStatusMessage(null);
                }}
                className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded bg-[#0D1016] hover:bg-[#171C28] border border-[#222838] text-left transition-colors"
              >
                <div className="min-w-0">
                  <div className="text-[11px] font-medium text-slate-100 truncate flex items-center gap-1.5">
                    <Sparkles className="w-3 h-3 text-[#FF2D2D] shrink-0" />
                    {tpl.name}
                  </div>
                  <div className="text-[10px] text-slate-400 truncate">{tpl.description}</div>
                </div>
                <span className="px-1.5 py-0.5 rounded bg-[#1A202D] text-[9px] font-mono text-slate-300 shrink-0">
                  {tpl.badge}
                </span>
              </button>
            ))}
          </div>
        </div>

        {/* Code Editor */}
        <div className={isModal ? 'flex-1 flex flex-col min-h-0' : ''}>
          <textarea
            aria-label="Simulation code or JSON blueprint editor"
            spellCheck={false}
            value={codeText}
            onChange={(e) => {
              setCodeText(e.target.value);
              if (statusMessage) setStatusMessage(null);
            }}
            rows={isModal ? 18 : 11}
            placeholder="Paste the ```js ... ``` or ```json ... ``` response from ChatGPT, Claude, Gemini, etc. Markdown fences are stripped automatically!"
            className={`w-full rounded bg-[#080A0E] border border-[#2A3040] p-2.5 text-[11px] font-mono text-emerald-200 leading-relaxed focus:outline-none focus:border-[#FF2D2D] ${
              isModal ? 'flex-1 resize-none' : 'resize-y'
            }`}
          />
        </div>

        {/* Validation / Runtime Error Banner + 1-Click Fix Prompt */}
        {activeError && (
          <div className="rounded bg-red-950/50 border border-red-700/60 p-2.5 space-y-2">
            <div className="flex items-start gap-2 text-[11px] text-red-200">
              <AlertTriangle className="w-3.5 h-3.5 text-red-400 shrink-0 mt-0.5" />
              <span className="break-words">{activeError}</span>
            </div>
            <button
              type="button"
              onClick={() => {
                void copyToClipboard(buildErrorFixPrompt(codeText, activeError), () => {
                  setCopiedFix(true);
                  setTimeout(() => setCopiedFix(false), 2000);
                });
              }}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-red-900/60 hover:bg-red-800/70 border border-red-600/50 text-[11px] font-medium text-white"
            >
              {copiedFix ? (
                <>
                  <Check className="w-3 h-3 text-emerald-300" />
                  Fix Prompt Copied — Paste back to your AI
                </>
              ) : (
                <>
                  <Wrench className="w-3 h-3" />
                  Copy Error Fix Prompt for AI
                </>
              )}
            </button>
          </div>
        )}

        {statusMessage?.kind === 'ok' && !runtimeError && (
          <div className="rounded bg-emerald-950/40 border border-emerald-700/50 px-2.5 py-1.5 text-[11px] text-emerald-200 flex items-center gap-1.5">
            <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            <span>{statusMessage.text}</span>
          </div>
        )}

        {/* STEP 3: Load & Run / Save */}
        <div className="flex items-center gap-2 pt-1">
          <button
            type="button"
            onClick={() => handleLoadAndRun(true)}
            className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded bg-[#FF2D2D] hover:bg-[#E02424] text-xs font-semibold text-white transition-colors"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            Load & Run on Stage
          </button>
          <button
            type="button"
            onClick={() => handleLoadAndRun(false)}
            className="px-2.5 py-2 rounded bg-[#181D29] hover:bg-[#232A3B] border border-[#2A3244] text-xs font-medium text-slate-200"
          >
            Load
          </button>
          <button
            type="button"
            onClick={handleSavePreset}
            title="Save to User Presets"
            className="inline-flex items-center gap-1 px-2.5 py-2 rounded bg-[#181D29] hover:bg-[#232A3B] border border-[#2A3244] text-xs font-medium text-slate-200"
          >
            {savedToast ? (
              <Check className="w-3.5 h-3.5 text-emerald-400" />
            ) : (
              <BookmarkPlus className="w-3.5 h-3.5" />
            )}
            Save
          </button>
        </div>
      </section>
    </div>
  );

  return (
    <>
      {renderCoreContent(false)}

      {/* Expanded Fullscreen Code & AI Prompt Studio Modal */}
      {expanded && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Expanded AI Code Studio"
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-6"
        >
          <div className="w-full max-w-6xl h-[86vh] bg-[#11141B] border border-[#262C3C] rounded-xl shadow-2xl flex flex-col overflow-hidden">
            <div className="px-5 py-3 border-b border-[#222734] bg-[#0D1016] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Code2 className="w-4 h-4 text-[#FF2D2D]" />
                <h2 className="text-sm font-semibold text-white">
                  AI Code & Blueprint Studio — Bring Your Own Free LLM
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setExpanded(false)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-[#181D29] hover:bg-[#242B3D] border border-[#2B3446] text-xs text-slate-200"
              >
                <Minimize2 className="w-3.5 h-3.5" /> Close Editor
              </button>
            </div>
            <div className="flex-1 p-5 min-h-0 overflow-hidden">{renderCoreContent(true)}</div>
          </div>
        </div>
      )}
    </>
  );
};
