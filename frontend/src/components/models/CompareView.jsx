import { useRef, useState } from 'react';
import { Columns2, Loader2, Play, Square } from 'lucide-react';
import { useDevice } from '../../hooks/useDevice.js';
import { useModels } from '../../hooks/useModels.js';
import { createEngine } from '../../services/engineFactory.js';
import { runModelBenchmark } from '../../services/modelManagerService.js';

export default function CompareView() {
  const { device, activeEngineType } = useDevice();
  const { models } = useModels();

  const installedChatModels = models.filter(
    (m) => m.installed && m.category === 'chat' && m.engine !== 'external',
  );

  const isLowMemory = device?.tier === 'low';
  const [modelA, setModelA] = useState(installedChatModels[0]?.id || '');
  const [modelB, setModelB] = useState(installedChatModels[1]?.id || installedChatModels[0]?.id || '');
  const [prompt, setPrompt] = useState('Compare SQLite and IndexedDB in 3 short sentences.');
  const [sequentialOnly, setSequentialOnly] = useState(true);
  const [running, setRunning] = useState(false);
  const [resultA, setResultA] = useState(null);
  const [resultB, setResultB] = useState(null);
  const [error, setError] = useState(null);
  const abortRef = useRef(null);

  const effA = installedChatModels.some((m) => m.id === modelA)
    ? modelA
    : installedChatModels[0]?.id || '';
  const effB = installedChatModels.some((m) => m.id === modelB)
    ? modelB
    : installedChatModels[1]?.id || effA;

  const runSide = async (modelId, setResult, signal) => {
    setResult({ modelId, loading: true, output: '', metrics: null, error: null });
    const tempEngine = createEngine(activeEngineType);
    try {
      const res = await runModelBenchmark(tempEngine, modelId, prompt.trim(), {
        maxTokens: 160,
        signal,
        onChunk: (_c, full) => {
          setResult({ modelId, loading: true, output: full, metrics: null, error: null });
        },
      });
      setResult({ modelId, loading: false, output: res.output, metrics: res, error: null });
    } catch (err) {
      if (err.name === 'AbortError') {
        setResult((prev) => (prev ? { ...prev, loading: false } : null));
        return;
      }
      setResult({
        modelId,
        loading: false,
        output: '',
        metrics: null,
        error: err.message || 'Generation failed.',
      });
    } finally {
      await tempEngine.unload().catch(() => undefined);
    }
  };

  const handleCompare = async () => {
    if (!effA || !effB || !prompt.trim() || running) return;
    if (activeEngineType === 'lan') {
      setError('LAN host mode is not enabled yet.');
      return;
    }

    setError(null);
    setRunning(true);
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const runSeq = isLowMemory || sequentialOnly || activeEngineType === 'webllm';
      if (runSeq) {
        await runSide(effA, setResultA, controller.signal);
        if (!controller.signal.aborted) {
          await runSide(effB, setResultB, controller.signal);
        }
      } else {
        await Promise.all([
          runSide(effA, setResultA, controller.signal),
          runSide(effB, setResultB, controller.signal),
        ]);
      }
    } finally {
      abortRef.current = null;
      setRunning(false);
    }
  };

  const handleStop = () => {
    abortRef.current?.abort();
  };

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-white/8 bg-slate-950/55 p-5 backdrop-blur-xl">
        <div className="mb-4 flex items-center gap-3">
          <div className="grid size-10 place-items-center rounded-xl bg-violet-500/10 text-violet-400">
            <Columns2 size={20} />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-white">Side-by-side comparison</h2>
            <p className="text-xs text-slate-400">
              {isLowMemory || activeEngineType === 'webllm'
                ? 'Runs sequentially to protect memory on this device/engine.'
                : 'Send the same prompt to two installed models and compare speed metrics.'}
            </p>
          </div>
        </div>

        <div className="mb-3 grid gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="cmp-a" className="mb-1 block text-xs text-slate-400">
              Model A
            </label>
            <select
              id="cmp-a"
              value={effA}
              onChange={(e) => setModelA(e.target.value)}
              disabled={running || !installedChatModels.length}
              className="w-full rounded-xl border border-white/10 bg-slate-900 px-3 py-2 text-sm text-white outline-none focus:border-blue-400"
            >
              {installedChatModels.length === 0 ? (
                <option value="">No installed models</option>
              ) : (
                installedChatModels.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))
              )}
            </select>
          </div>
          <div>
            <label htmlFor="cmp-b" className="mb-1 block text-xs text-slate-400">
              Model B
            </label>
            <select
              id="cmp-b"
              value={effB}
              onChange={(e) => setModelB(e.target.value)}
              disabled={running || !installedChatModels.length}
              className="w-full rounded-xl border border-white/10 bg-slate-900 px-3 py-2 text-sm text-white outline-none focus:border-blue-400"
            >
              {installedChatModels.length === 0 ? (
                <option value="">No installed models</option>
              ) : (
                installedChatModels.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))
              )}
            </select>
          </div>
        </div>

        <textarea
          rows={2}
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          disabled={running}
          className="mb-3 w-full rounded-xl border border-white/10 bg-slate-900 px-3 py-2 text-sm text-white outline-none focus:border-blue-400"
        />

        <div className="flex flex-wrap items-center justify-between gap-3">
          <label className="flex items-center gap-2 text-xs text-slate-400">
            <input
              type="checkbox"
              checked={isLowMemory || activeEngineType === 'webllm' ? true : sequentialOnly}
              disabled={isLowMemory || activeEngineType === 'webllm' || running}
              onChange={(e) => setSequentialOnly(e.target.checked)}
              className="rounded border-white/20 bg-slate-900"
            />
            Run sequentially (recommended for lower memory use)
          </label>

          {running ? (
            <button
              type="button"
              onClick={handleStop}
              className="inline-flex items-center gap-2 rounded-xl border border-rose-400/25 bg-rose-500/15 px-4 py-2 text-xs font-medium text-rose-200 hover:bg-rose-500/25"
            >
              <Square size={13} />
              Stop
            </button>
          ) : (
            <button
              type="button"
              onClick={handleCompare}
              disabled={!effA || !effB || !prompt.trim()}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 px-4 py-2 text-xs font-medium text-white hover:from-blue-500 hover:to-violet-500 disabled:opacity-45"
            >
              <Play size={13} />
              Compare Models
            </button>
          )}
        </div>

        {error ? (
          <p className="mt-3 rounded-xl border border-rose-400/20 bg-rose-500/10 p-3 text-xs text-rose-200">
            {error}
          </p>
        ) : null}
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {[
          { label: 'Model A', res: resultA },
          { label: 'Model B', res: resultB },
        ].map(({ label, res }) => (
          <div
            key={label}
            className="min-h-[180px] rounded-2xl border border-white/8 bg-slate-950/55 p-4 backdrop-blur-xl"
          >
            <div className="mb-2 flex items-center justify-between gap-2 border-b border-white/8 pb-2">
              <span className="text-xs font-semibold text-white">
                {res?.modelId || label}
              </span>
              {res?.loading ? (
                <Loader2 size={14} className="animate-spin text-blue-400" />
              ) : res?.metrics ? (
                <span className="text-[11px] font-medium text-emerald-300">
                  {res.metrics.tokensPerSecond} tok/s · TTFT {res.metrics.ttftMs ?? '—'} ms
                </span>
              ) : null}
            </div>
            {res?.error ? (
              <p className="text-xs text-rose-300">{res.error}</p>
            ) : res?.output ? (
              <p className="whitespace-pre-wrap text-xs leading-relaxed text-slate-200">{res.output}</p>
            ) : (
              <p className="text-xs text-slate-500">Output will appear here after running comparison.</p>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
