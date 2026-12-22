import { describe, expect, it } from 'vitest';
import { mergeConversationsWithStrategy } from './syncService.js';

describe('syncService conflict resolution', () => {
  const local = [
    { id: 'c1', title: 'Local Older', updatedAt: '2026-12-20T10:00:00Z', messages: [{ id: '1', content: 'old' }] },
  ];
  const remote = [
    { id: 'c1', title: 'Remote Newer', updatedAt: '2026-12-20T11:00:00Z', messages: [{ id: '1', content: 'new' }, { id: '2', content: 'more' }] },
    { id: 'c2', title: 'Remote Only', updatedAt: '2026-12-20T09:00:00Z', messages: [] },
  ];

  it('resolves conflicts with last-write-wins by updatedAt timestamp', () => {
    const merged = mergeConversationsWithStrategy(local, remote, 'last-write-wins');
    expect(merged.conflicts).toBe(1);
    expect(merged.conversations).toHaveLength(2);
    expect(merged.conversations.find((c) => c.id === 'c1').title).toBe('Remote Newer');
  });

  it('preserves both conflicting conversations under keep-both strategy', () => {
    const merged = mergeConversationsWithStrategy(local, remote, 'keep-both');
    expect(merged.conflicts).toBe(1);
    expect(merged.conversations).toHaveLength(3);
    expect(merged.conversations.some((c) => c.title.includes('(synced copy)'))).toBe(true);
  });
});
