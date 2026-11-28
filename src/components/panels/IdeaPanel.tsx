import React, { useState } from 'react';
import { Clipboard, Play, Sparkles } from 'lucide-react';
import type { Segment } from '../../types/studio';

interface IdeaPanelProps {
  activeSegment: Segment;
  onApplySegment: (jsonText: string) => string | null;
}

export const IdeaPanel: React.FC<IdeaPanelProps> = ({ activeSegment, onApplySegment }) => {
  const [idea, setIdea] = useState('');
  const [resultJson, setResultJson] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [copyStatus, setCopyStatus] = useState('');

  const prompt = idea.trim()
    ? `You are a simulation designer for Sim Studio. Turn the idea below into one playable segment using the supplied Segment JSON as the template.\n\nRequirements:\n- Return exactly one complete Segment JSON object, with no Markdown fences or commentary.\n- Keep the Segment structure and use only features represented by the template: scene objects/props, physics settings, visual rules, counters, and end conditions.\n- Prefer ruleMode "builder" and ruleBlocks for behaviors. Do not output JavaScript, HTML, external URLs, API keys, or executable code.\n- Keep the simulation performant: respect physics.objectCap, ensure objects fit inside the arena, and include a sensible end condition.\n- Make the name, ruleText, counter label, scene, and rules match the idea.\n\nIDEA:\n${idea.trim()}\n\nBASELINE SEGMENT JSON:\n${JSON.stringify(activeSegment, null, 2)}`
    : '';

  const handleCopyPrompt = async () => {
    if (!prompt) return;
    try {
      await navigator.clipboard.writeText(prompt);
      setCopyStatus('Prompt copied. Paste it into the AI model you choose.');
      setError(null);
    } catch {
      setCopyStatus('');
      setError('Clipboard access failed. Select and copy the prompt manually.');
    }
  };

  const handleApply = () => {
    const importError = onApplySegment(resultJson);
    setError(importError);
    if (!importError) {
      setCopyStatus('Segment applied. Press Play to preview it.');
    }
  };

  return (
    <div className="space-y-5 pb-8">
      <header className="space-y-1">
        <h2 className="flex items-center gap-2 text-sm font-semibold text-white">
          <Sparkles className="h-4 w-4 text-[#FF6666]" />
          Build from an idea
        </h2>
        <p className="text-[11px] leading-relaxed text-slate-400">
          No API or subscription is needed here. Copy a prompt to any AI model, then bring its
          Segment JSON back into this studio.
        </p>
      </header>

      <section className="space-y-2">
        <label htmlFor="idea-description" className="block text-xs font-medium text-slate-200">
          1. Describe your simulation
        </label>
        <textarea
          id="idea-description"
          value={idea}
          onChange={(event) => setIdea(event.target.value)}
          placeholder="Example: A large ball bounces inside a circular arena. A raised spike at the bottom splits it into two smaller balls on every hit."
          rows={5}
          className="w-full resize-y rounded-md border border-[#2A3040] bg-[#0B0D11] px-2.5 py-2 text-xs leading-relaxed text-white placeholder:text-slate-600"
        />
      </section>

      <section className="space-y-2">
        <p className="text-xs font-medium text-slate-200">2. Give the model this prompt</p>
        <p className="text-[11px] text-slate-500">
          The prompt includes the current segment as a template. Choose a model yourself; this app
          does not send your idea anywhere.
        </p>
        <button
          type="button"
          onClick={handleCopyPrompt}
          disabled={!prompt}
          className="inline-flex w-full items-center justify-center gap-1.5 rounded-md bg-[#202736] px-3 py-2 text-xs font-medium text-white hover:bg-[#2A3447] disabled:cursor-not-allowed disabled:opacity-40"
        >
          <Clipboard className="h-3.5 w-3.5" />
          Copy AI prompt
        </button>
      </section>

      <section className="space-y-2">
        <label htmlFor="generated-segment" className="block text-xs font-medium text-slate-200">
          3. Paste the model&apos;s complete Segment JSON
        </label>
        <textarea
          id="generated-segment"
          value={resultJson}
          onChange={(event) => setResultJson(event.target.value)}
          placeholder='Paste the Segment JSON object here (not JavaScript or a code block)...'
          rows={9}
          spellCheck={false}
          className="w-full resize-y rounded-md border border-[#2A3040] bg-[#0B0D11] px-2.5 py-2 font-mono text-[10px] leading-relaxed text-slate-200 placeholder:text-slate-600"
        />
        <button
          type="button"
          onClick={handleApply}
          disabled={!resultJson.trim()}
          className="inline-flex w-full items-center justify-center gap-1.5 rounded-md bg-[#FF2D2D] px-3 py-2 text-xs font-semibold text-white hover:bg-[#E02424] disabled:cursor-not-allowed disabled:opacity-40"
        >
          <Play className="h-3.5 w-3.5" />
          Apply segment
        </button>
      </section>

      {copyStatus && <p className="text-[11px] text-emerald-300">{copyStatus}</p>}
      {error && (
        <p role="alert" className="rounded border border-red-500/40 bg-red-500/15 p-2 text-xs text-red-200">
          {error}
        </p>
      )}
    </div>
  );
};
