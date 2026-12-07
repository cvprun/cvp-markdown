import {describe, expect, it} from 'vitest';

import {appendSnippet} from '~/screens/snippets';

describe('appendSnippet', () => {
  it('starts an empty document with the snippet', () => {
    expect(appendSnippet('', '$x$')).toBe('$x$\n');
    expect(appendSnippet('\n\n', '$x$')).toBe('$x$\n');
  });

  it('adds the snippet as a new block after one blank line', () => {
    expect(appendSnippet('# A\n\n\n', ':badge[a|b|blue]')).toBe(
      '# A\n\n:badge[a|b|blue]\n'
    );
  });
});
