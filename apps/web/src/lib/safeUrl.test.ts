import { describe, expect, it } from 'vitest';
import { safeHttpUrl } from './safeUrl';

describe('safeHttpUrl', () => {
  it('acepta http(s) y rechaza el resto', () => {
    expect(safeHttpUrl('https://www.vatican.va/x?y=1')).toBe('https://www.vatican.va/x?y=1');
    for (const u of ['javascript:alert(1)', ' javascript:alert(1)', 'JaVaScRiPt:alert(1)', 'java\nscript:alert(1)', 'data:text/html,<script>', 'vbscript:x', 'blob:https://a/1', '//evil.com', '/relativa', 'https://u:p@x.com', 'https://x.com/\u0000', '', undefined, 5])
      expect(safeHttpUrl(u), String(u)).toBeNull();
  });
});
