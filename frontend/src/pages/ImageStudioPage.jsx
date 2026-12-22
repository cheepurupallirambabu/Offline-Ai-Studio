import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  Download,
  Image as ImageIcon,
  Loader2,
  RefreshCw,
  ScanText,
  Send,
  Square,
  Star,
  Trash2,
  Upload,
} from 'lucide-react';
import { useDevice } from '../hooks/useDevice.js';
import { useModels } from '../hooks/useModels.js';
import { localDb } from '../services/localDb.js';
import {
  generateComfyImage,
  getComfyStatus,
  interruptComfyImage,
  NEGATIVE_PROMPT_PRESETS,
  STYLE_PRESETS,
  validateImageFile,
} from '../services/imageUtils.js';
import { runOcrOnImage } from '../services/ocrService.js';
import ComfyInstallerPanel from '../components/vision/ComfyInstallerPanel.jsx';

export default function ImageStudioPage({ onSendTextToChat }) {
  const { device, memoryPolicy } = useDevice();
  const { activeModelId, unloadModel } = useModels();
  const navigate = useNavigate();

  const [tab, setTab] = useState('generate'); // generate | ocr
  const [comfyStatus, setComfyStatus] = useState(null);
  const [showInstaller, setShowInstaller] = useState(false);

  // Generation controls
  const [prompt, setPrompt] = useState('');
  const [negativePrompt, setNegativePrompt] = useState(NEGATIVE_PROMPT_PRESETS[0].text);
  const [styleId, setStyleId] = useState('none');
  const [steps, setSteps] = useState(20);
  const [cfg, setCfg] = useState(7);
  const [width, setWidth] = useState(512);
  const [height, setHeight] = useState(512);
  const [seed, setSeed] = useState(-1);
  const [generating, setGenerating] = useState(false);
  const [genError, setGenError] = useState(null);
  const [gallery, setGallery] = useState([]);
  const [galleryQuery, setGalleryQuery] = useState('');
  const genAbortRef = useRef(null);

  // OCR controls
  const [ocrLang, setOcrLang] = useState('eng');
  const [ocrProgress, setOcrProgress] = useState(null);
  const [ocrResult, setOcrResult] = useState(null);
  const [ocrError, setOcrError] = useState(null);
  const ocrAbortRef = useRef(null);
  const ocrFileRef = useRef(null);

  useEffect(() => {
    let active = true;
    getComfyStatus().then((st) => {
      if (active) setComfyStatus(st);
    });
    localDb.imageGallery
      .orderBy('createdAt')
      .reverse()
      .toArray()
      .then((items) => {
        if (active) setGallery(items);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  const refreshGallery = async () => {
    const items = await localDb.imageGallery.orderBy('createdAt').reverse().toArray();
    setGallery(items);
  };

  const handleGenerate = async (override = {}) => {
    const finalPrompt = (override.prompt ?? prompt).trim();
    if (!finalPrompt || generating) return;
    const style = STYLE_PRESETS.find((s) => s.id === (override.styleId ?? styleId));
    const composedPrompt = `${finalPrompt}${style?.suffix || ''}`;

    genAbortRef.current?.abort();
    const controller = new AbortController();
    genAbortRef.current = controller;

    setGenerating(true);
    setGenError(null);
    try {
      const res = await generateComfyImage(
        {
          prompt: composedPrompt,
          negativePrompt: override.negativePrompt ?? negativePrompt,
          steps: override.steps ?? steps,
          cfg: override.cfg ?? cfg,
          width: override.width ?? width,
          height: override.height ?? height,
          seed: override.seed ?? seed,
        },
        { signal: controller.signal },
      );

      await localDb.imageGallery.put({
        id: `img-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        imageDataUrl: res.imageDataUrl,
        prompt: finalPrompt,
        negativePrompt: override.negativePrompt ?? negativePrompt,
        styleId: override.styleId ?? styleId,
        seed: res.seed,
        steps: override.steps ?? steps,
        cfg: override.cfg ?? cfg,
        width: override.width ?? width,
        height: override.height ?? height,
        checkpoint: res.checkpoint,
        tags: [],
        favorite: false,
        createdAt: new Date().toISOString(),
      });
      await refreshGallery();
    } catch (err) {
      if (err.name !== 'AbortError') setGenError(err.message || 'Image generation failed.');
    } finally {
      genAbortRef.current = null;
      setGenerating(false);
    }
  };

  const handleStopGen = async () => {
    genAbortRef.current?.abort();
    await interruptComfyImage();
  };

  const handleToggleFav = async (item) => {
    await localDb.imageGallery.put({ ...item, favorite: !item.favorite });
    await refreshGallery();
  };

  const handleDeleteImg = async (id) => {
    await localDb.imageGallery.delete(id);
    await refreshGallery();
  };

  const handleOcrUpload = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const check = validateImageFile(file);
    if (!check.valid) {
      setOcrError(check.error);
      return;
    }

    ocrAbortRef.current?.abort();
    const controller = new AbortController();
    ocrAbortRef.current = controller;
    setOcrError(null);
    setOcrResult(null);
    setOcrProgress({ status: 'Starting OCR worker…', progress: 0 });

    try {
      const result = await runOcrOnImage(file, {
        language: ocrLang,
        signal: controller.signal,
        onProgress: (info) => setOcrProgress(info),
      });
      setOcrResult({ filename: file.name, ...result });
    } catch (err) {
      if (err.name !== 'AbortError') setOcrError(err.message || 'OCR failed.');
    } finally {
      ocrAbortRef.current = null;
      setOcrProgress(null);
    }
  };

  const filteredGallery = gallery.filter((g) => {
    const q = galleryQuery.trim().toLowerCase();
    if (!q) return true;
    return g.prompt.toLowerCase().includes(q) || (g.tags || []).some((t) => t.toLowerCase().includes(q));
  });

  return (
    <div className="space-y-4">
      <section className="rounded-2xl border border-white/8 bg-slate-950/55 p-5 backdrop-blur-xl">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="grid size-11 place-items-center rounded-xl bg-gradient-to-br from-blue-500/20 to-violet-500/20 text-blue-300">
              <ImageIcon size={22} />
            </div>
            <div>
              <h1 className="text-lg font-semibold text-white">Vision, OCR &amp; Image Studio</h1>
              <p className="text-xs text-slate-400">
                Local ComfyUI image generation (desktop) and Web Worker OCR via Tesseract.js.
              </p>
            </div>
          </div>

          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={() => setTab('generate')}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-medium ${
                tab === 'generate'
                  ? 'border-blue-400/40 bg-blue-500/15 text-white'
                  : 'border-white/10 bg-white/[0.03] text-slate-400 hover:text-white'
              }`}
            >
              <ImageIcon size={13} /> Image Gen
            </button>
            <button
              type="button"
              onClick={() => setTab('ocr')}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-medium ${
                tab === 'ocr'
                  ? 'border-violet-400/40 bg-violet-500/15 text-white'
                  : 'border-white/10 bg-white/[0.03] text-slate-400 hover:text-white'
              }`}
            >
              <ScanText size={13} /> OCR Scanner
            </button>
          </div>
        </div>
      </section>

      {tab === 'ocr' ? (
        <section className="space-y-4 rounded-2xl border border-white/8 bg-slate-950/55 p-5 backdrop-blur-xl">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-white">OCR Image Text Extraction (Web Worker)</h2>
              <p className="text-xs text-slate-400">
                Extract text from scanned pages or screenshots using Tesseract.js locally.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <select
                value={ocrLang}
                onChange={(e) => setOcrLang(e.target.value)}
                aria-label="OCR language"
                className="rounded-lg border border-white/10 bg-slate-900 px-2.5 py-1.5 text-xs text-white"
              >
                <option value="eng">English (eng)</option>
                <option value="hin">Hindi (hin)</option>
                <option value="spa">Spanish (spa)</option>
                <option value="fra">French (fra)</option>
                <option value="deu">German (deu)</option>
              </select>
              <button
                type="button"
                onClick={() => ocrFileRef.current?.click()}
                disabled={Boolean(ocrProgress)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 px-4 py-2 text-xs font-medium text-white disabled:opacity-45"
              >
                <Upload size={13} /> Scan Image
              </button>
              <input
                ref={ocrFileRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={handleOcrUpload}
                className="hidden"
              />
            </div>
          </div>

          {ocrError ? (
            <p className="rounded-xl border border-rose-400/20 bg-rose-500/10 p-3 text-xs text-rose-200">
              {ocrError}
            </p>
          ) : null}

          {ocrProgress ? (
            <div className="rounded-xl border border-blue-400/20 bg-blue-500/[0.08] p-3">
              <div className="mb-1.5 flex items-center justify-between text-xs text-blue-200">
                <span className="flex items-center gap-1.5">
                  <Loader2 size={13} className="animate-spin" />
                  {ocrProgress.status}
                </span>
                <button
                  type="button"
                  onClick={() => ocrAbortRef.current?.abort()}
                  className="text-rose-200 underline"
                >
                  Cancel
                </button>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-blue-500 to-violet-500"
                  style={{ width: `${Math.round((ocrProgress.progress || 0) * 100)}%` }}
                />
              </div>
            </div>
          ) : null}

          {ocrResult ? (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
                <span>
                  {ocrResult.filename}
                  {ocrResult.confidence !== null ? ` · confidence ~${ocrResult.confidence}%` : ''}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    onSendTextToChat?.(`OCR extracted from ${ocrResult.filename}:\n\n${ocrResult.text}`);
                    navigate('/');
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-500"
                >
                  <Send size={12} /> Send to Chat
                </button>
              </div>
              <textarea
                rows={10}
                value={ocrResult.text}
                onChange={(e) => setOcrResult({ ...ocrResult, text: e.target.value })}
                className="w-full rounded-xl border border-white/10 bg-slate-900 p-3 font-mono text-xs text-white outline-none focus:border-blue-400"
              />
            </div>
          ) : (
            <p className="text-xs text-slate-500">
              Note: First use of a Tesseract language pack downloads trained data unless cached locally.
            </p>
          )}
        </section>
      ) : (
        <div className="space-y-4">
          {device?.isMobile ? (
            <div className="flex items-start gap-2.5 rounded-2xl border border-amber-400/20 bg-amber-400/[0.06] p-4 text-xs text-amber-100">
              <AlertTriangle size={16} className="mt-0.5 shrink-0 text-amber-300" />
              On-device image generation is not supported on mobile browsers yet. Desktop computers with ComfyUI
              can generate images locally (and share them over authenticated LAN mode in Phase 13).
            </div>
          ) : (
            <section className="rounded-2xl border border-white/8 bg-slate-950/55 p-5 backdrop-blur-xl">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs">
                  <span
                    className={`size-2 rounded-full ${
                      comfyStatus?.running
                        ? comfyStatus.hasCheckpoint === false
                          ? 'bg-amber-400'
                          : 'bg-emerald-400'
                        : 'bg-slate-400'
                    }`}
                  />
                  <span className="text-slate-200">
                    ComfyUI:{' '}
                    {comfyStatus?.running
                      ? comfyStatus.hasCheckpoint === false
                        ? 'connected · no checkpoint installed'
                        : `connected${comfyStatus.checkpoint ? ` · ${comfyStatus.checkpoint}` : ''}`
                      : 'not running (optional desktop engine)'}{' '}
                    ({comfyStatus?.host || 'http://127.0.0.1:8188'})
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  {activeModelId && !memoryPolicy.allowImageGenAlongsideLLM ? (
                    <button
                      type="button"
                      onClick={unloadModel}
                      className="rounded-lg border border-amber-400/25 bg-amber-400/10 px-2.5 py-1 text-[11px] text-amber-200"
                    >
                      Unload LLM ({activeModelId}) to free VRAM
                    </button>
                  ) : null}
                  {comfyStatus?.running ? (
                    <button
                      type="button"
                      onClick={() => setShowInstaller((prev) => !prev)}
                      className="rounded-lg border border-white/10 px-2.5 py-1 text-[11px] text-slate-300 hover:bg-white/10"
                    >
                      {showInstaller ? 'Hide Downloads' : 'Manage ComfyUI & Checkpoints'}
                    </button>
                  ) : null}
                  <button
                    type="button"
                    onClick={() => getComfyStatus().then(setComfyStatus)}
                    className="inline-flex items-center gap-1 rounded-lg border border-white/10 px-2.5 py-1 text-[11px] text-slate-300 hover:bg-white/10"
                  >
                    <RefreshCw size={11} /> Check
                  </button>
                </div>
              </div>

              {comfyStatus && !comfyStatus.running ? (
                <div className="mb-4 space-y-3">
                  <div className="rounded-xl border border-blue-400/15 bg-blue-500/[0.05] p-3 text-xs text-slate-300">
                    <p className="font-medium text-blue-200">Optional Setup: Local Image Generation requires ComfyUI</p>
                    <p className="mt-1 text-[11px] leading-relaxed text-slate-400">
                      ComfyUI is not running on port <code>8188</code>. Download ComfyUI and a Stable Diffusion
                      checkpoint below (or set <code>COMFYUI_HOST</code> in <code>.env</code>), extract &amp; launch it,
                      then click <strong>Check</strong>. Meanwhile, the <strong>OCR Scanner</strong> tab works right away.
                    </p>
                  </div>
                  <ComfyInstallerPanel compact onComfyStarted={() => getComfyStatus().then(setComfyStatus)} />
                </div>
              ) : comfyStatus?.running && comfyStatus.hasCheckpoint === false ? (
                <div className="mb-4 space-y-3">
                  <div className="rounded-xl border border-amber-400/20 bg-amber-400/[0.06] p-3 text-xs text-amber-100">
                    <p className="font-medium text-amber-200">Checkpoint required before generating images</p>
                    <p className="mt-1 text-[11px] leading-relaxed text-amber-100/80">
                      ComfyUI is running, but no Stable Diffusion checkpoint is installed in{' '}
                      <code className="font-mono">ComfyUI\models\checkpoints\</code>. Download{' '}
                      <strong>DreamShaper 8 (~2.13 GB)</strong> below (recommended for 4 GB VRAM), then click{' '}
                      <strong>Check</strong>.
                    </p>
                  </div>
                  <ComfyInstallerPanel compact onComfyStarted={() => getComfyStatus().then(setComfyStatus)} />
                </div>
              ) : showInstaller ? (
                <div className="mb-4">
                  <ComfyInstallerPanel compact onComfyStarted={() => getComfyStatus().then(setComfyStatus)} />
                </div>
              ) : null}

              <div className="grid gap-3 md:grid-cols-[1.5fr_1fr]">
                <div className="space-y-3">
                  <textarea
                    rows={3}
                    value={prompt}
                    onChange={(e) => setPrompt(e.target.value)}
                    placeholder="Describe the image to generate locally with ComfyUI…"
                    className="w-full rounded-xl border border-white/10 bg-slate-900 p-3 text-xs text-white outline-none focus:border-blue-400"
                  />
                  <div className="grid gap-2 sm:grid-cols-2">
                    <label className="text-[11px] text-slate-400">
                      Style preset
                      <select
                        value={styleId}
                        onChange={(e) => setStyleId(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-white/10 bg-slate-900 px-2 py-1.5 text-xs text-white"
                      >
                        {STYLE_PRESETS.map((s) => (
                          <option key={s.id} value={s.id}>{s.label}</option>
                        ))}
                      </select>
                    </label>
                    <label className="text-[11px] text-slate-400">
                      Negative preset
                      <select
                        onChange={(e) => {
                          const found = NEGATIVE_PROMPT_PRESETS.find((n) => n.id === e.target.value);
                          if (found) setNegativePrompt(found.text);
                        }}
                        className="mt-1 w-full rounded-lg border border-white/10 bg-slate-900 px-2 py-1.5 text-xs text-white"
                      >
                        {NEGATIVE_PROMPT_PRESETS.map((n) => (
                          <option key={n.id} value={n.id}>{n.label}</option>
                        ))}
                      </select>
                    </label>
                  </div>
                  <input
                    type="text"
                    value={negativePrompt}
                    onChange={(e) => setNegativePrompt(e.target.value)}
                    placeholder="Negative prompt…"
                    className="w-full rounded-lg border border-white/10 bg-slate-900 px-3 py-1.5 text-xs text-slate-300 outline-none focus:border-blue-400"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2.5 text-[11px] text-slate-400">
                  <label>
                    Steps
                    <input type="number" min="1" max="60" value={steps} onChange={(e) => setSteps(Number(e.target.value))} className="mt-1 w-full rounded-lg border border-white/10 bg-slate-900 px-2 py-1.5 text-xs text-white" />
                  </label>
                  <label>
                    CFG
                    <input type="number" min="1" max="20" step="0.5" value={cfg} onChange={(e) => setCfg(Number(e.target.value))} className="mt-1 w-full rounded-lg border border-white/10 bg-slate-900 px-2 py-1.5 text-xs text-white" />
                  </label>
                  <label>
                    Width
                    <select value={width} onChange={(e) => setWidth(Number(e.target.value))} className="mt-1 w-full rounded-lg border border-white/10 bg-slate-900 px-2 py-1.5 text-xs text-white">
                      {[512, 768, 1024].map((n) => <option key={n} value={n}>{n} px</option>)}
                    </select>
                  </label>
                  <label>
                    Height
                    <select value={height} onChange={(e) => setHeight(Number(e.target.value))} className="mt-1 w-full rounded-lg border border-white/10 bg-slate-900 px-2 py-1.5 text-xs text-white">
                      {[512, 768, 1024].map((n) => <option key={n} value={n}>{n} px</option>)}
                    </select>
                  </label>
                  <label className="col-span-2">
                    Seed (-1 for random)
                    <input type="number" value={seed} onChange={(e) => setSeed(Number(e.target.value))} className="mt-1 w-full rounded-lg border border-white/10 bg-slate-900 px-2 py-1.5 text-xs text-white" />
                  </label>
                </div>
              </div>

              {genError ? (
                <p className="mt-3 rounded-xl border border-rose-400/20 bg-rose-500/10 p-2.5 text-xs text-rose-200">
                  {genError}
                </p>
              ) : null}

              <div className="mt-3 flex justify-end gap-2">
                {generating ? (
                  <button
                    type="button"
                    onClick={handleStopGen}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-rose-400/25 bg-rose-500/15 px-4 py-2 text-xs font-medium text-rose-100"
                  >
                    <Square size={12} /> Cancel
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleGenerate()}
                    disabled={!prompt.trim() || !comfyStatus?.running || comfyStatus?.hasCheckpoint === false}
                    title={
                      !comfyStatus?.running
                        ? 'Start ComfyUI locally first'
                        : comfyStatus?.hasCheckpoint === false
                          ? 'Download a Stable Diffusion checkpoint (e.g. DreamShaper 8) first'
                          : undefined
                    }
                    className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 px-5 py-2 text-xs font-medium text-white disabled:opacity-45"
                  >
                    <ImageIcon size={13} /> Generate Image
                  </button>
                )}
              </div>
            </section>
          )}

          <section className="rounded-2xl border border-white/8 bg-slate-950/55 p-5 backdrop-blur-xl">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-white">Local Gallery ({filteredGallery.length})</h2>
              <input
                type="search"
                value={galleryQuery}
                onChange={(e) => setGalleryQuery(e.target.value)}
                placeholder="Search gallery prompts…"
                className="rounded-lg border border-white/10 bg-slate-900 px-3 py-1.5 text-xs text-white outline-none focus:border-blue-400"
              />
            </div>

            {filteredGallery.length === 0 ? (
              <p className="text-xs text-slate-500">Generated images will be stored locally in IndexedDB.</p>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {filteredGallery.map((item) => (
                  <article key={item.id} className="overflow-hidden rounded-xl border border-white/10 bg-slate-900/60">
                    <img src={item.imageDataUrl} alt={item.prompt} className="aspect-square w-full object-cover" />
                    <div className="space-y-2 p-3 text-[11px]">
                      <p className="line-clamp-2 text-slate-200">{item.prompt}</p>
                      <p className="font-mono text-[10px] text-slate-500">
                        seed {item.seed} · {item.width}×{item.height}
                      </p>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleGenerate(item)}
                          disabled={generating}
                          className="rounded bg-white/10 px-2 py-1 text-slate-200 hover:bg-white/15"
                        >
                          Re-gen
                        </button>
                        <a
                          href={item.imageDataUrl}
                          download={`studio-${item.seed}.png`}
                          className="rounded bg-white/10 p-1 text-slate-200 hover:bg-white/15"
                          aria-label="Download image"
                        >
                          <Download size={12} />
                        </a>
                        <button
                          type="button"
                          onClick={() => handleToggleFav(item)}
                          className={`rounded p-1 hover:bg-white/10 ${item.favorite ? 'text-amber-300' : 'text-slate-400'}`}
                          aria-label="Toggle favorite"
                        >
                          <Star size={12} />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteImg(item.id)}
                          className="ml-auto rounded p-1 text-slate-500 hover:bg-rose-500/20 hover:text-rose-300"
                          aria-label="Delete image"
                        >
                          <Trash2 size={12} />
                        </button>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
