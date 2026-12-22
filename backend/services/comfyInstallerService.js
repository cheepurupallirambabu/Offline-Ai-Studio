import fs from 'node:fs';
import path from 'node:path';
import { Readable } from 'node:stream';
import { spawn } from 'node:child_process';

/**
 * Verified allowlist of official ComfyUI Windows Portable builds & Stable Diffusion checkpoints.
 * Download endpoints accept ONLY an allowlisted `id` — never arbitrary client URLs (prevents SSRF).
 */
export const COMFY_INSTALL_CATALOG = [
  {
    id: 'comfy-nvidia-cu126',
    kind: 'comfyui',
    name: 'ComfyUI Portable (NVIDIA CUDA 12.6)',
    description: 'Recommended official Windows portable bundle for RTX 30/40/50 GPUs.',
    filename: 'ComfyUI_windows_portable_nvidia_cu126.7z',
    sizeBytes: 1953 * 1024 * 1024,
    sizeLabel: '~1.95 GB',
    vramHint: 'Recommended for NVIDIA GPUs',
    url: 'https://github.com/Comfy-Org/ComfyUI/releases/download/v0.49.0/ComfyUI_windows_portable_nvidia_cu126.7z',
    recommended: true,
    officialPage: 'https://github.com/comfyanonymous/ComfyUI/releases/latest',
  },
  {
    id: 'comfy-nvidia',
    kind: 'comfyui',
    name: 'ComfyUI Portable (NVIDIA Latest)',
    description: 'Standard official NVIDIA portable bundle for Windows.',
    filename: 'ComfyUI_windows_portable_nvidia.7z',
    sizeBytes: 2062 * 1024 * 1024,
    sizeLabel: '~2.06 GB',
    vramHint: 'NVIDIA GPUs',
    url: 'https://github.com/Comfy-Org/ComfyUI/releases/download/v0.49.0/ComfyUI_windows_portable_nvidia.7z',
    officialPage: 'https://github.com/comfyanonymous/ComfyUI/releases/latest',
  },
  {
    id: 'comfy-amd',
    kind: 'comfyui',
    name: 'ComfyUI Portable (AMD)',
    description: 'Official Windows portable bundle for AMD GPUs.',
    filename: 'ComfyUI_windows_portable_amd.7z',
    sizeBytes: 1679 * 1024 * 1024,
    sizeLabel: '~1.68 GB',
    vramHint: 'AMD GPUs',
    url: 'https://github.com/Comfy-Org/ComfyUI/releases/download/v0.49.0/ComfyUI_windows_portable_amd.7z',
    officialPage: 'https://github.com/comfyanonymous/ComfyUI/releases/latest',
  },
  {
    id: 'comfy-intel',
    kind: 'comfyui',
    name: 'ComfyUI Portable (Intel)',
    description: 'Official Windows portable bundle for Intel Arc GPUs.',
    filename: 'ComfyUI_windows_portable_intel.7z',
    sizeBytes: 1494 * 1024 * 1024,
    sizeLabel: '~1.49 GB',
    vramHint: 'Intel Arc GPUs',
    url: 'https://github.com/Comfy-Org/ComfyUI/releases/download/v0.49.0/ComfyUI_windows_portable_intel.7z',
    officialPage: 'https://github.com/comfyanonymous/ComfyUI/releases/latest',
  },
  {
    id: 'dreamshaper-8',
    kind: 'checkpoint',
    name: 'DreamShaper 8 (SD 1.5, Pruned)',
    description: 'Compact high-quality SD 1.5 checkpoint ideal for 4 GB VRAM laptops (RTX 3050).',
    filename: 'DreamShaper_8_pruned.safetensors',
    sizeBytes: 2133 * 1024 * 1024,
    sizeLabel: '~2.13 GB',
    vramHint: '4+ GB VRAM (recommended)',
    minVramGB: 4,
    recommended: true,
    url: 'https://huggingface.co/Lykon/DreamShaper/resolve/main/DreamShaper_8_pruned.safetensors',
    officialPage: 'https://huggingface.co/Lykon/DreamShaper',
  },
  {
    id: 'sd15-pruned',
    kind: 'checkpoint',
    name: 'Stable Diffusion 1.5 (Official EMA-only)',
    description: 'Classic official SD 1.5 base checkpoint for general generation.',
    filename: 'v1-5-pruned-emaonly.safetensors',
    sizeBytes: 4265 * 1024 * 1024,
    sizeLabel: '~4.27 GB',
    vramHint: '4–6 GB VRAM',
    minVramGB: 4,
    url: 'https://huggingface.co/stable-diffusion-v1-5/stable-diffusion-v1-5/resolve/main/v1-5-pruned-emaonly.safetensors',
    officialPage: 'https://huggingface.co/stable-diffusion-v1-5/stable-diffusion-v1-5',
  },
  {
    id: 'sdxl-base',
    kind: 'checkpoint',
    name: 'SDXL Base 1.0 (Official)',
    description: 'High-resolution 1024×1024 model. May be slow or OOM on 4 GB VRAM GPUs.',
    filename: 'sd_xl_base_1.0.safetensors',
    sizeBytes: 6938 * 1024 * 1024,
    sizeLabel: '~6.94 GB',
    vramHint: '8+ GB VRAM recommended',
    minVramGB: 8,
    url: 'https://huggingface.co/stabilityai/stable-diffusion-xl-base-1.0/resolve/main/sd_xl_base_1.0.safetensors',
    officialPage: 'https://huggingface.co/stabilityai/stable-diffusion-xl-base-1.0',
  },
];

export function getCatalogItem(itemId) {
  return COMFY_INSTALL_CATALOG.find((item) => item.id === itemId) || null;
}

export function getInstallRoot() {
  const configured = (process.env.COMFYUI_INSTALL_DIR || './tools/comfyui').trim();
  return path.resolve(process.cwd(), configured);
}

function getTargetDirectory(item, root = getInstallRoot()) {
  if (item.kind === 'comfyui') {
    return path.join(root, 'downloads');
  }
  // If ComfyUI portable is already extracted, place checkpoints straight into its models folder!
  const extractedCkpts = path.join(root, 'ComfyUI_windows_portable', 'ComfyUI', 'models', 'checkpoints');
  if (fs.existsSync(path.join(root, 'ComfyUI_windows_portable', 'ComfyUI'))) {
    return extractedCkpts;
  }
  return path.join(root, 'checkpoints');
}

function findExtractedDir(root = getInstallRoot()) {
  const candidates = [
    path.join(root, 'ComfyUI_windows_portable'),
    root,
  ];
  for (const dir of candidates) {
    if (
      fs.existsSync(path.join(dir, 'run_nvidia_gpu.bat')) ||
      fs.existsSync(path.join(dir, 'run_cpu.bat'))
    ) {
      return dir;
    }
  }
  return null;
}

export function resolveItemPaths(item, root = getInstallRoot()) {
  if (!item) return [];
  if (item.kind === 'comfyui') {
    return [path.join(root, 'downloads', item.filename)];
  }
  return [
    path.join(root, 'ComfyUI_windows_portable', 'ComfyUI', 'models', 'checkpoints', item.filename),
    path.join(root, 'checkpoints', item.filename),
  ];
}

function listInstalledCheckpoints(extractedDir) {
  if (!extractedDir) return [];
  const ckptDir = path.join(extractedDir, 'ComfyUI', 'models', 'checkpoints');
  if (!fs.existsSync(ckptDir)) return [];
  try {
    return fs
      .readdirSync(ckptDir)
      .filter((name) => /\.(safetensors|ckpt|pt|pth)$/i.test(name));
  } catch {
    return [];
  }
}

export function getComfyInstallStatus() {
  const root = getInstallRoot();
  const extractedDir = findExtractedDir(root);
  const canLaunchGpu = Boolean(extractedDir && fs.existsSync(path.join(extractedDir, 'run_nvidia_gpu.bat')));
  const canLaunchCpu = Boolean(extractedDir && fs.existsSync(path.join(extractedDir, 'run_cpu.bat')));
  const checkpointFiles = listInstalledCheckpoints(extractedDir);

  const items = COMFY_INSTALL_CATALOG.map((item) => {
    const existingPath = resolveItemPaths(item, root).find((p) => fs.existsSync(p)) || null;
    let actualSizeBytes = null;
    if (existingPath) {
      try {
        actualSizeBytes = fs.statSync(existingPath).size;
      } catch {
        actualSizeBytes = null;
      }
    }
    return {
      ...item,
      downloaded: Boolean(existingPath),
      localPath: existingPath,
      actualSizeBytes,
      targetDir: getTargetDirectory(item, root),
    };
  });

  return {
    installDir: root,
    extractedDir,
    canLaunchGpu,
    canLaunchCpu,
    checkpointFiles,
    hasCheckpoint: checkpointFiles.length > 0,
    items,
  };
}

export async function downloadCatalogItem(itemId, { onProgress, signal } = {}) {
  const item = getCatalogItem(itemId);
  if (!item) {
    throw new Error(`Unknown or disallowed download item: ${itemId}`);
  }

  const root = getInstallRoot();
  const targetDir = getTargetDirectory(item, root);
  fs.mkdirSync(targetDir, { recursive: true });

  const finalPath = path.join(targetDir, item.filename);
  const partPath = `${finalPath}.part`;

  // Ensure strict containment inside install root.
  if (!path.resolve(finalPath).startsWith(root + path.sep)) {
    throw new Error('Target path escaped configured install directory.');
  }

  onProgress?.({
    itemId: item.id,
    status: `Connecting to ${new URL(item.url).hostname}…`,
    completed: 0,
    total: item.sizeBytes,
    progress: 0,
  });

  const response = await fetch(item.url, {
    redirect: 'follow',
    headers: { 'User-Agent': 'OfflineAIStudio/1.0' },
    signal,
  });

  if (!response.ok || !response.body) {
    throw new Error(`Download failed with HTTP ${response.status}.`);
  }

  const totalBytes = Number(response.headers.get('content-length') || item.sizeBytes || 0);
  let completedBytes = 0;
  let lastEmit = 0;

  const outStream = fs.createWriteStream(partPath);
  const nodeReadable = Readable.fromWeb(response.body);

  const cleanupPart = () => {
    try {
      outStream.destroy();
    } catch {
      // ignore
    }
    try {
      if (fs.existsSync(partPath)) fs.unlinkSync(partPath);
    } catch {
      // ignore
    }
  };

  try {
    for await (const chunk of nodeReadable) {
      if (signal?.aborted) {
        cleanupPart();
        throw new Error('Download cancelled.');
      }
      if (!outStream.write(chunk)) {
        await new Promise((resolve) => outStream.once('drain', resolve));
      }
      completedBytes += chunk.length;
      const now = Date.now();
      if (now - lastEmit >= 200 || completedBytes === totalBytes) {
        lastEmit = now;
        onProgress?.({
          itemId: item.id,
          status: `Downloading ${item.filename}…`,
          completed: completedBytes,
          total: totalBytes,
          progress: totalBytes > 0 ? Math.min(1, completedBytes / totalBytes) : null,
        });
      }
    }

    await new Promise((resolve, reject) => {
      outStream.end((err) => (err ? reject(err) : resolve()));
    });

    fs.renameSync(partPath, finalPath);
    onProgress?.({
      itemId: item.id,
      status: 'Download complete.',
      completed: completedBytes,
      total: completedBytes,
      progress: 1,
      done: true,
      localPath: finalPath,
    });
    return { ok: true, localPath: finalPath, bytes: completedBytes };
  } catch (err) {
    cleanupPart();
    throw err;
  }
}

export function deleteCatalogItem(itemId) {
  const item = getCatalogItem(itemId);
  if (!item) throw new Error(`Unknown item: ${itemId}`);
  const root = getInstallRoot();
  let deleted = false;
  for (const p of resolveItemPaths(item, root)) {
    const resolved = path.resolve(p);
    if (!resolved.startsWith(root + path.sep)) continue;
    if (fs.existsSync(resolved)) {
      fs.unlinkSync(resolved);
      deleted = true;
    }
    const part = `${resolved}.part`;
    if (fs.existsSync(part)) fs.unlinkSync(part);
  }
  return { deleted, itemId };
}

let lastLaunchPid = null;

function isPidAlive(pid) {
  if (!pid || !Number.isInteger(pid)) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

async function isComfyApiReachable() {
  const host = (process.env.COMFYUI_HOST || 'http://127.0.0.1:8188').replace(/\/$/, '');
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 2000);
  try {
    const res = await fetch(`${host}/system_stats`, { signal: controller.signal });
    return res.ok;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

export async function launchComfyPortable({ mode = 'gpu' } = {}) {
  const root = getInstallRoot();
  const extractedDir = findExtractedDir(root);
  if (!extractedDir) {
    throw new Error(
      'Extracted ComfyUI portable folder not found. Extract ComfyUI_windows_portable_*.7z into tools/comfyui/ first.',
    );
  }

  const checkpoints = listInstalledCheckpoints(extractedDir);
  const logPath = path.join(root, 'comfyui.log');

  // Guard against duplicate launches that lock comfyui.db and exhaust 4 GB VRAM.
  if (await isComfyApiReachable()) {
    return {
      launched: false,
      alreadyRunning: true,
      mode,
      pid: isPidAlive(lastLaunchPid) ? lastLaunchPid : null,
      logPath,
      checkpointCount: checkpoints.length,
      hasCheckpoint: checkpoints.length > 0,
    };
  }

  if (isPidAlive(lastLaunchPid)) {
    return {
      launched: false,
      starting: true,
      mode,
      pid: lastLaunchPid,
      logPath,
      checkpointCount: checkpoints.length,
      hasCheckpoint: checkpoints.length > 0,
    };
  }

  const scriptName = mode === 'cpu' ? 'run_cpu.bat' : 'run_nvidia_gpu.bat';
  const scriptPath = path.join(extractedDir, scriptName);
  const embeddedPython = path.join(extractedDir, 'python_embeded', 'python.exe');
  const mainPy = path.join(extractedDir, 'ComfyUI', 'main.py');

  if (!fs.existsSync(scriptPath) && !fs.existsSync(embeddedPython)) {
    throw new Error(`${scriptName} not found inside ${extractedDir}.`);
  }

  fs.mkdirSync(root, { recursive: true });
  const logFd = fs.openSync(logPath, 'a');
  let child;

  try {
    fs.writeSync(logFd, `\n=== Launching ComfyUI (${mode}) at ${new Date().toISOString()} ===\n`);
    if (fs.existsSync(embeddedPython) && fs.existsSync(mainPy)) {
      const args = ['-s', mainPy, '--windows-standalone-build'];
      if (mode === 'cpu') args.push('--cpu');
      child = spawn(embeddedPython, args, {
        cwd: extractedDir,
        detached: true,
        stdio: ['ignore', logFd, logFd],
        windowsHide: true,
      });
    } else {
      child = spawn('cmd.exe', ['/c', scriptPath], {
        cwd: extractedDir,
        detached: true,
        stdio: ['ignore', logFd, logFd],
        windowsHide: true,
      });
    }
    child.unref();
    lastLaunchPid = child.pid || null;
  } finally {
    fs.closeSync(logFd);
  }

  return {
    launched: true,
    mode,
    script: fs.existsSync(embeddedPython) && fs.existsSync(mainPy) ? 'python_embeded/python.exe' : scriptName,
    pid: child.pid || null,
    logPath,
    checkpointCount: checkpoints.length,
    hasCheckpoint: checkpoints.length > 0,
  };
}
