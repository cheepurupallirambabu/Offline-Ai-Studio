export const ALLOWED_IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp'];
export const MAX_IMAGE_BYTES = 10 * 1024 * 1024; // 10 MB

export const STYLE_PRESETS = [
  { id: 'none', label: 'Default', suffix: '' },
  { id: 'photo', label: 'Photorealistic', suffix: ', ultra detailed photography, natural lighting, sharp focus' },
  { id: 'digital-art', label: 'Digital Art', suffix: ', concept art, vibrant colors, crisp illustration' },
  { id: 'minimal', label: 'Minimalist', suffix: ', clean minimalist vector style, balanced composition' },
  { id: 'isometric', label: 'Isometric 3D', suffix: ', isometric 3D render, soft studio lighting, sleek details' },
];

export const NEGATIVE_PROMPT_PRESETS = [
  { id: 'clean', label: 'Standard Clean', text: 'blurry, low quality, watermark, text, distorted, deformed' },
  { id: 'photo', label: 'Photo Artifacts', text: 'cartoon, painting, oversaturated, grainy, out of focus, artifacts' },
  { id: 'minimal', label: 'Minimal', text: 'clutter, noisy background, low resolution, jpeg artifacts' },
];

export function validateImageFile(file) {
  if (!file || !ALLOWED_IMAGE_TYPES.includes(file.type)) {
    return { valid: false, error: 'Only PNG, JPEG, or WebP images are supported.' };
  }
  if (file.size > MAX_IMAGE_BYTES) {
    return { valid: false, error: 'Image must be smaller than 10 MB.' };
  }
  return { valid: true };
}

/**
 * Resize and compress an image file client-side before sending to a vision model.
 */
export async function resizeImageToDataUrl(file, { maxSide = 1024, quality = 0.85 } = {}) {
  const check = validateImageFile(file);
  if (!check.valid) throw new Error(check.error);

  const bitmap = await createImageBitmap(file);
  try {
    const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
    const w = Math.max(1, Math.round(bitmap.width * scale));
    const h = Math.max(1, Math.round(bitmap.height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(bitmap, 0, 0, w, h);
    return canvas.toDataURL('image/jpeg', quality);
  } finally {
    bitmap.close?.();
  }
}

export async function getComfyStatus() {
  try {
    const res = await fetch('/api/comfy/status');
    return await res.json();
  } catch {
    return { running: false, error: 'Backend server unreachable.' };
  }
}

export async function generateComfyImage(payload, { signal } = {}) {
  const res = await fetch('/api/comfy/generate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    signal,
    body: JSON.stringify(payload),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Image generation failed (${res.status}).`);
  }
  return data;
}

export async function interruptComfyImage() {
  await fetch('/api/comfy/interrupt', { method: 'POST' }).catch(() => undefined);
}
