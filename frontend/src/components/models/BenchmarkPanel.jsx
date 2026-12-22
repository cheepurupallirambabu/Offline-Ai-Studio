import { useRef, useState } from 'react';
import { Gauge, Loader2, Play, Square, Trash2 } from 'lucide-react';
import { useDevice } from '../../hooks/useDevice.js';
import { useModels } from '../../hooks/useModels.js';
import { runModelBenchmark } from '../../services/modelManagerService.js';

const DEFAULT_PROMPT =
  'Explain what offline local AI inference means in three concise bullet points.';

export default function BenchmarkPanel() {
  const { engine } = useDevice();
  const { models, activeModelId, benchmarks, addBenchmark, resetBenchmarks } = useModels();

  const installedChatModels = models.filter(
    (m) => m.installed && m.category === 'chat' && m.engine !== 'external',
  );

  const [selectedId, setSelectedId] = useState(activeModelId || installedChatModels[0]?.id || '');
  const [prompt, setPrompt] = useState(DEFAULT_PROMPT);
  const [running, setRunning] = useState(false);
  const [streamPreview, setStreamPreview] = useState('');
  const [error, setError] = useState(null);
  const abortRef = useRef(null);

  const effectiveId =
    installedChatModels.some((m) => m.id === selectedId)
      ? selectedId
      : activeModelId || installedChatModels[0]?.id || '';

  const handleRun = async () => {
    if (!engine || !effectiveId || running) return;
    setError(null);
    setStreamPreview('');
    setRunning(true);
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const result = await runModelBenchmark(engine, effectiveId, prompt.trim() || DEFAULT_PROMPT, {
        maxTokens: 160,
        signal: controller.signal,
        onChunk: (_chunk, full) => setStreamPreview(full),
      });
      if (!controller.signal.aborted) {
        addBenchmark(result);
      }
    } catch (err) {
      if (err.name !== 'AbortError') {
        setError(err.message || 'Benchmark failed.');
      }
    } finally {
      abortRef.current = null;
      setRunning(false);
    }
  };

  const handleStop = () => {
    abortRef.current?.abort();
    engine?.abort?.();
  };

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-white/8 bg-slate-950/55 p-5 backdrop-blur-xl">
        <div className="mb-4 flex items-center gap-3">
          <div className="grid size-10 place-items-center rounded-xl bg-blue-500/10 text-blue-400">
            <Gauge size={20} />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-white">Live model benchmark</h2>
            <p className="text-xs text-slate-400">
              Measures real load time, time-to-first-token (TTFT), approx tokens/second, and JS heap memory.
            </p>
          </div>
        </div>

        <div className="grid gap-3 md:grid-cols-[1fr_auto]">
          <div className="space-y-3">
            <div>
              <label htmlFor="bench-model" className="mb-1 block text-xs text-slate-400">
                Installed chat model
              </label>
              <select
                id="bench-model"
                value={effectiveId}
                onChange={(e) => setSelectedId(e.target.value)}
                disabled={running || !installedChatModels.length}
                className="w-full rounded-xl border border-white/10 bg-slate-900 px-3 py-2.5 text-sm text-white outline-none focus:border-blue-400"
              >
                {installedChatModels.length === 0 ? (
                  <option value="">No installed chat models</option>
                ) : (
                  installedChatModels.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name} ({m.id})
                    </option>
                  ))
                )}
              </select>
            </div>
            <div>
              <label htmlFor="bench-prompt" className="mb-1 block text-xs text-slate-400">
                Benchmark prompt
              </label>
              <textarea
                id="bench-prompt"
                rows={2}
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                disabled={running}
                className="w-full rounded-xl border border-white/10 bg-slate-900 px-3 py-2 text-sm text-white outline-none focus:border-blue-400"
              />
            </div>
          </div>

          <div className="flex items-end">
            {running ? (
              <button
                type="button"
                onClick={handleStop}
                className="inline-flex items-center gap-2 rounded-xl border border-rose-400/25 bg-rose-500/15 px-5 py-2.5 text-sm font-medium text-rose-200 hover:bg-rose-500/25"
              >
                <Square size={14} />
                Stop
              </button>
            ) : (
              <button
                type="button"
                onClick={handleRun}
                disabled={!engine || !effectiveId}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 px-5 py-2.5 text-sm font-medium text-white hover:from-blue-500 hover:to-violet-500 disabled:opacity-45"
              >
                <Play size={14} />
                Run Benchmark
              </button>
            )}
          </div>
        </div>

        {error ? (
          <p className="mt-3 rounded-xl border border-rose-400/20 bg-rose-500/10 p-3 text-xs text-rose-200">
            {error}
          </p>
        ) : null}

        {running || streamPreview ? (
          <div className="mt-4 rounded-xl border border-white/8 bg-black/30 p-3">
            <div className="mb-1.5 flex items-center gap-2 text-[11px] text-slate-400">
              {running ? <Loader2 size={12} className="animate-spin text-blue-400" /> : null}
              <span>{running ? 'Streaming benchmark output…' : 'Last benchmark output'}</span>
            </div>
            <p className="whitespace-pre-wrap text-xs leading-relaxed text-slate-200">
              {streamPreview || 'Waiting for first token…'}
            </p>
          </div>
        ) : null}
      </div>

      <div className="rounded-2xl border border-white/8 bg-slate-950/55 p-5 backdrop-blur-xl">
        <div className="mb-3 flex items-center justify-between gap-3">
          <h3 className="text-sm font-semibold text-white">Stored benchmark history</h3>
          {benchmarks.length > 0 ? (
            <button
              type="button"
              onClick={resetBenchmarks}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.03] px-2.5 py-1 text-xs text-slate-400 hover:text-white"
            >
              <Trash2 size={12} />
              Clear
            </button>
          ) : null}
        </div>

        {benchmarks.length === 0 ? (
          <p className="text-xs text-slate-500">No benchmarks saved yet. Run one above to record metrics locally.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[600px] text-left text-xs">
              <thead>
                <tr className="border-b border-white/8 text-slate-500">
                  <th className="py-2 pr-3 font-medium">Model</th>
                  <th className="py-2 pr-3 font-medium">Engine</th>
                  <th className="py-2 pr-3 font-medium">Speed</th>
                  <th className="py-2 pr-3 font-medium">TTFT</th>
                  <th className="py-2 pr-3 font-medium">Load</th>
                  <th className="py-2 pr-3 font-medium">Memory</th>
                  <th className="py-2 font-medium">When</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5 text-slate-200">
                {benchmarks.map((b) => (
                  <tr key={b.id}>
                    <td className="py-2.5 pr-3 font-mono text-[11px]">{b.modelId}</td>
                    <td className="py-2.5 pr-3 uppercase text-slate-400">{b.engine}</td>
                    <td className="py-2.5 pr-3 font-semibold text-emerald-300">{b.tokensPerSecond} tok/s</td>
                    <td className="py-2.5 pr-3">{b.ttftMs !== null ? `${b.ttftMs} ms` : '—'}</td>
                    <td className="py-2.5 pr-3">{b.loadTimeMs} ms</td>
                    <td className="py-2.5 pr-3">{b.memoryMB !== null ? `${b.memoryMB} MB` : 'n/a'}</td>
                    <td className="py-2.5 text-slate-500">
                      {new Date(b.timestamp).toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
