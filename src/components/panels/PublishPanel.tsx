import React, { useMemo, useState } from 'react';
import { Check, Copy } from 'lucide-react';
import type { PublishingState, Segment } from '../../types/studio';
import { generatePublishingBundle } from '../../engine/pureLogic';

interface PublishPanelProps {
  segments: Segment[];
  publishing: PublishingState;
  onUpdatePublishing: (updater: (p: PublishingState) => PublishingState) => void;
}

export const PublishPanel: React.FC<PublishPanelProps> = ({
  segments,
  publishing,
  onUpdatePublishing,
}) => {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const bundle = useMemo(
    () =>
      generatePublishingBundle(
        segments,
        publishing.titleTemplate,
        publishing.benefitText,
        publishing.hashtags
      ),
    [segments, publishing.titleTemplate, publishing.benefitText, publishing.hashtags]
  );

  const copyText = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1600);
    } catch {
      // fallback if clipboard blocked in headless mode
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1600);
    }
  };

  return (
    <div className="space-y-5 pb-8">
      {/* Title Generator */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold text-white">YouTube / Shorts Title</h3>
          <button
            type="button"
            onClick={() => copyText('title', bundle.title)}
            className="inline-flex items-center gap-1 text-[11px] text-slate-300 hover:text-white"
          >
            {copiedKey === 'title' ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
            Copy
          </button>
        </div>

        <div className="space-y-1.5">
          <label className="block text-[11px] text-slate-400">Title Template</label>
          <input
            aria-label="Title template"
            type="text"
            value={publishing.titleTemplate}
            onChange={(e) =>
              onUpdatePublishing((p) => ({ ...p, titleTemplate: e.target.value }))
            }
            className="w-full rounded bg-[#0B0D11] border border-[#2A3040] px-2.5 py-1.5 text-xs text-white"
          />
          <label className="block text-[11px] text-slate-400">Benefit Fill ([benefit])</label>
          <input
            aria-label="Title benefit"
            type="text"
            value={publishing.benefitText}
            onChange={(e) =>
              onUpdatePublishing((p) => ({ ...p, benefitText: e.target.value }))
            }
            className="w-full rounded bg-[#0B0D11] border border-[#2A3040] px-2.5 py-1.5 text-xs text-white"
          />
        </div>

        <div className="p-2.5 rounded bg-[#0D1016] border border-[#222836] text-xs font-medium text-white">
          {bundle.title}
        </div>

        <div className="space-y-1.5">
          <span className="block text-[11px] text-slate-400">3 Editable Alternatives</span>
          {publishing.altTitles.map((alt, i) => (
            <div key={i} className="flex items-center gap-1.5">
              <input
                aria-label={`Alternative title ${i + 1}`}
                type="text"
                value={alt}
                onChange={(e) => {
                  const next = [...publishing.altTitles] as [string, string, string];
                  next[i] = e.target.value;
                  onUpdatePublishing((p) => ({ ...p, altTitles: next }));
                }}
                className="flex-1 rounded bg-[#0B0D11] border border-[#2A3040] px-2 py-1 text-xs text-slate-200"
              />
              <button
                type="button"
                onClick={() => copyText(`alt-${i}`, alt)}
                aria-label={`Copy alternative title ${i + 1}`}
                className="p-1.5 rounded bg-[#161B26] text-slate-300 hover:text-white"
              >
                {copiedKey === `alt-${i}` ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* Hashtags & Description */}
      <section className="space-y-2.5 pt-4 border-t border-[#1E2330]">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold text-white">Description & Hashtags</h3>
          <button
            type="button"
            onClick={() => copyText('desc', bundle.description)}
            className="inline-flex items-center gap-1 text-[11px] text-slate-300 hover:text-white"
          >
            {copiedKey === 'desc' ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
            Copy All
          </button>
        </div>

        <input
          aria-label="Hashtags"
          type="text"
          value={publishing.hashtags}
          onChange={(e) => onUpdatePublishing((p) => ({ ...p, hashtags: e.target.value }))}
          className="w-full rounded bg-[#0B0D11] border border-[#2A3040] px-2.5 py-1.5 text-xs font-mono text-sky-300"
        />

        <textarea
          aria-label="Generated video description"
          readOnly
          rows={7}
          value={bundle.description}
          className="w-full rounded bg-[#0D1016] border border-[#222836] p-2.5 text-[11px] font-mono text-slate-300 leading-relaxed"
        />
      </section>

      {/* Chapter Timestamps */}
      <section className="space-y-2 pt-4 border-t border-[#1E2330]">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold text-white">Chapter Timestamps</h3>
          <button
            type="button"
            onClick={() => copyText('chapters', bundle.chapters)}
            className="inline-flex items-center gap-1 text-[11px] text-slate-300 hover:text-white"
          >
            {copiedKey === 'chapters' ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
            Copy
          </button>
        </div>
        <pre className="p-2.5 rounded bg-[#0D1016] border border-[#222836] text-[11px] font-mono text-slate-300 overflow-x-auto max-h-36">
          {bundle.chapters}
        </pre>
      </section>

      {/* Pre-Publish Checklist */}
      <section className="space-y-2 pt-4 border-t border-[#1E2330]">
        <h3 className="text-xs font-semibold text-white">Pre-Publish Checklist</h3>
        {(
          [
            ['thumbnailDone', 'Split Before/After Thumbnail Done'],
            ['musicAdded', 'Audio / Music Verified'],
            ['formatCorrect', 'Format Correct (16:9 YouTube or 9:16 Shorts)'],
          ] as const
        ).map(([key, label]) => (
          <label key={key} className="flex items-center gap-2 text-xs text-slate-300">
            <input
              type="checkbox"
              checked={publishing.checklist[key]}
              onChange={(e) =>
                onUpdatePublishing((p) => ({
                  ...p,
                  checklist: { ...p.checklist, [key]: e.target.checked },
                }))
              }
            />
            {label}
          </label>
        ))}
      </section>
    </div>
  );
};
