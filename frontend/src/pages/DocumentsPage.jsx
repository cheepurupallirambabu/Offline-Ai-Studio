import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  Download,
  FileText,
  Loader2,
  Sparkles,
  Square,
  Upload,
  Wand2,
} from 'lucide-react';
import { useDevice } from '../hooks/useDevice.js';
import { useModels } from '../hooks/useModels.js';
import {
  DOCUMENT_TEMPLATES,
  DOCUMENT_TOOLS,
  DOCUMENT_TYPES,
} from '../../../shared/documentParser.js';
import { generateAndDownloadDocument } from '../services/documentService.js';
import { isCudaCrashError, isOutOfMemoryError } from '../services/modelManagerService.js';
import { suggestSmallerModel } from '../services/modelCatalogService.js';
import MarkdownRenderer from '../components/chat/MarkdownRenderer.jsx';
import FallbackOfferModal from '../components/models/FallbackOfferModal.jsx';
import DownloadConfirmModal from '../components/models/DownloadConfirmModal.jsx';

export default function DocumentsPage() {
  const { device, engine, memoryPolicy } = useDevice();
  const {
    models,
    activeModelId,
    modelState,
    storageSummary,
    fallbackOffer,
    dismissFallbackOffer,
    setFallbackOffer,
    loadModel,
    downloadModel,
  } = useModels();
  const [confirmFallbackModel, setConfirmFallbackModel] = useState(null);

  const [docType, setDocType] = useState('pdf');
  const [template, setTemplate] = useState('report');
  const [title, setTitle] = useState('Offline AI Project Report');
  const [promptInput, setPromptInput] = useState('');
  const [content, setContent] = useState(
    '# Offline AI Project Report\n\n## Executive Summary\nWrite a prompt or upload a text file, then click Generate with Local AI.\n\n## Key Points\n- Runs entirely offline\n- Exports to PDF, DOCX, PPTX, and XLSX\n',
  );
  const [viewMode, setViewMode] = useState('edit'); // edit | preview
  const [tone, setTone] = useState('professional');
  const [targetLang, setTargetLang] = useState('Hindi');
  const [generating, setGenerating] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [notice, setNotice] = useState(null);
  const [lastRequest, setLastRequest] = useState(null); // { fullPrompt, systemPrompt }
  const [canRetryCpu, setCanRetryCpu] = useState(false);

  const abortRef = useRef(null);
  const fileRef = useRef(null);

  const ready = Boolean(engine && activeModelId && modelState === 'ready');
  const templates = DOCUMENT_TEMPLATES[docType] || [];

  const handleTypeChange = (nextType) => {
    setDocType(nextType);
    const first = DOCUMENT_TEMPLATES[nextType]?.[0]?.id || 'report';
    setTemplate(first);
  };

  const handleUploadFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 500 * 1024) {
      setNotice({ type: 'error', text: 'File is too large for direct editing (max 500 KB text).' });
      e.target.value = '';
      return;
    }
    try {
      const text = await file.text();
      setPromptInput(text);
      setTitle(file.name.replace(/\.[^.]+$/, ''));
      setNotice({ type: 'ok', text: `Loaded "${file.name}" into input.` });
    } catch {
      setNotice({ type: 'error', text: 'Unable to read uploaded file.' });
    } finally {
      e.target.value = '';
    }
  };

  const runAiPrompt = async (fullPrompt, systemPrompt, { numGpu } = {}) => {
    if (!ready) {
      setNotice({
        type: 'error',
        text: 'Load a chat model in the Models tab before generating document content.',
      });
      return;
    }

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setLastRequest({ fullPrompt, systemPrompt });
    setCanRetryCpu(false);
    setGenerating(true);
    setNotice(null);
    let accumulated = '';
    setContent('');

    try {
      for await (const chunk of engine.generateStream(fullPrompt, {
        systemPrompt,
        temperature: 0.4,
        maxTokens: Math.min(1536, memoryPolicy.maxOutputTokens),
        contextLength: Math.min(4096, memoryPolicy.maxContextLength),
        think: false,
        ...(typeof numGpu === 'number' ? { numGpu } : {}),
        signal: controller.signal,
      })) {
        if (controller.signal.aborted) break;
        accumulated += chunk;
        setContent(accumulated);
      }
      setViewMode('preview');
      setNotice({
        type: 'ok',
        text:
          numGpu === 0
            ? 'Draft ready (generated safely on CPU). Preview, edit, and export.'
            : 'Draft ready. Preview, edit as needed, and export.',
      });
    } catch (err) {
      if (err.name !== 'AbortError') {
        const cudaCrash = isCudaCrashError(err);
        if (cudaCrash) {
          setCanRetryCpu(true);
          setNotice({
            type: 'error',
            text: `GPU/CUDA runner crashed while running "${activeModelId}" (common on 4 GB VRAM GPUs when VRAM is low). Click "Retry on CPU" below, or switch to a smaller model like qwen3:1.7b in Models.`,
          });
        } else {
          setNotice({ type: 'error', text: err.message || 'Local AI generation failed.' });
        }
        if (isOutOfMemoryError(err)) {
          const suggested = suggestSmallerModel(activeModelId, models, 'chat');
          if (suggested) {
            setFallbackOffer({
              failedModelId: activeModelId,
              reason: err.message,
              suggestedModel: suggested,
            });
          }
        }
      }
    } finally {
      abortRef.current = null;
      setGenerating(false);
    }
  };

  const handleGenerateFromPrompt = () => {
    if (!promptInput.trim()) {
      setNotice({ type: 'error', text: 'Enter a topic/prompt or upload a source file first.' });
      return;
    }
    const tplMeta = templates.find((t) => t.id === template);
    const fullPrompt = [
      `Document type: ${docType.toUpperCase()} (${tplMeta?.label || template})`,
      `Title: ${title}`,
      tplMeta?.promptHint || '',
      'Return clean Markdown only (use # for title, ## for sections/slides, - for bullets, and pipe tables for spreadsheets).',
      '',
      `Source / Request:\n${promptInput.trim()}`,
    ].join('\n');

    runAiPrompt(
      fullPrompt,
      'You are an expert technical writer and document designer. Output clean, well-structured Markdown only.',
    );
  };

  const handleRunTool = (tool) => {
    const source = (content.trim() || promptInput.trim());
    if (!source) {
      setNotice({ type: 'error', text: 'Provide source text in the input or editor first.' });
      return;
    }
    const extra = tool.id === 'tone' ? tone : tool.id === 'translate' ? targetLang : undefined;
    runAiPrompt(
      tool.buildPrompt(source, extra),
      'You are a careful local document editor. Output clean Markdown preserving facts accurately.',
    );
  };

  const handleExport = async () => {
    if (!content.trim()) {
      setNotice({ type: 'error', text: 'Nothing to export yet.' });
      return;
    }
    setExporting(true);
    setNotice(null);
    try {
      const result = await generateAndDownloadDocument(
        { type: docType, template, title, content },
        { preferBrowser: Boolean(device?.isMobile) },
      );
      setNotice({
        type: 'ok',
        text: `Generated ${result.filename} locally (${result.engine}).`,
      });
    } catch (err) {
      setNotice({ type: 'error', text: err.message || 'Export failed.' });
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="space-y-4">
      <section className="rounded-2xl border border-white/8 bg-slate-950/55 p-5 backdrop-blur-xl">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="grid size-11 place-items-center rounded-xl bg-gradient-to-br from-blue-500/20 to-violet-500/20 text-blue-300">
              <FileText size={22} />
            </div>
            <div>
              <h1 className="text-lg font-semibold text-white">Document Studio</h1>
              <p className="text-xs text-slate-400">
                Generate, edit, transform, and export PDF, DOCX, PPTX, and XLSX locally.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleExport}
            disabled={exporting || !content.trim()}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 px-4 py-2.5 text-xs font-medium text-white shadow-lg shadow-blue-950/40 hover:from-blue-500 hover:to-violet-500 disabled:opacity-45"
          >
            {exporting ? <Loader2 size={14} className="animate-spin" /> : <Download size={14} />}
            Export {docType.toUpperCase()}
          </button>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <div>
            <span className="mb-1.5 block text-[11px] font-medium uppercase tracking-wider text-slate-500">
              Document Type
            </span>
            <div className="grid grid-cols-4 gap-1">
              {DOCUMENT_TYPES.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => handleTypeChange(t.id)}
                  className={`rounded-lg border py-1.5 text-xs font-medium transition ${
                    docType === t.id
                      ? 'border-blue-400/40 bg-blue-500/20 text-white'
                      : 'border-white/10 bg-white/[0.03] text-slate-400 hover:text-white'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          <label className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
            Template
            <select
              value={template}
              onChange={(e) => setTemplate(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-white/10 bg-slate-900 px-3 py-1.5 text-xs font-normal text-white outline-none focus:border-blue-400"
            >
              {templates.map((tpl) => (
                <option key={tpl.id} value={tpl.id}>
                  {tpl.label}
                </option>
              ))}
            </select>
          </label>

          <label className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
            Document Title
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-white/10 bg-slate-900 px-3 py-1.5 text-xs font-normal text-white outline-none focus:border-blue-400"
            />
          </label>
        </div>
      </section>

      {!ready ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-400/20 bg-amber-400/[0.06] px-4 py-2.5 text-xs text-amber-100">
          <span className="flex items-center gap-2">
            <AlertTriangle size={14} className="text-amber-300" />
            Load a model to use AI generation and editing tools. Manual editing &amp; export still work offline.
          </span>
          <Link to="/models" className="underline hover:text-white">
            Open Models
          </Link>
        </div>
      ) : null}

      {notice ? (
        <div
          className={`flex flex-wrap items-center justify-between gap-2 rounded-2xl border px-4 py-2.5 text-xs ${
            notice.type === 'error'
              ? 'border-rose-400/20 bg-rose-500/10 text-rose-200'
              : 'border-emerald-400/20 bg-emerald-500/10 text-emerald-200'
          }`}
        >
          <span>{notice.text}</span>
          {canRetryCpu && lastRequest ? (
            <button
              type="button"
              disabled={generating}
              onClick={() => runAiPrompt(lastRequest.fullPrompt, lastRequest.systemPrompt, { numGpu: 0 })}
              className="shrink-0 rounded-lg border border-amber-300/35 bg-amber-400/20 px-3 py-1 font-medium text-amber-100 hover:bg-amber-400/30"
            >
              Retry on CPU (safe mode)
            </button>
          ) : null}
        </div>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="flex flex-col gap-3 rounded-2xl border border-white/8 bg-slate-950/55 p-4 backdrop-blur-xl">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              1. Prompt or Source File
            </h2>
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-1 text-xs text-slate-200 hover:bg-white/[0.08]"
            >
              <Upload size={12} /> Upload TXT/MD/CSV
            </button>
            <input
              ref={fileRef}
              type="file"
              accept=".txt,.md,.csv,.json"
              onChange={handleUploadFile}
              className="hidden"
            />
          </div>

          <textarea
            rows={7}
            value={promptInput}
            onChange={(e) => setPromptInput(e.target.value)}
            placeholder="Describe the report, resume, deck, or data table you want… or paste source notes."
            className="w-full rounded-xl border border-white/10 bg-slate-900 p-3 text-xs leading-relaxed text-white outline-none focus:border-blue-400"
          />

          <div className="flex flex-wrap items-center gap-2">
            {generating ? (
              <button
                type="button"
                onClick={() => {
                  abortRef.current?.abort();
                  engine?.abort?.();
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-rose-400/25 bg-rose-500/15 px-4 py-2 text-xs font-medium text-rose-100"
              >
                <Square size={12} /> Stop
              </button>
            ) : (
              <button
                type="button"
                onClick={handleGenerateFromPrompt}
                disabled={!ready}
                className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 px-4 py-2 text-xs font-medium text-white hover:from-blue-500 hover:to-violet-500 disabled:opacity-45"
              >
                <Sparkles size={13} /> Generate with Local AI
              </button>
            )}
          </div>

          <div className="border-t border-white/8 pt-3">
            <div className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              <Wand2 size={12} /> AI Document Tools
            </div>
            <div className="mb-2 grid gap-2 sm:grid-cols-2">
              <label className="text-[11px] text-slate-400">
                Translate language
                <input
                  type="text"
                  value={targetLang}
                  onChange={(e) => setTargetLang(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-white/10 bg-slate-900 px-2 py-1 text-xs text-white"
                />
              </label>
              <label className="text-[11px] text-slate-400">
                Target tone
                <select
                  value={tone}
                  onChange={(e) => setTone(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-white/10 bg-slate-900 px-2 py-1 text-xs text-white"
                >
                  <option value="professional">Professional</option>
                  <option value="casual">Casual</option>
                  <option value="concise">Concise</option>
                  <option value="academic">Academic</option>
                  <option value="persuasive">Persuasive</option>
                </select>
              </label>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {DOCUMENT_TOOLS.map((tool) => (
                <button
                  key={tool.id}
                  type="button"
                  disabled={!ready || generating}
                  onClick={() => handleRunTool(tool)}
                  className="rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-1.5 text-xs text-slate-200 hover:border-violet-400/35 hover:bg-violet-500/15 disabled:opacity-40"
                >
                  {tool.label}
                </button>
              ))}
            </div>
          </div>
        </section>

        <section className="flex flex-col gap-3 rounded-2xl border border-white/8 bg-slate-950/55 p-4 backdrop-blur-xl">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              2. Preview &amp; Edit (Markdown)
            </h2>
            <div className="flex gap-1">
              {['edit', 'preview'].map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setViewMode(m)}
                  className={`rounded-lg px-2.5 py-1 text-[11px] capitalize ${
                    viewMode === m
                      ? 'bg-blue-500/20 text-blue-200'
                      : 'bg-white/[0.03] text-slate-400 hover:text-white'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>

          {viewMode === 'edit' ? (
            <textarea
              rows={16}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              className="min-h-[340px] w-full flex-1 rounded-xl border border-white/10 bg-slate-900 p-3 font-mono text-xs leading-relaxed text-slate-100 outline-none focus:border-blue-400"
              aria-label="Document Markdown editor"
            />
          ) : (
            <div className="min-h-[340px] flex-1 overflow-y-auto rounded-xl border border-white/8 bg-black/25 p-4">
              <MarkdownRenderer content={content || '_No content yet._'} />
            </div>
          )}
        </section>
      </div>

      <FallbackOfferModal
        offer={fallbackOffer}
        onAccept={async (suggestedModel) => {
          dismissFallbackOffer();
          if (suggestedModel.installed) {
            await loadModel(suggestedModel.id);
          } else {
            setConfirmFallbackModel(suggestedModel);
          }
        }}
        onDismiss={dismissFallbackOffer}
      />

      <DownloadConfirmModal
        model={confirmFallbackModel}
        action="download"
        storageSummary={storageSummary}
        onConfirm={async (m) => {
          setConfirmFallbackModel(null);
          await downloadModel(m.id);
        }}
        onCancel={() => setConfirmFallbackModel(null)}
      />
    </div>
  );
}
