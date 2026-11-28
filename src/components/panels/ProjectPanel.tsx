import React, { useState } from 'react';
import { BookmarkPlus, Download, FilePlus2, Upload } from 'lucide-react';

interface ProjectPanelProps {
  projectName: string;
  autosaveStatus: string;
  storageError: string | null;
  onRenameProject: (name: string) => void;
  onSaveProjectJson: () => void;
  onLoadProjectJson: (jsonText: string) => string | null;
  onSaveCurrentAsPreset: (presetName: string) => void;
  onNewProject: () => void;
}

export const ProjectPanel: React.FC<ProjectPanelProps> = ({
  projectName,
  autosaveStatus,
  storageError,
  onRenameProject,
  onSaveProjectJson,
  onLoadProjectJson,
  onSaveCurrentAsPreset,
  onNewProject,
}) => {
  const [presetName, setPresetName] = useState('');
  const [importError, setImportError] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  return (
    <div className="space-y-6 pb-8">
      <section className="space-y-2.5">
        <h3 className="text-xs font-semibold text-white">Project Settings</h3>
        <div>
          <label className="block text-[11px] text-slate-400 mb-1">Project Name</label>
          <input
            aria-label="Project name"
            type="text"
            value={projectName}
            onChange={(e) => onRenameProject(e.target.value)}
            className="w-full rounded bg-[#0B0D11] border border-[#2A3040] px-2.5 py-1.5 text-xs text-white"
          />
        </div>
        <p className="text-[11px] font-mono text-slate-400">{autosaveStatus}</p>
        {storageError && (
          <p className="text-xs text-red-300 bg-red-500/15 border border-red-500/40 rounded p-2">
            {storageError}
          </p>
        )}
      </section>

      <section className="space-y-2.5 pt-4 border-t border-[#1E2330]">
        <h3 className="text-xs font-semibold text-white">Export / Import Studio State (JSON)</h3>
        <button
          type="button"
          onClick={onSaveProjectJson}
          className="w-full py-2 rounded-md bg-[#FF2D2D] hover:bg-[#E02424] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5"
        >
          <Download className="w-3.5 h-3.5" />
          Save Project (.json)
        </button>

        <label className="w-full py-2 rounded-md bg-[#161B26] hover:bg-[#202736] border border-[#283042] text-xs font-medium text-slate-100 inline-flex items-center justify-center gap-1.5 cursor-pointer">
          <Upload className="w-3.5 h-3.5" />
          Load Project (.json)
          <input
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={async (e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              const text = await file.text();
              const err = onLoadProjectJson(text);
              setImportError(err);
              e.target.value = '';
            }}
          />
        </label>

        {importError && (
          <p className="text-xs text-red-300 bg-red-500/15 border border-red-500/40 rounded p-2">
            {importError}
          </p>
        )}
      </section>

      {/* Save User Preset */}
      <section className="space-y-2.5 pt-4 border-t border-[#1E2330]">
        <h3 className="text-xs font-semibold text-white">Save Active Segment as User Preset</h3>
        <div className="flex items-center gap-1.5">
          <input
            aria-label="User preset name"
            type="text"
            placeholder="My custom preset name..."
            value={presetName}
            onChange={(e) => setPresetName(e.target.value)}
            className="flex-1 rounded bg-[#0B0D11] border border-[#2A3040] px-2 py-1.5 text-xs text-white"
          />
          <button
            type="button"
            onClick={() => {
              if (!presetName.trim()) return;
              onSaveCurrentAsPreset(presetName.trim());
              setPresetName('');
            }}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded bg-[#181D29] hover:bg-[#232A3C] border border-[#2B3448] text-xs font-medium text-white"
          >
            <BookmarkPlus className="w-3.5 h-3.5" />
            Save
          </button>
        </div>
      </section>

      {/* New Project with Inline Confirmation (no window.alert/confirm) */}
      <section className="space-y-2.5 pt-4 border-t border-[#1E2330]">
        <h3 className="text-xs font-semibold text-white">Reset Studio</h3>
        {confirmReset ? (
          <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/40 space-y-2">
            <p className="text-xs text-red-200">
              Reset the entire studio back to the default Original 15 project? Unsaved JSON changes will be cleared.
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  onNewProject();
                  setConfirmReset(false);
                }}
                className="flex-1 py-1.5 rounded bg-red-600 hover:bg-red-500 text-white text-xs font-semibold"
              >
                Confirm New Project
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="flex-1 py-1.5 rounded bg-[#1A202D] text-slate-200 text-xs"
              >
                Cancel
              </button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setConfirmReset(true)}
            className="w-full py-2 rounded-md bg-[#161B26] hover:bg-[#202736] border border-[#283042] text-xs font-medium text-slate-200 inline-flex items-center justify-center gap-1.5"
          >
            <FilePlus2 className="w-3.5 h-3.5" />
            New Project
          </button>
        )}
      </section>
    </div>
  );
};
