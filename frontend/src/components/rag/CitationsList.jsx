import { BookOpen } from 'lucide-react';

export default function CitationsList({ citations = [], hideFilename = false }) {
  if (!citations.length) return null;

  return (
    <details className="mt-3 rounded-xl border border-blue-400/15 bg-blue-500/[0.05] px-3 py-2 text-xs">
      <summary className="flex cursor-pointer select-none items-center gap-1.5 text-[11px] font-medium text-blue-200">
        <BookOpen size={12} />
        Sources ({citations.length}) · {citations[0].mode === 'vector' ? 'Vector search' : 'Keyword search'}
      </summary>
      <div className="mt-2 space-y-2">
        {citations.map((c, idx) => (
          <div
            key={c.chunkId || `${c.filename}-${idx}`}
            className="rounded-lg border border-white/8 bg-[var(--bg-surface)] p-2.5 text-[11px]"
          >
            <div className="mb-1 flex flex-wrap items-center justify-between gap-2 text-slate-300">
              <span className="font-medium text-white">
                {hideFilename ? (
                  <>
                    [{idx + 1}] <span className="text-slate-400">Page {c.page}</span>
                  </>
                ) : (
                  <>
                    [{idx + 1}] {c.filename} <span className="text-slate-400">· Page {c.page}</span>
                  </>
                )}
              </span>
              <span className="font-mono text-[10px] text-emerald-300">
                score {c.score}
              </span>
            </div>
            <p className="leading-relaxed text-slate-400">{c.snippet || c.content}</p>
          </div>
        ))}
      </div>
    </details>
  );
}
