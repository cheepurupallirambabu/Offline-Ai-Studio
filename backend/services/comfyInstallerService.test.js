import { describe, expect, it } from 'vitest';
import {
  COMFY_INSTALL_CATALOG,
  downloadCatalogItem,
  getCatalogItem,
} from './comfyInstallerService.js';

describe('comfyInstallerService allowlist', () => {
  it('contains verified ComfyUI portable builds and Stable Diffusion checkpoints', () => {
    const comfy = COMFY_INSTALL_CATALOG.filter((i) => i.kind === 'comfyui');
    const ckpts = COMFY_INSTALL_CATALOG.filter((i) => i.kind === 'checkpoint');
    expect(comfy.length).toBeGreaterThanOrEqual(3);
    expect(ckpts.length).toBeGreaterThanOrEqual(3);
    expect(getCatalogItem('dreamshaper-8').recommended).toBe(true);
    expect(getCatalogItem('comfy-nvidia-cu126').recommended).toBe(true);
  });

  it('rejects unknown or arbitrary SSRF download IDs strictly', async () => {
    expect(getCatalogItem('https://evil.example/payload.exe')).toBeNull();
    await expect(downloadCatalogItem('https://evil.example/payload.exe')).rejects.toThrow(
      /disallowed/i,
    );
  });
});
