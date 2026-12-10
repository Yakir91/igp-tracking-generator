import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { DICT } from '../../src/i18n-dict';

/** Every text the code passes to t() or tj() has its English and German, with the same placeholders. */
function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    if (statSync(p).isDirectory()) return sources(p);
    return /\.tsx?$/.test(f) && !/\.test\./.test(f) && !/i18n/.test(f) ? [p] : [];
  });
}
const used = new Set<string>();
for (const f of sources(join(__dirname, '../../src'))) {
  const s = readFileSync(f, 'utf8');
  for (const m of s.matchAll(/(?:I\.t|tj)\('((?:[^'\\]|\\.)*)'/g)) used.add(m[1].replace(/\\'/g, "'"));
}
const ph = (s: string) => (s.match(/\{\d+\}/g) || []).sort().join();

describe('translations', () => {
  it('finds the texts in the code', () => expect(used.size).toBeGreaterThan(300));
  for (const he of used) {
    if (!/[֐-׿]/.test(he)) continue;
    it(he.slice(0, 60), () => {
      expect(DICT[he], 'missing translation').toBeDefined();
      expect(ph(DICT[he][0])).toBe(ph(he));
      expect(ph(DICT[he][1])).toBe(ph(he));
    });
  }
});
