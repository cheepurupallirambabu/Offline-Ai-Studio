# Offline AI Studio

A multi-device, offline-capable generative AI platform for **Windows computers (Ollama)** and **Android phones (WebLLM + WebGPU)**, with optional authenticated LAN and private remote (Tailscale) connectivity.

- **Zero paid APIs** · **No mandatory cloud services** · **No mock AI responses**
- **Frontend:** React 19 (JSX), Vite 7, Tailwind CSS v4, React Router DOM, Lucide React, `vite-plugin-pwa`
- **Backend:** Node.js 22+ (ES Modules), Express 5, built-in `node:sqlite` (with FTS5)

---

## Features

| Area | Windows (Desktop) | Android (Mobile) |
| --- | --- | --- |
| **LLM Inference** | Ollama (default `qwen3:8b`) | WebLLM + WebGPU (starter `Qwen2.5-0.5B-Instruct-q4f16_1-MLC`) |
| **Streaming Chat** | Real-time NDJSON streaming, stop, regenerate, edit, Thinking mode toggle, Markdown/GFM, KaTeX, code highlighting | On-device WebGPU streaming with context trimming |
| **Model Management** | Curated catalog across 5 categories, compatibility badges, confirmed pull/update/delete, live benchmark, side-by-side compare | Verified `@mlc-ai/web-llm@0.2.89` IDs, cache check/delete, sequential compare |
| **History & Backup** | SQLite + FTS5 full-text search, folders, tags, pins, stars, guest chat, auto-delete, TXT/JSON/MD/PDF export, AES-GCM encrypted backup | Dexie IndexedDB mirror/primary |
| **Document Studio** | Node: PDFKit, docx, PptxGenJS, ExcelJS + 6 AI tools | Browser: jsPDF, docx, PptxGenJS, SheetJS + 6 AI tools |
| **Local RAG / KB** | SQLite Float32 cosine vector store (Ollama `nomic-embed-text`) + honest keyword-only mode, citations, "not found" grounding | Dexie IndexedDB storage + keyword retrieval |
| **Voice** | Optional local `whisper.cpp` STT + `Piper` TTS (with SpeechSynthesis fallback) | MediaRecorder + SpeechSynthesis (flags online vs offline voices) |
| **Vision & OCR** | Ollama vision models (`llava:7b`, `llama3.2-vision:11b`) + `tesseract.js` Web Worker OCR | `tesseract.js` Web Worker OCR; clear notice for vision |
| **Image Generation** | Local ComfyUI txt2img + IndexedDB gallery + seed re-gen | Clear compatibility notice until WebGPU diffusion is supported |
| **Security & Privacy** | Security headers, rate limiting, PBKDF2 App Lock + WebAuthn, Strict Offline Mode, secure wipe | Same + Web Crypto AES-GCM 256 |
| **Connectivity** | Opt-in LAN Host Mode (off by default), QR one-time token pairing, device revocation, E2E encrypted sync | Independent on-device mode or paired LAN client |
| **Agents & Plugins** | Sandboxed built-in tools (no `eval`/shell), confirmation gate for approved folder search, workflows, manifest v1 plugins | Same |

---

## Requirements

- **Node.js 22+** (uses native `node:sqlite` and `--env-file-if-exists=.env`)
- **Windows / Desktop:** [Ollama](https://ollama.com/) installed locally
- **Android:** Up-to-date Chrome/Edge with **WebGPU** enabled over a secure context (`https://` or `localhost`)
- *(Optional)* [ComfyUI](https://github.com/comfyanonymous/ComfyUI) for desktop image generation
- *(Optional)* `whisper.cpp` and `Piper` binaries for offline desktop voice

---

## Setup

```powershell
npm install
Copy-Item .env.example .env
npm run dev
```

- Frontend dev server: `http://localhost:5173`
- Express API backend: `http://127.0.0.1:3001`

### Production Build & Offline PWA

```powershell
npm run build
$env:NODE_ENV='production'
npm run server
```

Open `http://127.0.0.1:3001`. The service worker (`dist/sw.js`) caches the offline app shell and KaTeX fonts while leaving `/api/` strictly `NetworkOnly` and caching the 6.1 MB WebLLM runtime on demand.

> **Important:** Service-worker caching does **not** store LLM model weights. Offline AI depends on Ollama disk storage (desktop) or browser Cache/IndexedDB persistence (mobile — request persistent storage on `/device`).

---

## Model Downloads

### Desktop (Ollama)
```powershell
ollama pull qwen3:8b            # Default desktop chat model (~5.2 GB)
ollama pull qwen3:4b            # Smaller laptop / 8 GB RAM option (~2.6 GB)
ollama pull nomic-embed-text    # Local RAG embeddings (~274 MB)
ollama pull llava:7b            # Vision chat model (~4.7 GB)
```

### Mobile (WebLLM — verified against `@mlc-ai/web-llm@0.2.89`)
Downloaded inside the **Models** page only after explicit size confirmation:
- `Qwen2.5-0.5B-Instruct-q4f16_1-MLC` (~945 MB VRAM est. — recommended starter for 4 GB Android)
- `Llama-3.2-1B-Instruct-q4f16_1-MLC` (~879 MB VRAM est.)
- `Qwen2.5-1.5B-Instruct-q4f16_1-MLC` (~1.6 GB VRAM est. — mid-tier Android)
- `Qwen2.5-3B-Instruct-q4f16_1-MLC` (~2.5 GB VRAM est. — high-tier WebGPU)
- `snowflake-arctic-embed-s-q0f32-MLC-b4` (~239 MB VRAM est. — embeddings)

---

## Environment Variables (`.env`)

| Variable | Default | Purpose |
| --- | --- | --- |
| `PORT` | `3001` | Express backend port |
| `OLLAMA_HOST` | `http://127.0.0.1:11434` | Local Ollama host (keep loopback-only!) |
| `SQLITE_DB_PATH` | `./data/offline-ai-studio.db` | Path to local SQLite database |
| `ENABLE_LAN_HOST` | `false` | Set `true` **only** to allow paired LAN/Tailscale clients |
| `CORS_ORIGINS` | *(empty)* | Comma-separated extra allowed origins |
| `COMFYUI_HOST` | `http://127.0.0.1:8188` | Local ComfyUI server |
| `COMFYUI_CHECKPOINT` | *(auto-detect)* | Default Stable Diffusion checkpoint filename |
| `WHISPER_CPP_BIN` | *(empty)* | Path to local `whisper.cpp` executable |
| `WHISPER_MODEL_PATH` | *(empty)* | Path to Whisper `.bin` model file |
| `PIPER_BIN` | *(empty)* | Path to local `piper` executable |
| `PIPER_MODEL_PATH` | *(empty)* | Path to Piper `.onnx` voice model |
| `APPROVED_SEARCH_FOLDER` | *(empty)* | Single sandboxed directory allowed for `approved_folder_search` |

---

## LAN Host Mode & QR Pairing

**Off by default.** Never expose Ollama (`11434`) or ComfyUI (`8188`) directly to your Wi-Fi or the internet.

1. Keep Ollama and ComfyUI bound to `127.0.0.1`.
2. In `.env`, set `ENABLE_LAN_HOST=true` and restart `npm run server`.
3. On your Windows PC, open **Privacy → LAN Host Mode** and click **Generate QR Token**.
4. On your phone (same Wi-Fi), enter your PC's LAN URL (e.g. `http://192.168.1.42:3001`) and the single-use token (5-minute expiry).
5. The PC issues a unique Bearer token and stores only its SHA-256 hash. Unauthenticated remote requests receive HTTP `401`.
6. Click **Revoke** anytime to immediately block a paired device.

---

## Remote Access via Tailscale (Recommended)

1. Install [Tailscale](https://tailscale.com/) on both your Windows PC and Android phone and sign in to the same private tailnet.
2. Keep `ENABLE_LAN_HOST=true` in `.env` on the PC — do **not** open router ports or expose Ollama/ComfyUI publicly.
3. On the PC, find your Tailscale `100.x.y.z` IP (automatically detected on `/privacy` under **Detected private addresses**).
4. Pair the phone using `http://100.x.y.z:3001` and a one-time pairing token from the PC.
5. Traffic flows over Tailscale's WireGuard-encrypted tunnel with Bearer authentication enforced on the Express API.

---

## Scripts

```powershell
npm run dev      # Run Express API + Vite client concurrently
npm test         # Run Vitest unit test suite (15 files, 60 tests)
npm run lint     # Run ESLint (0 errors, 0 warnings)
npm run build    # Build production bundle + PWA service worker
npm run server   # Start production Express API server
```

---

## Keyboard Shortcuts

- `Ctrl+K` / `Cmd+K` — Open Command Palette
- `Ctrl+Shift+N` — Start a new chat
- `Enter` / `Shift+Enter` — Send message / newline
- `Esc` — Close Command Palette

---

## Known Limitations

- Node 22 prints `ExperimentalWarning: SQLite is an experimental feature` on server startup when using built-in `node:sqlite`.
- Desktop RAG uses Float32 embedding blobs with pure-JS cosine ranking (avoids `sqlite-vec` native DLL compilation issues on Windows).
- Built-in PDF export fonts (`pdfkit`/`jsPDF`) use Helvetica (Latin/ASCII); Devanagari/non-Latin PDF export needs an embedded Unicode TTF font.
- Mobile WebGPU requires a secure context (`https://` or `localhost`); plain LAN HTTP disables WebGPU on Android.
- On-device image generation is not supported on mobile browsers.
- `npm audit` reports transitive advisories inside dev/document libraries (`vite-plugin-pwa`, `exceljs`, `xlsx`); we never parse untrusted external `.xlsx` files.
