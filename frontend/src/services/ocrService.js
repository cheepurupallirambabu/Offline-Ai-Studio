/**
 * Client-side OCR service powered by tesseract.js running in a Web Worker.
 */
export async function runOcrOnImage(file, { language = 'eng', onProgress, signal } = {}) {
  const { createWorker } = await import('tesseract.js');
  const worker = await createWorker(language, 1, {
    logger: (m) => {
      if (signal?.aborted) return;
      onProgress?.({
        status: m.status || 'Recognizing…',
        progress: typeof m.progress === 'number' ? m.progress : null,
      });
    },
  });

  const abortHandler = () => {
    worker.terminate().catch(() => undefined);
  };
  signal?.addEventListener('abort', abortHandler, { once: true });

  try {
    if (signal?.aborted) throw new DOMException('OCR cancelled', 'AbortError');
    const result = await worker.recognize(file);
    return {
      text: (result?.data?.text || '').trim(),
      confidence: typeof result?.data?.confidence === 'number' ? Math.round(result.data.confidence) : null,
    };
  } finally {
    signal?.removeEventListener('abort', abortHandler);
    await worker.terminate().catch(() => undefined);
  }
}
