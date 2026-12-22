function getComfyHost() {
  return (process.env.COMFYUI_HOST || 'http://127.0.0.1:8188').replace(/\/$/, '');
}

async function comfyFetch(pathname, options = {}) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), options.timeoutMs || 10000);
  try {
    const opts = { ...options };
    delete opts.timeoutMs;
    return await fetch(`${getComfyHost()}${pathname}`, { ...opts, signal: controller.signal });
  } finally {
    clearTimeout(timeout);
  }
}

export async function getComfyStatus() {
  try {
    const res = await comfyFetch('/system_stats', { timeoutMs: 3000 });
    if (!res.ok) {
      return { running: false, host: getComfyHost(), error: `ComfyUI returned HTTP ${res.status}.` };
    }
    const stats = await res.json().catch(() => ({}));
    let checkpoints = [];
    try {
      const infoRes = await comfyFetch('/object_info/CheckpointLoaderSimple', { timeoutMs: 3000 });
      if (infoRes.ok) {
        const info = await infoRes.json();
        const list = info?.CheckpointLoaderSimple?.input?.required?.ckpt_name?.[0];
        if (Array.isArray(list)) checkpoints = list;
      }
    } catch {
      checkpoints = [];
    }
    const configured = process.env.COMFYUI_CHECKPOINT || null;
    const hasCheckpoint = Boolean(configured || checkpoints.length > 0);
    return {
      running: true,
      host: getComfyHost(),
      devices: stats.devices || [],
      checkpoint: configured || checkpoints[0] || null,
      checkpoints,
      hasCheckpoint,
    };
  } catch {
    return {
      running: false,
      host: getComfyHost(),
      error: 'ComfyUI is not reachable at the configured host.',
    };
  }
}

export function buildTxt2ImgWorkflow({
  prompt,
  negativePrompt = 'blurry, low quality, watermark, text, distorted',
  steps = 20,
  cfg = 7,
  width = 512,
  height = 512,
  seed = 42,
  checkpoint,
}) {
  return {
    3: {
      class_type: 'KSampler',
      inputs: {
        seed: Number(seed),
        steps: Math.max(1, Math.min(80, Number(steps) || 20)),
        cfg: Math.max(1, Math.min(20, Number(cfg) || 7)),
        sampler_name: 'euler',
        scheduler: 'normal',
        denoise: 1,
        model: ['4', 0],
        positive: ['6', 0],
        negative: ['7', 0],
        latent_image: ['5', 0],
      },
    },
    4: {
      class_type: 'CheckpointLoaderSimple',
      inputs: { ckpt_name: checkpoint },
    },
    5: {
      class_type: 'EmptyLatentImage',
      inputs: {
        width: Math.max(256, Math.min(1536, Number(width) || 512)),
        height: Math.max(256, Math.min(1536, Number(height) || 512)),
        batch_size: 1,
      },
    },
    6: {
      class_type: 'CLIPTextEncode',
      inputs: { text: String(prompt || ''), clip: ['4', 1] },
    },
    7: {
      class_type: 'CLIPTextEncode',
      inputs: { text: String(negativePrompt || ''), clip: ['4', 1] },
    },
    8: {
      class_type: 'VAEDecode',
      inputs: { samples: ['3', 0], vae: ['4', 2] },
    },
    9: {
      class_type: 'SaveImage',
      inputs: { filename_prefix: 'offline_ai_studio', images: ['8', 0] },
    },
  };
}

export async function queueAndWaitComfyImage(params, { signal } = {}) {
  const status = await getComfyStatus();
  if (!status.running) {
    throw new Error(status.error || 'ComfyUI is not reachable.');
  }

  let checkpoint = params.checkpoint || process.env.COMFYUI_CHECKPOINT || '';
  if (!checkpoint) {
    const infoRes = await comfyFetch('/object_info/CheckpointLoaderSimple');
    if (infoRes.ok) {
      const info = await infoRes.json();
      const list = info?.CheckpointLoaderSimple?.input?.required?.ckpt_name?.[0];
      if (Array.isArray(list) && list.length > 0) checkpoint = list[0];
    }
  }
  if (!checkpoint) {
    throw new Error(
      'No Stable Diffusion checkpoint found in ComfyUI. Place a checkpoint in ComfyUI/models/checkpoints or set COMFYUI_CHECKPOINT in .env.',
    );
  }

  const seed = Number.isFinite(Number(params.seed)) && Number(params.seed) >= 0
    ? Math.floor(Number(params.seed))
    : Math.floor(Math.random() * 2147483647);

  const workflow = buildTxt2ImgWorkflow({ ...params, seed, checkpoint });
  const queueRes = await comfyFetch('/prompt', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ prompt: workflow }),
    timeoutMs: 15000,
  });
  if (!queueRes.ok) {
    const errText = await queueRes.text().catch(() => '');
    throw new Error(`ComfyUI rejected workflow: ${errText || queueRes.status}`);
  }
  const { prompt_id: promptId } = await queueRes.json();

  // Poll history up to 180s for completion or abort.
  const deadline = Date.now() + 180000;
  while (Date.now() < deadline) {
    if (signal?.aborted) {
      await interruptComfy().catch(() => undefined);
      throw new Error('Generation cancelled.');
    }
    await new Promise((r) => setTimeout(r, 1500));
    const histRes = await comfyFetch(`/history/${encodeURIComponent(promptId)}`, { timeoutMs: 5000 });
    if (!histRes.ok) continue;
    const hist = await histRes.json();
    const outputs = hist?.[promptId]?.outputs;
    const images = outputs?.['9']?.images;
    if (Array.isArray(images) && images.length > 0) {
      const img = images[0];
      const viewUrl = `/view?filename=${encodeURIComponent(img.filename)}&subfolder=${encodeURIComponent(
        img.subfolder || '',
      )}&type=${encodeURIComponent(img.type || 'output')}`;
      const imgRes = await comfyFetch(viewUrl, { timeoutMs: 30000 });
      if (!imgRes.ok) throw new Error('Failed to fetch generated image from ComfyUI.');
      const buf = Buffer.from(await imgRes.arrayBuffer());
      return {
        imageDataUrl: `data:image/png;base64,${buf.toString('base64')}`,
        seed,
        checkpoint,
        promptId,
      };
    }
  }
  throw new Error('ComfyUI generation timed out after 180 seconds.');
}

export async function interruptComfy() {
  const res = await comfyFetch('/interrupt', { method: 'POST', timeoutMs: 5000 });
  return { interrupted: res.ok };
}
