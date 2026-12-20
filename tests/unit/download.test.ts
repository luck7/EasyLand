import { describe, expect, it, vi } from 'vitest';
import { downloadDataUrl } from '../../src/utils/download';

describe('downloadDataUrl', () => {
  it('creates an anchor and clicks it without throwing (jsdom)', () => {
    const created: HTMLAnchorElement[] = [];
    const orig = document.createElement.bind(document);
    vi.spyOn(document, 'createElement').mockImplementation((tag: string) => {
      const el = orig(tag);
      if (tag === 'a') created.push(el as HTMLAnchorElement);
      return el;
    });
    try {
      expect(() => downloadDataUrl('data:text/plain;base64,aGk=', '报告.png')).not.toThrow();
      expect(created).toHaveLength(1);
      expect(created[0]!.getAttribute('download')).toBe('报告.png');
      expect(created[0]!.href).toContain('data:text/plain');
    } finally {
      vi.restoreAllMocks();
    }
  });
});
