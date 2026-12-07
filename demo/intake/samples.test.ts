import {statSync} from 'node:fs';
import {join} from 'node:path';

import {describe, expect, it} from 'vitest';

import {sampleUrl} from '~/intake/demo-samples';
import {classifyFile} from '~/intake/ingest';
import {DEMO_SAMPLES} from '~/intake/samples';

const SAMPLES_DIR = join(__dirname, '..', '..', 'public', 'samples');

describe('demo samples', () => {
  it.each(DEMO_SAMPLES.map(set => [set.id, set] as const))(
    '%s lists files that exist with the stated size',
    (_id, set) => {
      const bytes = set.files.reduce(
        (sum, path) => sum + statSync(join(SAMPLES_DIR, path)).size,
        0
      );
      expect(bytes).toBe(set.bytes);
    }
  );

  it.each(DEMO_SAMPLES.map(set => [set.id, set] as const))(
    '%s holds only files the app opens, with at least one document',
    (_id, set) => {
      const kinds = set.files.map(path => classifyFile(path));
      expect(kinds).not.toContain('unknown');
      expect(kinds).toContain('document');
    }
  );

  it('has unique ids', () => {
    const ids = DEMO_SAMPLES.map(set => set.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('encodes spaces in sample URLs', () => {
    expect(sampleUrl('tour/Markdown Tour.md')).toBe('/samples/tour/Markdown%20Tour.md');
  });
});
