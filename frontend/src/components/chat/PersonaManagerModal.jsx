import { useRef, useState } from 'react';
import { Download, Pencil, Plus, Trash2, Upload, X } from 'lucide-react';
import { useChat } from '../../hooks/useChat.js';

export default function PersonaManagerModal({ open, onClose }) {
  const {
    customPersonas,
    upsertCustomPersona,
    deleteCustomPersona,
    importPersonasJson,
    exportPersonasJson,
    setActivePersonaId,
  } = useChat();

  const [editingId, setEditingId] = useState(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [systemPrompt, setSystemPrompt] = useState('');
  const [notice, setNotice] = useState(null);
  const fileRef = useRef(null);

  if (!open) return null;

  const resetForm = () => {
    setEditingId(null);
    setName('');
    setDescription('');
    setSystemPrompt('');
  };

  const handleEdit = (p) => {
    setEditingId(p.id);
    setName(p.name);
    setDescription(p.description || '');
    setSystemPrompt(p.systemPrompt);
    setNotice(null);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!name.trim() || !systemPrompt.trim()) {
      setNotice({ type: 'error', text: 'Name and system prompt are required.' });
      return;
    }
    const saved = upsertCustomPersona({ id: editingId, name, description, systemPrompt });
    setActivePersonaId(saved.id);
    setNotice({ type: 'ok', text: `Saved persona "${saved.name}".` });
    resetForm();
  };

  const handleExport = () => {
    const json = exportPersonasJson();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'offline-ai-studio-personas.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImport = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const count = importPersonasJson(text);
      setNotice({ type: 'ok', text: `Imported ${count} persona(s).` });
    } catch (err) {
      setNotice({ type: 'error', text: err.message || 'Invalid JSON file.' });
    } finally {
      event.target.value = '';
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-black/70 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="persona-modal-title"
    >
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-white/10 bg-slate-950 p-5 shadow-2xl">
        <div className="mb-4 flex items-center justify-between">
          <h2 id="persona-modal-title" className="text-base font-semibold text-white">
            Manage custom personas
          </h2>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-1.5 text-xs text-slate-200 hover:bg-white/[0.08]"
            >
              <Upload size={12} /> Import JSON
            </button>
            <input
              ref={fileRef}
              type="file"
              accept="application/json"
              onChange={handleImport}
              className="hidden"
            />
            <button
              type="button"
              onClick={handleExport}
              disabled={!customPersonas.length}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-1.5 text-xs text-slate-200 hover:bg-white/[0.08] disabled:opacity-40"
            >
              <Download size={12} /> Export
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close persona manager"
              className="rounded-lg p-1 text-slate-400 hover:bg-white/10 hover:text-white"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {notice ? (
          <p
            className={`mb-3 rounded-xl border p-2.5 text-xs ${
              notice.type === 'error'
                ? 'border-rose-400/20 bg-rose-500/10 text-rose-200'
                : 'border-emerald-400/20 bg-emerald-500/10 text-emerald-200'
            }`}
          >
            {notice.text}
          </p>
        ) : null}

        <form onSubmit={handleSubmit} className="mb-5 space-y-3 rounded-xl border border-white/8 bg-white/[0.03] p-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Persona name (e.g. Research Analyst)"
              className="rounded-xl border border-white/10 bg-slate-900 px-3 py-2 text-xs text-white outline-none focus:border-blue-400"
            />
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Short description (optional)"
              className="rounded-xl border border-white/10 bg-slate-900 px-3 py-2 text-xs text-white outline-none focus:border-blue-400"
            />
          </div>
          <textarea
            rows={3}
            value={systemPrompt}
            onChange={(e) => setSystemPrompt(e.target.value)}
            placeholder="System instructions for this persona…"
            className="w-full rounded-xl border border-white/10 bg-slate-900 px-3 py-2 text-xs text-white outline-none focus:border-blue-400"
          />
          <div className="flex justify-end gap-2">
            {editingId ? (
              <button
                type="button"
                onClick={resetForm}
                className="rounded-lg border border-white/10 px-3 py-1.5 text-xs text-slate-300"
              >
                Cancel edit
              </button>
            ) : null}
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-blue-600 to-violet-600 px-4 py-1.5 text-xs font-medium text-white hover:from-blue-500 hover:to-violet-500"
            >
              <Plus size={12} /> {editingId ? 'Update persona' : 'Create persona'}
            </button>
          </div>
        </form>

        <div className="space-y-2">
          <h3 className="text-xs font-medium uppercase tracking-wider text-slate-500">
            Your custom personas ({customPersonas.length})
          </h3>
          {customPersonas.length === 0 ? (
            <p className="text-xs text-slate-500">No custom personas yet. Create one above or import JSON.</p>
          ) : (
            customPersonas.map((p) => (
              <div
                key={p.id}
                className="flex items-start justify-between gap-3 rounded-xl border border-white/8 bg-white/[0.02] p-3"
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium text-white">{p.name}</p>
                  <p className="text-xs text-slate-400">{p.description}</p>
                  <p className="mt-1 line-clamp-2 text-[11px] text-slate-500">{p.systemPrompt}</p>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    onClick={() => handleEdit(p)}
                    aria-label={`Edit ${p.name}`}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white"
                  >
                    <Pencil size={13} />
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteCustomPersona(p.id)}
                    aria-label={`Delete ${p.name}`}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-500/20 hover:text-rose-300"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
