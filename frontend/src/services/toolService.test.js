import { describe, expect, it } from 'vitest';
import {
  convertUnits,
  executeBuiltInTool,
  safeCalculate,
} from './toolService.js';

describe('toolService sandbox', () => {
  it('evaluates arithmetic safely and blocks arbitrary code injection', () => {
    expect(safeCalculate('(125 * 8) / 4 + 2^3')).toBe(258);
    expect(() => safeCalculate('process.exit(1)')).toThrow();
    expect(() => safeCalculate('1 / 0')).toThrow(/zero/i);
  });

  it('converts length, mass, data, and temperature units', () => {
    expect(convertUnits({ value: 100, from: 'c', to: 'f' }).result).toBe(212);
    expect(convertUnits({ value: 1, from: 'gb', to: 'mb' }).result).toBe(1024);
    expect(() => convertUnits({ value: 1, from: 'km', to: 'kg' })).toThrow();
  });

  it('requires explicit confirmation before running file search tool', async () => {
    await expect(
      executeBuiltInTool('approved_folder_search', { query: 'secret' }, { confirmed: false }),
    ).rejects.toThrow(/confirmation/i);
  });

  it('executes safe non-file tools directly', async () => {
    const dt = await executeBuiltInTool('datetime');
    expect(dt.iso).toBeTruthy();
    const stats = await executeBuiltInTool('summarize_text', { text: 'one two three four' });
    expect(stats.words).toBe(4);
  });
});
