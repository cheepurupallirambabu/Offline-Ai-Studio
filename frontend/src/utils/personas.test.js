import { describe, expect, it } from 'vitest';
import {
  BUILT_IN_PERSONAS,
  clampGenerationParams,
  CODE_ASSISTANT_ACTIONS,
  getTierGenerationLimits,
  parseImportedPersonas,
} from './personas.js';

describe('personas and generation controls', () => {
  it('provides all 6 required built-in personas', () => {
    const names = BUILT_IN_PERSONAS.map((p) => p.name);
    expect(names).toEqual([
      'General',
      'Tutor',
      'Coder',
      'Summarizer',
      'Translator',
      'Interview Coach',
    ]);
  });

  it('builds explain, debug, and comment prompts for code assistant mode', () => {
    expect(CODE_ASSISTANT_ACTIONS.map((a) => a.id)).toEqual(['explain', 'debug', 'comment']);
    expect(CODE_ASSISTANT_ACTIONS[0].buildPrompt('const x = 1;')).toContain('const x = 1;');
  });

  it('clamps generation controls strictly to hardware-tier limits', () => {
    const lowLimits = getTierGenerationLimits({ tier: 'low', isMobile: true });
    expect(lowLimits.maxContextLength).toBe(2048);
    expect(lowLimits.maxOutputTokens).toBe(512);

    const clamped = clampGenerationParams(
      { temperature: 5, topP: 0, maxTokens: 9999, contextLength: 32768 },
      lowLimits,
    );
    expect(clamped).toEqual({
      temperature: 2,
      topP: 0.05,
      maxTokens: 512,
      contextLength: 2048,
    });
  });

  it('validates imported custom persona JSON', () => {
    const imported = parseImportedPersonas(
      JSON.stringify([{ id: 'p1', name: 'Reviewer', systemPrompt: 'Review clearly.' }]),
    );
    expect(imported).toHaveLength(1);
    expect(imported[0].builtIn).toBe(false);
    expect(() => parseImportedPersonas(JSON.stringify([{ name: 'Bad' }]))).toThrow();
  });
});
