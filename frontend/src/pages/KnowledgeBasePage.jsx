import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Download,
  FileUp,
  FolderPlus,
  Loader2,
  Pencil,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { useDevice } from '../hooks/useDevice.js';
import { useModels } from '../hooks/useModels.js';
import { useChat } from '../hooks/useChat.js';
import {
  createCollection,
  deleteCollection,
  deleteDocument,
  indexFileIntoCollection,
  listCollections,
  listDocuments,
  queryCollections,
  renameCollection,
} from '../services/ragService.js';
import { formatBytes } from '../services/modelManagerService.js';
import { ALLOWED_RAG_EXTENSIONS } from '../../../shared/ragUtils.js';
import CitationsList from '../components/rag/CitationsList.jsx';
import DownloadConfirmModal from '../components/models/DownloadConfirmModal.jsx';
import MarkdownRenderer from '../components/chat/MarkdownRenderer.jsx';

const RAG_ANSWER_SYSTEM_PROMPT = `Answer using ONLY the context below. Do not add outside knowledge.
Format:
**Answer:** 1-2 sentence direct answer
**Details:** bullet points (for algorithms: name and purpose)
**Sources:** citation numbers like [1], [2]
If the context does not contain the answer, reply:
'Not found in the documents.' /no_think`;

function stripThinkTags(text) {
  return String(text || '')
    .replace(/<think>[\s\S]*?<\/think>/gi, '')
    .replace(/<think>[\s\S]*$/gi, '')
    .trim();
}

export default function KnowledgeBasePage() {
  const { device, engine, memoryPolicy } = useDevice();
  const {
    activeModelId,
    modelState,
    models,
    downloadModel,
    downloadState,
    cancelDownload,
    storageSummary,
  } = useModels();
  const { refreshRagCollections } = useChat();
  const preferLocal = Boolean(device?.isMobile);

  const installedEmbedModels = models.filter(
    (m) => m.installed && m.category === 'embedding' && m.engine !== 'external',
  );
  const defaultEmbedCandidate = models.find(
    (m) => m.id === 'nomic-embed-text' || (m.category === 'embedding' && m.engine !== 'external'),
  );
  const [confirmEmbedModel, setConfirmEmbedModel] = useState(null);

  const [collections, setCollections] = useState([]);
  const [backend, setBackend] = useState('sqlite');
  const [selectedId, setSelectedId] = useState(null);
  const [documents, setDocuments] = useState([]);

  const [newName, setNewName] = useState('');
  const [renameId, setRenameId] = useState(null);
  const [renameText, setRenameText] = useState('');

  const [chunkSize, setChunkSize] = useState(800);
  const [chunkOverlap, setChunkOverlap] = useState(150);
  const [embeddingModel, setEmbeddingModel] = useState(installedEmbedModels[0]?.id || '');

  const [indexing, setIndexing] = useState(null); // { filename, progress, text }
  const [testQuery, setTestQuery] = useState('');
  const [testResults, setTestResults] = useState(null);
  const [ragAnswer, setRagAnswer] = useState('');
  const [ragGenerating, setRagGenerating] = useState(false);
  const [ragError, setRagError] = useState(null);
  const [notice, setNotice] = useState(null);

  const fileRef = useRef(null);
  const abortRef = useRef(null);
  const ragAbortRef = useRef(null);

  useEffect(() => () => ragAbortRef.current?.abort(), []);

  const loadCollections = useCallback(async () => {
    const res = await listCollections({ preferLocal });
    setCollections(res.collections);
    setBackend(res.backend);
    setSelectedId((prev) =>
      prev && res.collections.some((c) => c.id === prev) ? prev : res.collections[0]?.id || null,
    );
    refreshRagCollections();
  }, [preferLocal, refreshRagCollections]);

  useEffect(() => {
    let active = true;
    listCollections({ preferLocal }).then((res) => {
      if (!active) return;
      setCollections(res.collections);
      setBackend(res.backend);
      setSelectedId((prev) =>
        prev && res.collections.some((c) => c.id === prev) ? prev : res.collections[0]?.id || null,
      );
    });
    return () => {
      active = false;
    };
  }, [preferLocal]);

  useEffect(() => {
    if (!selectedId) {
      return undefined;
    }
    let active = true;
    listDocuments(selectedId, { preferLocal }).then((docs) => {
      if (active) setDocuments(docs);
    });
    return () => {
      active = false;
    };
  }, [preferLocal, selectedId]);

  const effectiveEmbedModel =
    installedEmbedModels.some((m) => m.id === embeddingModel)
      ? embeddingModel
      : '';

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!newName.trim()) return;
    const col = await createCollection(
      { name: newName.trim(), embeddingModel: effectiveEmbedModel || null },
      { preferLocal },
    );
    setNewName('');
    setSelectedId(col.id);
    await loadCollections();
    setNotice({ type: 'ok', text: `Created collection "${col.name}".` });
  };

  const handleRename = async (e) => {
    e.preventDefault();
    if (!renameId || !renameText.trim()) return;
    await renameCollection(renameId, renameText.trim(), { preferLocal });
    setRenameId(null);
    setRenameText('');
    await loadCollections();
  };

  const handleDeleteCollection = async (id) => {
    await deleteCollection(id, { preferLocal });
    setDocuments([]);
    await loadCollections();
    setNotice({ type: 'ok', text: 'Collection deleted.' });
  };

  const handleFileUpload = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || !selectedId) return;

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setNotice(null);
    setIndexing({ filename: file.name, progress: 0.05, text: 'Preparing…' });

    try {
      const saved = await indexFileIntoCollection({
        file,
        collectionId: selectedId,
        chunkSize,
        chunkOverlap,
        embeddingModel: effectiveEmbedModel || null,
        batchSize: memoryPolicy.ragBatchSize,
        preferLocal,
        signal: controller.signal,
        onProgress: (info) => setIndexing({ filename: file.name, ...info }),
      });
      setDocuments(await listDocuments(selectedId, { preferLocal }));
      await loadCollections();
      setNotice({
        type: 'ok',
        text: `Indexed "${saved.filename}" (${saved.chunkCount} chunks, ${
          saved.embeddingModel ? `vector: ${saved.embeddingModel}` : 'keyword search mode'
        }).`,
      });
    } catch (err) {
      if (err.name === 'AbortError') {
        setNotice({ type: 'ok', text: 'Indexing cancelled.' });
      } else {
        setNotice({ type: 'error', text: err.message || 'Failed to index file.' });
      }
    } finally {
      abortRef.current = null;
      setIndexing(null);
    }
  };

  const handleDeleteDoc = async (docId) => {
    await deleteDocument(docId, { preferLocal });
    if (selectedId) setDocuments(await listDocuments(selectedId, { preferLocal }));
    await loadCollections();
  };

  const handleTestQuery = async (e) => {
    e.preventDefault();
    const query = testQuery.trim();
    if (!selectedId || !query) return;

    ragAbortRef.current?.abort();
    setRagAnswer('');
    setRagError(null);
    setRagGenerating(false);

    const activeCol = collections.find((c) => c.id === selectedId);
    const modelForQuery = effectiveEmbedModel || activeCol?.embeddingModel || null;
    const results = await queryCollections({
      collectionIds: [selectedId],
      queryText: query,
      embeddingModel: installedEmbedModels.some((m) => m.id === modelForQuery) ? modelForQuery : null,
      topK: 4,
      preferLocal,
    });
    setTestResults(results);

    if (!results.length) return;
    if (!activeModelId || modelState !== 'ready' || !engine?.generateStream) {
      setRagError('Load a local chat model in Models to generate an AI answer above these sources.');
      return;
    }

    const controller = new AbortController();
    ragAbortRef.current = controller;
    setRagGenerating(true);

    const contextText = results
      .map((c, idx) => `[${idx + 1}] (Page ${c.page})\n${c.content || c.snippet || ''}`)
      .join('\n\n');
    const prompt = `Context:\n${contextText}\n\nQuestion: ${query}`;

    let raw = '';
    try {
      for await (const chunk of engine.generateStream(prompt, {
        systemPrompt: RAG_ANSWER_SYSTEM_PROMPT,
        temperature: 0.2,
        maxTokens: Math.min(512, memoryPolicy.maxOutputTokens || 512),
        contextLength: Math.min(4096, memoryPolicy.maxContextLength || 4096),
        think: false,
        signal: controller.signal,
      })) {
        if (controller.signal.aborted) break;
        raw += chunk;
        setRagAnswer(stripThinkTags(raw));
      }
    } catch (err) {
      if (err.name !== 'AbortError') {
        setRagError(err.message || 'Failed to generate answer from local model.');
      }
    } finally {
      if (ragAbortRef.current === controller) {
        ragAbortRef.current = null;
        setRagGenerating(false);
      }
    }
  };

  const selectedCollection = collections.find((c) => c.id === selectedId) || null;

  return (
    <div className="space-y-4">
      <section className="rounded-2xl border border-white/8 bg-slate-950/55 p-5 backdrop-blur-xl">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="grid size-11 place-items-center rounded-xl bg-gradient-to-br from-blue-500/20 to-violet-500/20 text-blue-300">
              <BookOpen size={22} />
            </div>
            <div>
              <h1 className="text-lg font-semibold text-white">Knowledge Base (Local RAG)</h1>
              <p className="text-xs text-slate-400">
                Upload PDF, DOCX, TXT, MD, or CSV locally. Storage:{' '}
                <span className="uppercase text-slate-200">{backend}</span> · Batch size:{' '}
                <span className="text-slate-200">{memoryPolicy.ragBatchSize}</span>
              </p>
            </div>
          </div>
          <span className="rounded-full border border-emerald-400/20 bg-emerald-400/[0.08] px-3 py-1 text-[11px] text-emerald-300">
            100% Local Processing
          </span>
        </div>

        {!installedEmbedModels.length ? (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-400/20 bg-amber-400/[0.06] p-3 text-xs text-amber-100">
            <div className="flex items-start gap-2.5">
              <AlertTriangle size={15} className="mt-0.5 shrink-0 text-amber-300" />
              <span>
                No local embedding model is installed yet. Uploads work with <strong>keyword-only</strong> search
                until you install <strong className="font-mono">nomic-embed-text</strong> (~274 MB) for semantic vector RAG.
              </span>
            </div>
            {downloadState?.modelId === defaultEmbedCandidate?.id ? (
              <div className="flex items-center gap-2 text-[11px] text-blue-200">
                <Loader2 size={13} className="animate-spin" />
                <span>
                  {typeof downloadState.progress === 'number'
                    ? `${Math.round(downloadState.progress * 100)}%`
                    : downloadState.status}
                </span>
                <button type="button" onClick={cancelDownload} className="text-rose-200 underline">
                  Cancel
                </button>
              </div>
            ) : defaultEmbedCandidate && !preferLocal ? (
              <button
                type="button"
                onClick={() => setConfirmEmbedModel(defaultEmbedCandidate)}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-gradient-to-r from-blue-600 to-violet-600 px-3 py-1.5 text-[11px] font-medium text-white hover:from-blue-500 hover:to-violet-500"
              >
                <Download size={12} />
                Install {defaultEmbedCandidate.id} ({defaultEmbedCandidate.sizeLabel})
              </button>
            ) : null}
          </div>
        ) : null}
      </section>

      {notice ? (
        <div
          className={`rounded-2xl border px-4 py-2.5 text-xs ${
            notice.type === 'error'
              ? 'border-rose-400/20 bg-rose-500/10 text-rose-200'
              : 'border-emerald-400/20 bg-emerald-500/10 text-emerald-200'
          }`}
        >
          {notice.text}
        </div>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-[280px_1fr]">
        <aside className="space-y-3 rounded-2xl border border-white/8 bg-slate-950/55 p-4 backdrop-blur-xl">
          <form onSubmit={handleCreate} className="flex gap-1.5">
            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="New collection name…"
              className="min-w-0 flex-1 rounded-xl border border-white/10 bg-slate-900 px-2.5 py-2 text-xs text-white outline-none focus:border-blue-400"
            />
            <button
              type="submit"
              disabled={!newName.trim()}
              aria-label="Create collection"
              className="grid place-items-center rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 px-2.5 text-white disabled:opacity-40"
            >
              <FolderPlus size={15} />
            </button>
          </form>

          <div className="space-y-1.5">
            {collections.length === 0 ? (
              <p className="py-4 text-center text-xs text-slate-500">Create a collection to start indexing documents.</p>
            ) : (
              collections.map((c) => (
                <div
                  key={c.id}
                  className={`rounded-xl border p-2.5 transition ${
                    c.id === selectedId
                      ? 'border-blue-400/35 bg-blue-500/15'
                      : 'border-white/6 bg-white/[0.02] hover:border-white/15'
                  }`}
                >
                  {renameId === c.id ? (
                    <form onSubmit={handleRename} className="flex gap-1">
                      <input
                        value={renameText}
                        onChange={(e) => setRenameText(e.target.value)}
                        className="min-w-0 flex-1 rounded bg-slate-900 px-2 py-1 text-xs text-white"
                      />
                      <button type="submit" className="rounded bg-blue-600 px-2 py-1 text-[10px] text-white">
                        Save
                      </button>
                    </form>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setSelectedId(c.id)}
                      className="block w-full text-left"
                    >
                      <p className="truncate text-xs font-semibold text-white">{c.name}</p>
                      <p className="text-[10px] text-slate-400">
                        {c.docCount} docs · {c.chunkCount} chunks
                      </p>
                    </button>
                  )}
                  <div className="mt-1.5 flex justify-end gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        setRenameId(c.id);
                        setRenameText(c.name);
                      }}
                      aria-label={`Rename ${c.name}`}
                      className="rounded p-1 text-slate-500 hover:bg-white/10 hover:text-white"
                    >
                      <Pencil size={11} />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteCollection(c.id)}
                      aria-label={`Delete ${c.name}`}
                      className="rounded p-1 text-slate-500 hover:bg-rose-500/20 hover:text-rose-300"
                    >
                      <Trash2 size={11} />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </aside>

        <section className="space-y-4">
          {!selectedCollection ? (
            <div className="rounded-2xl border border-white/8 bg-slate-950/55 p-8 text-center text-xs text-slate-400">
              Select or create a collection on the left to upload and index local documents.
            </div>
          ) : (
            <>
              <div className="rounded-2xl border border-white/8 bg-slate-950/55 p-5 backdrop-blur-xl">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-sm font-semibold text-white">{selectedCollection.name}</h2>
                    <p className="text-xs text-slate-400">
                      Attach this collection in the Chat sidebar to answer questions with citations.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => fileRef.current?.click()}
                    disabled={Boolean(indexing)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 px-4 py-2 text-xs font-medium text-white hover:from-blue-500 hover:to-violet-500 disabled:opacity-45"
                  >
                    <FileUp size={14} /> Upload Document
                  </button>
                  <input
                    ref={fileRef}
                    type="file"
                    accept={ALLOWED_RAG_EXTENSIONS.join(',')}
                    onChange={handleFileUpload}
                    className="hidden"
                  />
                </div>

                <div className="grid gap-3 sm:grid-cols-3">
                  <label className="text-[11px] text-slate-400">
                    Chunk size (chars)
                    <input
                      type="number"
                      min="150"
                      max="4000"
                      step="50"
                      value={chunkSize}
                      onChange={(e) => setChunkSize(Number(e.target.value))}
                      className="mt-1 w-full rounded-lg border border-white/10 bg-slate-900 px-2.5 py-1.5 text-xs text-white"
                    />
                  </label>
                  <label className="text-[11px] text-slate-400">
                    Chunk overlap (chars)
                    <input
                      type="number"
                      min="0"
                      max="1000"
                      step="25"
                      value={chunkOverlap}
                      onChange={(e) => setChunkOverlap(Number(e.target.value))}
                      className="mt-1 w-full rounded-lg border border-white/10 bg-slate-900 px-2.5 py-1.5 text-xs text-white"
                    />
                  </label>
                  <label className="text-[11px] text-slate-400">
                    Embedding model
                    <select
                      value={effectiveEmbedModel}
                      onChange={(e) => setEmbeddingModel(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-white/10 bg-slate-900 px-2.5 py-1.5 text-xs text-white"
                    >
                      <option value="">Keyword-only (no vector model)</option>
                      {installedEmbedModels.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.name}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                {indexing ? (
                  <div className="mt-4 rounded-xl border border-blue-400/20 bg-blue-500/[0.08] p-3">
                    <div className="mb-1.5 flex items-center justify-between gap-2 text-xs text-blue-200">
                      <span className="flex items-center gap-1.5 truncate">
                        <Loader2 size={13} className="animate-spin" />
                        {indexing.text}
                      </span>
                      <button
                        type="button"
                        onClick={() => abortRef.current?.abort()}
                        className="inline-flex items-center gap-1 rounded bg-rose-500/20 px-2 py-0.5 text-[11px] text-rose-200"
                      >
                        <X size={11} /> Cancel
                      </button>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-blue-500 to-violet-500 transition-all"
                        style={{ width: `${Math.round((indexing.progress || 0) * 100)}%` }}
                      />
                    </div>
                  </div>
                ) : null}

                <div className="mt-4 space-y-2">
                  <h3 className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
                    Indexed documents ({documents.length})
                  </h3>
                  {documents.length === 0 ? (
                    <p className="text-xs text-slate-500">No files indexed yet in this collection.</p>
                  ) : (
                    documents.map((doc) => (
                      <div
                        key={doc.id}
                        className="flex items-center justify-between gap-3 rounded-xl border border-white/8 bg-white/[0.02] px-3 py-2 text-xs"
                      >
                        <div className="min-w-0">
                          <p className="truncate font-medium text-white">{doc.filename}</p>
                          <p className="text-[10px] text-slate-400">
                            {doc.fileType.toUpperCase()} · {formatBytes(doc.sizeBytes)} · {doc.chunkCount} chunks ·{' '}
                            {doc.embeddingModel ? `vector (${doc.embeddingModel})` : 'keyword-only'}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleDeleteDoc(doc.id)}
                          aria-label={`Delete ${doc.filename}`}
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-500/20 hover:text-rose-300"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </div>

              <div className="rounded-2xl border border-white/8 bg-slate-950/55 p-5 backdrop-blur-xl">
                <h3 className="mb-2 text-xs font-semibold text-white">Test retrieval &amp; citations</h3>
                <form onSubmit={handleTestQuery} className="flex gap-2">
                  <input
                    type="text"
                    value={testQuery}
                    onChange={(e) => setTestQuery(e.target.value)}
                    placeholder="Ask a question to preview retrieved passages…"
                    className="min-w-0 flex-1 rounded-xl border border-white/10 bg-slate-900 px-3 py-2 text-xs text-white outline-none focus:border-blue-400"
                  />
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 px-3.5 py-2 text-xs font-medium text-white hover:bg-white/15"
                  >
                    <Search size={13} /> Search
                  </button>
                </form>
                {testResults !== null ? (
                  testResults.length === 0 ? (
                    <p className="mt-3 text-xs text-amber-200">
                      No matching passages found — chat mode will answer: “I could not find this information in the attached documents.”
                    </p>
                  ) : (
                    <div className="mt-3 space-y-3">
                      <div className="rounded-xl border border-white/10 bg-slate-900/60 p-3.5 text-xs text-slate-200">
                        <div className="mb-2 flex items-center justify-between gap-2 text-[11px] text-slate-400">
                          <span className="font-medium text-blue-200">
                            AI Answer{activeModelId ? ` · ${activeModelId}` : ''}
                          </span>
                          {ragGenerating ? (
                            <span className="inline-flex items-center gap-1 text-blue-300">
                              <Loader2 size={12} className="animate-spin" /> Generating…
                            </span>
                          ) : null}
                        </div>
                        {ragError ? (
                          <p className="text-amber-200">{ragError}</p>
                        ) : ragAnswer ? (
                          <MarkdownRenderer content={ragAnswer} />
                        ) : ragGenerating ? (
                          <p className="text-slate-400">Reading retrieved passages…</p>
                        ) : null}
                      </div>
                      <CitationsList citations={testResults} hideFilename />
                    </div>
                  )
                ) : null}
              </div>
            </>
          )}
        </section>
      </div>

      <DownloadConfirmModal
        model={confirmEmbedModel}
        action="download"
        storageSummary={storageSummary}
        onConfirm={async (m) => {
          setConfirmEmbedModel(null);
          await downloadModel(m.id);
        }}
        onCancel={() => setConfirmEmbedModel(null)}
      />
    </div>
  );
}
