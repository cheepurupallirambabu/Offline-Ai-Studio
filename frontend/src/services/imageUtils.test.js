import { describe, expect, it } from 'vitest';
import { NEGATIVE_PROMPT_PRESETS, STYLE_PRESETS, validateImageFile } from './imageUtils.js';
import { buildTxt2ImgWorkflow } from '../../../backend/services/comfyService.js';

describe('vision, image utils & ComfyUI workflow', () => {
  it('validates allowed image types and max size', () => {
    expect(validateImageFile({ type: 'image/png', size: 1024 }).valid).toBe(true);
    expect(validateImageFile({ type: 'image/webp', size: 1024 }).valid).toBe(true);
    expect(validateImageFile({ type: 'image/svg+xml', size: 1024 }).valid).toBe(false);
    expect(validateImageFile({ type: 'image/jpeg', size: 12 * 1024 * 1024 }).valid).toBe(false);
  });

  it('builds a valid ComfyUI txt2img workflow graph', () => {
    const wf = buildTxt2ImgWorkflow({
      prompt: 'A quiet mountain cabin at dusk',
      negativePrompt: 'blurry',
      steps: 25,
      cfg: 6.5,
      width: 768,
      height: 512,
      seed: 12345,
      checkpoint: 'sd_xl_base_1.0.safetensors',
    });
    expect(wf['3'].inputs.seed).toBe(12345);
    expect(wf['4'].inputs.ckpt_name).toBe('sd_xl_base_1.0.safetensors');
    expect(wf['5'].inputs.width).toBe(768);
    expect(wf['6'].inputs.text).toContain('mountain cabin');
  });

  it('exposes style and negative prompt presets', () => {
    expect(STYLE_PRESETS.length).toBeGreaterThanOrEqual(4);
    expect(NEGATIVE_PROMPT_PRESETS.length).toBeGreaterThanOrEqual(3);
  });
});
