import {describe, expect, it} from 'vitest';

import {errorMessage} from '@/lib/errors';

describe('errorMessage', () => {
  it('reads Error messages, strings and error-like objects', () => {
    expect(errorMessage(new Error('boom'))).toBe('boom');
    expect(errorMessage('  plain  ')).toBe('plain');
    expect(errorMessage({message: 'from object'})).toBe('from object');
    expect(errorMessage({error: 'invalid_token'})).toBe('invalid_token');
    expect(errorMessage({details: 'only details'})).toBe('only details');
    expect(errorMessage(42)).toBe('42');
  });

  it('falls back when nothing readable is there', () => {
    expect(errorMessage(new Error(''), '실패')).toBe('실패');
    expect(errorMessage({code: 1}, '실패')).toBe('실패');
    expect(errorMessage(null)).toBe('Unknown error');
  });
});
