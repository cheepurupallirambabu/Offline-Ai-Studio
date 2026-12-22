import { useState } from 'react';
import { Plus, SlidersHorizontal, Trash2, X } from 'lucide-react';
import { useChat } from '../../hooks/useChat.js';

export default function ModelControls({ open, onClose }) {
  const {
    params,
    limits,
    updateParams,
    thinkingEnabled,
    setThinkingEnabled,
    presets,
    applyPreset,
    savePreset,
    deletePreset,
  } = useChat();
  const [presetName, setPresetName] = useState('');

  if (!open) return null;

  const handleSave = (e) => {
    e.preventDefault();
    if (!presetName.trim()) return;
    savePreset(presetName);
    setPresetName('');
  };

  return (
    <div className="mb-3 rounded-2xl border border-white/10 bg-slate-950/90 p-4 shadow-xl backdrop-blur-xl">
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2 text-xs font-semibold text-white">
          <SlidersHorizontal size={14} className="text-blue-400" />
          Generation Controls
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close generation controls"
          className="rounded-lg p-1 text-slate-400 hover:bg-white/10 hover:text-white"
        >
          <X size={14} />
        </button>
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-1.5">
        {presets.map((preset) => (
          <div
            key={preset.id}
            className="inline-flex items-center overflow-hidden rounded-lg border border-white/10 bg-white/[0.04]"
          >
            <button
              type="button"
              onClick={() => applyPreset(preset)}
              className="px-2.5 py-1 text-[11px] text-slate-200 hover:bg-white/10"
            >
              {preset.name}
            </button>
            {!preset.builtIn ? (
              <button
                type="button"
                onClick={() => deletePreset(preset.id)}
                aria-label={`Delete preset ${preset.name}`}
                className="border-l border-white/10 px-1.5 py-1 text-slate-500 hover:bg-rose-500/20 hover:text-rose-300"
              >
                <Trash2 size={10} />
              </button>
            ) : null}
          </div>
        ))}
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <label className="text-xs text-slate-400">
          <div className="mb-1 flex justify-between">
            <span>Temperature</span>
            <span className="font-mono text-slate-200">{params.temperature}</span>
          </div>
          <input
            type="range"
            min="0"
            max="2"
            step="0.05"
            value={params.temperature}
            onChange={(e) => updateParams({ temperature: Number(e.target.value) })}
            className="w-full accent-blue-500"
          />
        </label>

        <label className="text-xs text-slate-400">
          <div className="mb-1 flex justify-between">
            <span>Top-P</span>
            <span className="font-mono text-slate-200">{params.topP}</span>
          </div>
          <input
            type="range"
            min="0.05"
            max="1"
            step="0.05"
            value={params.topP}
            onChange={(e) => updateParams({ topP: Number(e.target.value) })}
            className="w-full accent-violet-500"
          />
        </label>

        <label className="text-xs text-slate-400">
          <div className="mb-1 flex justify-between">
            <span>Max tokens</span>
            <span className="font-mono text-slate-200">{params.maxTokens}</span>
          </div>
          <input
            type="range"
            min="64"
            max={limits.maxOutputTokens}
            step="64"
            value={params.maxTokens}
            onChange={(e) => updateParams({ maxTokens: Number(e.target.value) })}
            className="w-full accent-blue-500"
          />
        </label>

        <label className="text-xs text-slate-400">
          <div className="mb-1 flex justify-between">
            <span>Context length</span>
            <span className="font-mono text-slate-200">{params.contextLength}</span>
          </div>
          <input
            type="range"
            min="512"
            max={limits.maxContextLength}
            step="512"
            value={params.contextLength}
            onChange={(e) => updateParams({ contextLength: Number(e.target.value) })}
            className="w-full accent-violet-500"
          />
        </label>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-white/8 pt-3">
        <div className="flex flex-wrap items-center gap-3">
          <label className="inline-flex cursor-pointer items-center gap-2 text-[11px] text-slate-300">
            <input
              type="checkbox"
              checked={thinkingEnabled}
              onChange={(e) => setThinkingEnabled(e.target.checked)}
              className="rounded border-white/20 bg-slate-900 accent-violet-500"
            />
            Thinking mode (Qwen3)
          </label>
          <span className="text-[11px] text-slate-500">{limits.note}</span>
        </div>
        <form onSubmit={handleSave} className="flex items-center gap-1.5">
          <input
            type="text"
            value={presetName}
            onChange={(e) => setPresetName(e.target.value)}
            placeholder="Save preset as…"
            className="w-36 rounded-lg border border-white/10 bg-slate-900 px-2.5 py-1 text-xs text-white outline-none focus:border-blue-400"
          />
          <button
            type="submit"
            disabled={!presetName.trim()}
            className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-2.5 py-1 text-xs text-white hover:bg-white/15 disabled:opacity-40"
          >
            <Plus size={12} /> Save
          </button>
        </form>
      </div>
    </div>
  );
}
