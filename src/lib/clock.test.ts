import {describe, expect, it} from 'vitest';

import {defaultFormatClock} from '@/lib/clock';

describe('defaultFormatClock', () => {
  it('shows hours and minutes', () => {
    const text = defaultFormatClock(new Date(2026, 11, 7, 9, 5, 30));
    expect(text).toMatch(/0?9\D+05/);
    expect(text).not.toMatch(/30/);
  });
});
