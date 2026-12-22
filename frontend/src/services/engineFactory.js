import { OllamaEngine } from './ollamaEngine.js';
import { WebLLMEngine } from './webLLMEngine.js';
import { LANEngine } from './lanEngine.js';

export const ENGINE_METADATA = {
  ollama: {
    id: 'ollama',
    label: 'Ollama (computer host)',
    description: 'Runs local models through the Express backend on localhost.',
  },
  webllm: {
    id: 'webllm',
    label: 'WebLLM (on-device)',
    description: 'Runs quantized models directly inside the browser using WebGPU.',
  },
  lan: {
    id: 'lan',
    label: 'LAN host (paired PC)',
    description: 'Connects securely to a paired computer running Ollama over Wi-Fi or Tailscale.',
  },
};

export function createEngine(type, options = {}) {
  if (type === 'ollama') return new OllamaEngine(options.baseUrl);
  if (type === 'webllm') return new WebLLMEngine();
  if (type === 'lan') {
    const cfg = options.hostUrl && options.token
      ? { url: options.hostUrl, token: options.token }
      : undefined;
    return new LANEngine(cfg);
  }
  throw new Error(`Unsupported or unavailable engine type: ${type}`);
}
