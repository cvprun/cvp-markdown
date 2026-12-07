import {describe, expect, it} from 'vitest';

import {
  resolveLanguage,
  tokenizeCode,
  tokenizeMarkdownLine,
} from '@/lib/markdown-highlight';

function kindsOf(code: string, lang: string) {
  return tokenizeCode(code, lang).map(token => [token.kind, token.text]);
}

describe('resolveLanguage', () => {
  it('resolves aliases', () => {
    expect(resolveLanguage('tsx')).toBe('javascript');
    expect(resolveLanguage('py')).toBe('python');
    expect(resolveLanguage('plpgsql')).toBe('sql');
    expect(resolveLanguage('unknown-lang')).toBeNull();
  });
});

describe('tokenizeCode', () => {
  it('tokenizes typescript keywords, strings and comments', () => {
    const tokens = kindsOf("const a = 'x'; // note", 'ts');
    expect(tokens).toContainEqual(['keyword', 'const']);
    expect(tokens).toContainEqual(['string', "'x'"]);
    expect(tokens).toContainEqual(['comment', '// note']);
  });

  it('tokenizes numbers and function calls', () => {
    const tokens = kindsOf('foo(42)', 'js');
    expect(tokens).toContainEqual(['function', 'foo']);
    expect(tokens).toContainEqual(['number', '42']);
  });

  it('handles case-insensitive sql keywords', () => {
    const tokens = kindsOf('SELECT id FROM users;', 'sql');
    expect(tokens).toContainEqual(['keyword', 'SELECT']);
    expect(tokens).toContainEqual(['keyword', 'FROM']);
  });

  it('tokenizes python triple-quoted strings as one token', () => {
    const tokens = kindsOf('"""doc\nstring"""', 'python');
    expect(tokens).toEqual([['string', '"""doc\nstring"""']]);
  });

  it('tokenizes html tags and attributes', () => {
    const tokens = kindsOf('<div class="x">hi</div>', 'html');
    expect(tokens).toContainEqual(['tag', '<div']);
    expect(tokens).toContainEqual(['attr', 'class=']);
    expect(tokens).toContainEqual(['string', '"x"']);
  });

  it('returns plain tokens for unknown languages', () => {
    expect(kindsOf('whatever', 'brainfuck')).toEqual([['plain', 'whatever']]);
  });

  it('keeps shell hostnames, uuids and flags plain', () => {
    expect(
      kindsOf(
        'docker login 210.test.example.com -u 3f2a9c10-5b7e-4d21-9c8a-1e0f6d4b7a22',
        'bash'
      )
    ).toEqual([
      [
        'plain',
        'docker login 210.test.example.com -u 3f2a9c10-5b7e-4d21-9c8a-1e0f6d4b7a22',
      ],
    ]);
  });

  it('highlights shell keywords only in command position', () => {
    const tokens = kindsOf(
      'regctl registry set 210.test.example.com --blob-max 94371840',
      'bash'
    );
    expect(tokens).not.toContainEqual(['keyword', 'set']);
    expect(tokens).not.toContainEqual(['number', '210']);
    expect(tokens).toContainEqual(['number', '94371840']);
    expect(kindsOf('set -e', 'bash')).toContainEqual(['keyword', 'set']);
    expect(kindsOf('make && echo done', 'bash')).toContainEqual(['keyword', 'echo']);
    expect(kindsOf('make && echo done', 'bash')).not.toContainEqual([
      'keyword',
      'done',
    ]);
  });

  it('tokenizes shell control flow across separators', () => {
    const tokens = kindsOf('if true; then echo ok; fi', 'bash');
    expect(tokens).toContainEqual(['keyword', 'if']);
    expect(tokens).toContainEqual(['literal', 'true']);
    expect(tokens).toContainEqual(['keyword', 'then']);
    expect(tokens).toContainEqual(['keyword', 'echo']);
    expect(tokens).toContainEqual(['keyword', 'fi']);
  });

  it('still tokenizes shell comments and strings', () => {
    const tokens = kindsOf('echo "hello world" # note', 'bash');
    expect(tokens).toContainEqual(['keyword', 'echo']);
    expect(tokens).toContainEqual(['string', '"hello world"']);
    expect(tokens).toContainEqual(['comment', '# note']);
  });
});

describe('tokenizeMarkdownLine', () => {
  it('marks heading marker and text', () => {
    expect(tokenizeMarkdownLine('## Title', false)).toEqual([
      {text: '## ', kind: 'marker'},
      {text: 'Title', kind: 'heading'},
    ]);
  });

  it('marks code fence lines and fenced content', () => {
    expect(tokenizeMarkdownLine('```ts', false)[0].kind).toBe('codeFence');
    expect(tokenizeMarkdownLine('const x = 1;', true)[0].kind).toBe('code');
  });

  it('marks list markers and quotes', () => {
    expect(tokenizeMarkdownLine('- item', false)[0].kind).toBe('marker');
    expect(tokenizeMarkdownLine('> quoted', false)[0].kind).toBe('quote');
  });
});
