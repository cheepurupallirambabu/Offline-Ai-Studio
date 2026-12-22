import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Play,
  Plug,
  Plus,
  Square,
  Trash2,
  Workflow,
  Wrench,
} from 'lucide-react';
import { useDevice } from '../hooks/useDevice.js';
import { useModels } from '../hooks/useModels.js';
import {
  BUILT_IN_TOOLS,
  DEFAULT_WORKFLOWS,
  executeBuiltInTool,
  loadSavedWorkflows,
  saveCustomWorkflows,
} from '../services/toolService.js';
import { generateAndDownloadDocument } from '../services/documentService.js';

export default function WorkflowsPage() {
  const { device, engine } = useDevice();
  const { activeModelId, modelState } = useModels();
  const ready = Boolean(engine && activeModelId && modelState === 'ready');

  const [tab, setTab] = useState('tools'); // tools | workflows | plugins

  // Tools state
  const [selectedToolId, setSelectedToolId] = useState(BUILT_IN_TOOLS[0].id);
  const [argsJson, setArgsJson] = useState(JSON.stringify(BUILT_IN_TOOLS[0].defaultArgs, null, 2));
  const [toolOutput, setToolOutput] = useState(null);
  const [toolError, setToolError] = useState(null);
  const [confirmToolRun, setConfirmToolRun] = useState(null);

  // Workflows state
  const [customWorkflows, setCustomWorkflows] = useState(loadSavedWorkflows);
  const allWorkflows = [...DEFAULT_WORKFLOWS, ...customWorkflows];
  const [selectedWfId, setSelectedWfId] = useState(allWorkflows[0].id);
  const [wfInput, setWfInput] = useState('');
  const [wfLogs, setWfLogs] = useState([]);
  const [wfRunning, setWfRunning] = useState(false);
  const [newWfName, setNewWfName] = useState('');
  const [newWfPrompt, setNewWfPrompt] = useState('');
  const wfAbortRef = useRef(null);

  // Plugins state
  const [plugins, setPlugins] = useState([]);
  const [pluginError, setPluginError] = useState(null);

  useEffect(() => {
    let active = true;
    fetch('/api/plugins')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (active && data?.plugins) setPlugins(data.plugins);
      })
      .catch(() => {
        if (active) setPluginError('Backend plugin registry unavailable offline.');
      });
    return () => {
      active = false;
    };
  }, []);

  const selectedTool = BUILT_IN_TOOLS.find((t) => t.id === selectedToolId) || BUILT_IN_TOOLS[0];
  const selectedWf = allWorkflows.find((w) => w.id === selectedWfId) || allWorkflows[0];

  const runTool = async (confirmed = false) => {
    setToolError(null);
    let parsedArgs;
    try {
      parsedArgs = JSON.parse(argsJson || '{}');
    } catch {
      setToolError('Arguments must be valid JSON.');
      return;
    }

    if (selectedTool.requiresConfirmation && !confirmed) {
      setConfirmToolRun({ tool: selectedTool, args: parsedArgs });
      return;
    }

    try {
      const result = await executeBuiltInTool(selectedTool.id, parsedArgs, { confirmed });
      setToolOutput({ tool: selectedTool.id, args: parsedArgs, result });
    } catch (err) {
      setToolError(err.message || 'Tool execution failed.');
    }
  };

  const runWorkflow = async () => {
    if (!wfInput.trim() || wfRunning) return;
    if (!ready) {
      setWfLogs([{ step: 'Check', status: 'error', output: 'Load a chat model in Models first.' }]);
      return;
    }

    wfAbortRef.current?.abort();
    const controller = new AbortController();
    wfAbortRef.current = controller;

    setWfRunning(true);
    setWfLogs([]);
    let currentText = wfInput.trim();

    try {
      for (const step of selectedWf.steps) {
        if (controller.signal.aborted) break;
        if (step.type === 'export') {
          const exported = await generateAndDownloadDocument(
            { type: step.format || 'pdf', title: selectedWf.name, content: currentText },
            { preferBrowser: Boolean(device?.isMobile) },
          );
          setWfLogs((prev) => [
            ...prev,
            { step: step.label, status: 'ok', output: `Exported ${exported.filename} (${exported.engine}).` },
          ]);
          continue;
        }

        const prompt = step.prompt.replace('{{INPUT}}', currentText);
        let stepOut = '';
        for await (const chunk of engine.generateStream(prompt, {
          temperature: 0.3,
          maxTokens: 1200,
          think: false,
          signal: controller.signal,
        })) {
          if (controller.signal.aborted) break;
          stepOut += chunk;
        }
        currentText = stepOut;
        setWfLogs((prev) => [...prev, { step: step.label, status: 'ok', output: stepOut }]);
      }
    } catch (err) {
      if (err.name !== 'AbortError') {
        setWfLogs((prev) => [...prev, { step: 'Error', status: 'error', output: err.message }]);
      }
    } finally {
      wfAbortRef.current = null;
      setWfRunning(false);
    }
  };

  const handleSaveCustomWorkflow = (e) => {
    e.preventDefault();
    if (!newWfName.trim() || !newWfPrompt.trim()) return;
    const wf = {
      id: `wf-custom-${Date.now()}`,
      name: newWfName.trim(),
      steps: [
        { id: 'step-1', label: 'Custom AI Step', prompt: newWfPrompt.trim() },
        { id: 'step-2', label: 'Export Markdown PDF', type: 'export', format: 'pdf' },
      ],
      builtIn: false,
    };
    const next = [...customWorkflows, wf];
    setCustomWorkflows(next);
    saveCustomWorkflows(next);
    setSelectedWfId(wf.id);
    setNewWfName('');
    setNewWfPrompt('');
  };

  const togglePlugin = async (plugin) => {
    try {
      const res = await fetch(`/api/plugins/${encodeURIComponent(plugin.id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ enabled: !plugin.enabled }),
      });
      const updated = await res.json();
      if (!res.ok) throw new Error(updated.error || 'Toggle failed.');
      setPlugins((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
    } catch (err) {
      setPluginError(err.message);
    }
  };

  return (
    <div className="space-y-4">
      <section className="rounded-2xl border border-white/8 bg-slate-950/55 p-5 backdrop-blur-xl">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="grid size-11 place-items-center rounded-xl bg-gradient-to-br from-blue-500/20 to-violet-500/20 text-blue-300">
              <Workflow size={22} />
            </div>
            <div>
              <h1 className="text-lg font-semibold text-white">Agents, Workflows &amp; Plugins</h1>
              <p className="text-xs text-slate-400">
                Sandboxed local tools (no shell / no arbitrary code execution), chained workflows, and permissioned plugins.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {[
              { id: 'tools', label: 'Tools', icon: Wrench },
              { id: 'workflows', label: 'Workflows', icon: Workflow },
              { id: 'plugins', label: 'Plugins', icon: Plug },
            ].map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-medium ${
                  tab === id
                    ? 'border-blue-400/40 bg-blue-500/15 text-white'
                    : 'border-white/10 bg-white/[0.03] text-slate-400 hover:text-white'
                }`}
              >
                <Icon size={13} /> {label}
              </button>
            ))}
          </div>
        </div>
      </section>

      {tab === 'tools' ? (
        <section className="grid gap-4 lg:grid-cols-[260px_1fr]">
          <div className="space-y-1.5 rounded-2xl border border-white/8 bg-slate-950/55 p-4 backdrop-blur-xl">
            {BUILT_IN_TOOLS.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setSelectedToolId(t.id);
                  setArgsJson(JSON.stringify(t.defaultArgs, null, 2));
                  setToolOutput(null);
                  setToolError(null);
                }}
                className={`w-full rounded-xl border p-2.5 text-left transition ${
                  t.id === selectedToolId
                    ? 'border-blue-400/35 bg-blue-500/15 text-white'
                    : 'border-white/6 bg-white/[0.02] text-slate-300 hover:border-white/15'
                }`}
              >
                <p className="text-xs font-semibold">{t.name}</p>
                <p className="text-[10px] text-slate-400">{t.requiresConfirmation ? 'Needs confirmation' : 'Sandboxed'}</p>
              </button>
            ))}
          </div>

          <div className="space-y-3 rounded-2xl border border-white/8 bg-slate-950/55 p-5 backdrop-blur-xl">
            <div>
              <h2 className="text-sm font-semibold text-white">{selectedTool.name}</h2>
              <p className="text-xs text-slate-400">{selectedTool.description}</p>
            </div>

            <textarea
              rows={5}
              value={argsJson}
              onChange={(e) => setArgsJson(e.target.value)}
              className="w-full rounded-xl border border-white/10 bg-slate-900 p-3 font-mono text-xs text-white outline-none focus:border-blue-400"
              aria-label="Tool JSON arguments"
            />

            <button
              type="button"
              onClick={() => runTool(false)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 px-4 py-2 text-xs font-medium text-white"
            >
              <Play size={13} /> Run Tool
            </button>

            {toolError ? (
              <p className="rounded-xl border border-rose-400/20 bg-rose-500/10 p-3 text-xs text-rose-200">
                {toolError}
              </p>
            ) : null}

            {toolOutput ? (
              <div className="space-y-2 rounded-xl border border-emerald-400/20 bg-emerald-500/[0.05] p-3 text-xs">
                <p className="font-semibold text-emerald-300">Visible tool call result ({toolOutput.tool})</p>
                <pre className="overflow-x-auto font-mono text-[11px] text-slate-200">
                  {JSON.stringify(toolOutput.result, null, 2)}
                </pre>
              </div>
            ) : null}
          </div>
        </section>
      ) : tab === 'workflows' ? (
        <section className="space-y-4">
          <div className="grid gap-4 lg:grid-cols-[260px_1fr]">
            <aside className="space-y-2 rounded-2xl border border-white/8 bg-slate-950/55 p-4 backdrop-blur-xl">
              {allWorkflows.map((wf) => (
                <div
                  key={wf.id}
                  className={`rounded-xl border p-2.5 ${
                    wf.id === selectedWfId ? 'border-blue-400/35 bg-blue-500/15' : 'border-white/6 bg-white/[0.02]'
                  }`}
                >
                  <button type="button" onClick={() => setSelectedWfId(wf.id)} className="block w-full text-left">
                    <p className="text-xs font-semibold text-white">{wf.name}</p>
                    <p className="text-[10px] text-slate-400">{wf.steps.length} steps</p>
                  </button>
                  {!wf.builtIn ? (
                    <button
                      type="button"
                      onClick={() => {
                        const next = customWorkflows.filter((c) => c.id !== wf.id);
                        setCustomWorkflows(next);
                        saveCustomWorkflows(next);
                      }}
                      className="mt-1 inline-flex items-center gap-1 text-[10px] text-rose-300"
                    >
                      <Trash2 size={10} /> Delete
                    </button>
                  ) : null}
                </div>
              ))}

              <form onSubmit={handleSaveCustomWorkflow} className="space-y-2 border-t border-white/8 pt-3">
                <input
                  value={newWfName}
                  onChange={(e) => setNewWfName(e.target.value)}
                  placeholder="New template name…"
                  className="w-full rounded-lg border border-white/10 bg-slate-900 px-2.5 py-1.5 text-xs text-white"
                />
                <textarea
                  rows={2}
                  value={newWfPrompt}
                  onChange={(e) => setNewWfPrompt(e.target.value)}
                  placeholder="Step prompt using {{INPUT}}"
                  className="w-full rounded-lg border border-white/10 bg-slate-900 px-2.5 py-1.5 text-xs text-white"
                />
                <button
                  type="submit"
                  className="inline-flex w-full items-center justify-center gap-1 rounded-lg bg-white/10 py-1.5 text-xs text-white hover:bg-white/15"
                >
                  <Plus size={12} /> Save template
                </button>
              </form>
            </aside>

            <div className="space-y-3 rounded-2xl border border-white/8 bg-slate-950/55 p-5 backdrop-blur-xl">
              <h2 className="text-sm font-semibold text-white">{selectedWf.name}</h2>
              <div className="flex flex-wrap gap-1.5">
                {selectedWf.steps.map((s, idx) => (
                  <span key={s.id} className="rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-1 text-[11px] text-slate-200">
                    {idx + 1}. {s.label}
                  </span>
                ))}
              </div>
              <textarea
                rows={4}
                value={wfInput}
                onChange={(e) => setWfInput(e.target.value)}
                placeholder="Paste input text to process through the workflow chain…"
                className="w-full rounded-xl border border-white/10 bg-slate-900 p-3 text-xs text-white outline-none focus:border-blue-400"
              />
              {wfRunning ? (
                <button
                  type="button"
                  onClick={() => {
                    wfAbortRef.current?.abort();
                    engine?.abort?.();
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-rose-400/25 bg-rose-500/15 px-4 py-2 text-xs text-rose-100"
                >
                  <Square size={12} /> Cancel
                </button>
              ) : (
                <button
                  type="button"
                  onClick={runWorkflow}
                  disabled={!wfInput.trim()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 px-4 py-2 text-xs font-medium text-white disabled:opacity-40"
                >
                  <Play size={13} /> Run Workflow
                </button>
              )}

              {wfLogs.map((log, i) => (
                <div
                  key={`${log.step}-${i}`}
                  className={`rounded-xl border p-3 text-xs ${
                    log.status === 'error'
                      ? 'border-rose-400/20 bg-rose-500/10 text-rose-200'
                      : 'border-white/8 bg-black/25 text-slate-200'
                  }`}
                >
                  <p className="mb-1 font-semibold text-white">{log.step}</p>
                  <p className="whitespace-pre-wrap text-[11px] leading-relaxed">{log.output}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      ) : (
        <section className="space-y-3 rounded-2xl border border-white/8 bg-slate-950/55 p-5 backdrop-blur-xl">
          <h2 className="text-sm font-semibold text-white">Installed Plugins (Manifest v1)</h2>
          {pluginError ? <p className="text-xs text-amber-200">{pluginError}</p> : null}
          <div className="grid gap-3 md:grid-cols-3">
            {plugins.map((p) => (
              <div key={p.id} className="flex flex-col justify-between rounded-xl border border-white/8 bg-white/[0.025] p-4">
                <div>
                  <div className="mb-1 flex items-center justify-between gap-2">
                    <h3 className="text-xs font-semibold text-white">{p.name}</h3>
                    <span className="font-mono text-[10px] text-slate-500">v{p.version}</span>
                  </div>
                  <p className="mb-2 text-[11px] text-slate-400">{p.description}</p>
                  <div className="mb-3 flex flex-wrap gap-1">
                    {(p.permissions || []).map((perm) => (
                      <span key={perm} className="rounded bg-violet-500/15 px-2 py-0.5 font-mono text-[10px] text-violet-200">
                        {perm}
                      </span>
                    ))}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => togglePlugin(p)}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-medium ${
                    p.enabled
                      ? 'border-emerald-400/25 bg-emerald-400/10 text-emerald-200'
                      : 'border-white/10 bg-white/[0.03] text-slate-400'
                  }`}
                >
                  {p.enabled ? 'Enabled (Click to disable)' : 'Disabled (Click to enable)'}
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {confirmToolRun ? (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/70 p-4 backdrop-blur-sm" role="dialog" aria-modal="true">
          <div className="w-full max-w-md rounded-2xl border border-amber-400/25 bg-slate-950 p-5 shadow-2xl">
            <div className="mb-3 flex items-center gap-2 text-amber-200">
              <AlertTriangle size={18} />
              <h2 className="text-base font-semibold text-white">Confirm file access tool</h2>
            </div>
            <p className="mb-3 text-xs text-slate-300">
              Allow <strong>{confirmToolRun.tool.name}</strong> to read inside your approved folder with arguments:
            </p>
            <pre className="mb-4 rounded-xl bg-black/40 p-2.5 font-mono text-[11px] text-slate-200">
              {JSON.stringify(confirmToolRun.args, null, 2)}
            </pre>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmToolRun(null)}
                className="rounded-xl border border-white/10 px-4 py-2 text-xs text-slate-300"
              >
                Reject
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfirmToolRun(null);
                  runTool(true);
                }}
                className="rounded-xl bg-amber-500 px-4 py-2 text-xs font-medium text-slate-950"
              >
                Approve &amp; Run
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
