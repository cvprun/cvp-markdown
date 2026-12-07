/**
 * 자체 구현 코드 syntax highlighter.
 * 정규식 기반 제네릭 토크나이저에 언어별 정의를 주입하는 방식으로,
 * 위키 코드 블록과 텍스트 에디터 오버레이가 함께 사용한다.
 */

export type TokenKind =
  | 'keyword'
  | 'string'
  | 'comment'
  | 'number'
  | 'literal'
  | 'function'
  | 'type'
  | 'operator'
  | 'tag'
  | 'attr'
  | 'plain';

export interface HighlightToken {
  text: string;
  kind: TokenKind;
}

interface LanguageDef {
  keywords: Set<string>;
  literals: Set<string>;
  lineComment?: string;
  blockComment?: [string, string];
  stringQuotes: string[];
  /** 템플릿 리터럴 등 멀티라인 문자열 인용부호 */
  multilineQuotes?: string[];
  /** 식별자가 대문자로 시작하면 type 으로 분류할지 */
  capitalizedTypes?: boolean;
  caseInsensitive?: boolean;
  /** 셸 계열: 공백/메타문자 단위 word 전체를 한 토큰으로 취급하고, 키워드는 명령 위치에서만 인정 */
  shellWords?: boolean;
}

const JS_KEYWORDS = new Set([
  'abstract',
  'as',
  'async',
  'await',
  'break',
  'case',
  'catch',
  'class',
  'const',
  'continue',
  'debugger',
  'declare',
  'default',
  'delete',
  'do',
  'else',
  'enum',
  'export',
  'extends',
  'finally',
  'for',
  'from',
  'function',
  'if',
  'implements',
  'import',
  'in',
  'instanceof',
  'interface',
  'is',
  'keyof',
  'let',
  'namespace',
  'new',
  'of',
  'private',
  'protected',
  'public',
  'readonly',
  'return',
  'satisfies',
  'static',
  'super',
  'switch',
  'this',
  'throw',
  'try',
  'type',
  'typeof',
  'var',
  'void',
  'while',
  'with',
  'yield',
]);

const LANGUAGES: Record<string, LanguageDef> = {
  javascript: {
    keywords: JS_KEYWORDS,
    literals: new Set(['true', 'false', 'null', 'undefined', 'NaN', 'Infinity']),
    lineComment: '//',
    blockComment: ['/*', '*/'],
    stringQuotes: ['"', "'"],
    multilineQuotes: ['`'],
    capitalizedTypes: true,
  },
  python: {
    keywords: new Set([
      'and',
      'as',
      'assert',
      'async',
      'await',
      'break',
      'class',
      'continue',
      'def',
      'del',
      'elif',
      'else',
      'except',
      'finally',
      'for',
      'from',
      'global',
      'if',
      'import',
      'in',
      'is',
      'lambda',
      'nonlocal',
      'not',
      'or',
      'pass',
      'raise',
      'return',
      'try',
      'while',
      'with',
      'yield',
      'match',
      'case',
    ]),
    literals: new Set(['True', 'False', 'None']),
    lineComment: '#',
    stringQuotes: ['"', "'"],
    multilineQuotes: ['"""', "'''"],
    capitalizedTypes: true,
  },
  sql: {
    keywords: new Set([
      'select',
      'from',
      'where',
      'insert',
      'into',
      'values',
      'update',
      'set',
      'delete',
      'create',
      'drop',
      'alter',
      'table',
      'view',
      'index',
      'function',
      'trigger',
      'join',
      'left',
      'right',
      'inner',
      'outer',
      'full',
      'cross',
      'on',
      'group',
      'by',
      'order',
      'having',
      'limit',
      'offset',
      'union',
      'all',
      'distinct',
      'as',
      'and',
      'or',
      'not',
      'in',
      'is',
      'like',
      'between',
      'exists',
      'case',
      'when',
      'then',
      'else',
      'end',
      'begin',
      'commit',
      'rollback',
      'grant',
      'revoke',
      'primary',
      'foreign',
      'key',
      'references',
      'default',
      'unique',
      'check',
      'constraint',
      'returns',
      'return',
      'declare',
      'if',
      'loop',
      'while',
      'cascade',
      'using',
      'with',
    ]),
    literals: new Set(['true', 'false', 'null']),
    lineComment: '--',
    blockComment: ['/*', '*/'],
    stringQuotes: ["'"],
    caseInsensitive: true,
  },
  json: {
    keywords: new Set([]),
    literals: new Set(['true', 'false', 'null']),
    stringQuotes: ['"'],
  },
  bash: {
    keywords: new Set([
      'if',
      'then',
      'else',
      'elif',
      'fi',
      'for',
      'in',
      'do',
      'done',
      'while',
      'until',
      'case',
      'esac',
      'function',
      'return',
      'local',
      'export',
      'declare',
      'readonly',
      'shift',
      'source',
      'alias',
      'set',
      'unset',
      'echo',
      'exit',
    ]),
    literals: new Set(['true', 'false']),
    lineComment: '#',
    stringQuotes: ['"', "'"],
    shellWords: true,
  },
  css: {
    keywords: new Set([
      'important',
      'media',
      'supports',
      'keyframes',
      'import',
      'charset',
      'font-face',
      'root',
      'hover',
      'focus',
      'active',
      'before',
      'after',
    ]),
    literals: new Set(['inherit', 'initial', 'unset', 'none', 'auto']),
    blockComment: ['/*', '*/'],
    stringQuotes: ['"', "'"],
  },
  yaml: {
    keywords: new Set([]),
    literals: new Set(['true', 'false', 'null', 'yes', 'no']),
    lineComment: '#',
    stringQuotes: ['"', "'"],
    caseInsensitive: true,
  },
  c: {
    keywords: new Set([
      'auto',
      'break',
      'case',
      'char',
      'const',
      'continue',
      'default',
      'do',
      'double',
      'else',
      'enum',
      'extern',
      'float',
      'for',
      'goto',
      'if',
      'inline',
      'int',
      'long',
      'register',
      'return',
      'short',
      'signed',
      'sizeof',
      'static',
      'struct',
      'switch',
      'typedef',
      'union',
      'unsigned',
      'void',
      'volatile',
      'while',
      'class',
      'namespace',
      'template',
      'typename',
      'public',
      'private',
      'protected',
      'virtual',
      'override',
      'new',
      'delete',
      'try',
      'catch',
      'throw',
      'using',
      'constexpr',
      'nullptr',
      'auto',
    ]),
    literals: new Set(['true', 'false', 'NULL', 'nullptr']),
    lineComment: '//',
    blockComment: ['/*', '*/'],
    stringQuotes: ['"', "'"],
    capitalizedTypes: true,
  },
  go: {
    keywords: new Set([
      'break',
      'case',
      'chan',
      'const',
      'continue',
      'default',
      'defer',
      'else',
      'fallthrough',
      'for',
      'func',
      'go',
      'goto',
      'if',
      'import',
      'interface',
      'map',
      'package',
      'range',
      'return',
      'select',
      'struct',
      'switch',
      'type',
      'var',
    ]),
    literals: new Set(['true', 'false', 'nil', 'iota']),
    lineComment: '//',
    blockComment: ['/*', '*/'],
    stringQuotes: ['"', "'"],
    multilineQuotes: ['`'],
    capitalizedTypes: true,
  },
  rust: {
    keywords: new Set([
      'as',
      'async',
      'await',
      'break',
      'const',
      'continue',
      'crate',
      'dyn',
      'else',
      'enum',
      'extern',
      'fn',
      'for',
      'if',
      'impl',
      'in',
      'let',
      'loop',
      'match',
      'mod',
      'move',
      'mut',
      'pub',
      'ref',
      'return',
      'self',
      'static',
      'struct',
      'super',
      'trait',
      'type',
      'unsafe',
      'use',
      'where',
      'while',
    ]),
    literals: new Set(['true', 'false', 'None', 'Some', 'Ok', 'Err']),
    lineComment: '//',
    blockComment: ['/*', '*/'],
    stringQuotes: ['"'],
    capitalizedTypes: true,
  },
};

const LANGUAGE_ALIASES: Record<string, string> = {
  js: 'javascript',
  jsx: 'javascript',
  ts: 'javascript',
  tsx: 'javascript',
  typescript: 'javascript',
  mjs: 'javascript',
  cjs: 'javascript',
  py: 'python',
  python3: 'python',
  postgres: 'sql',
  postgresql: 'sql',
  plpgsql: 'sql',
  sh: 'bash',
  shell: 'bash',
  zsh: 'bash',
  console: 'bash',
  yml: 'yaml',
  'c++': 'c',
  cpp: 'c',
  h: 'c',
  hpp: 'c',
  java: 'c',
  golang: 'go',
  rs: 'rust',
  scss: 'css',
  less: 'css',
  jsonc: 'json',
};

export function resolveLanguage(lang: string): string | null {
  const normalized = lang.trim().toLowerCase();
  if (normalized in LANGUAGES) {
    return normalized;
  }
  return LANGUAGE_ALIASES[normalized] ?? null;
}

const IDENT_RE = /^[A-Za-z_$][\w$]*/;
const NUMBER_RE = /^(?:0[xXbBoO][\da-fA-F_]+|\d[\d_]*(?:\.[\d_]+)?(?:[eE][+-]?\d+)?)/;
const OPERATOR_RE = /^[+\-*/%=<>!&|^~?:.,;(){}[\]@]+/;
/** 셸 word: 공백과 셸 메타문자(파이프·리다이렉트·괄호·인용부호) 앞까지를 한 단어로 본다 */
const SHELL_WORD_RE = /^[^\s|&;()<>'"`]+/;
/** 뒤에 다시 명령이 오는 셸 키워드 — 명령 위치를 유지한다 */
const SHELL_COMMAND_KEYWORDS = new Set([
  'if',
  'then',
  'else',
  'elif',
  'while',
  'until',
  'do',
]);

function tokenizeHtml(code: string): HighlightToken[] {
  const tokens: HighlightToken[] = [];
  const re =
    /(<!--[\s\S]*?-->)|(<\/?[\w-]+)|("[^"]*"|'[^']*')|(>)|([\w-]+=)|(\s+|[^<>\s"']+)/g;
  let match: RegExpExecArray | null;
  while ((match = re.exec(code)) !== null) {
    if (match[1]) {
      tokens.push({text: match[1], kind: 'comment'});
    } else if (match[2]) {
      tokens.push({text: match[2], kind: 'tag'});
    } else if (match[3]) {
      tokens.push({text: match[3], kind: 'string'});
    } else if (match[4]) {
      tokens.push({text: match[4], kind: 'tag'});
    } else if (match[5]) {
      tokens.push({text: match[5], kind: 'attr'});
    } else {
      tokens.push({text: match[0], kind: 'plain'});
    }
  }
  return tokens;
}

export function tokenizeCode(code: string, lang: string): HighlightToken[] {
  const normalized = lang.trim().toLowerCase();
  if (normalized === 'html' || normalized === 'xml' || normalized === 'svg') {
    return tokenizeHtml(code);
  }

  const resolved = resolveLanguage(lang);
  if (!resolved) {
    return code === '' ? [] : [{text: code, kind: 'plain'}];
  }
  const def = LANGUAGES[resolved];

  const tokens: HighlightToken[] = [];
  let i = 0;
  // 셸 모드: 키워드를 명령 위치(줄 시작·파이프/구분자 직후)에서만 인정하기 위한 상태
  let atCommand = true;

  const pushPlain = (text: string) => {
    const last = tokens[tokens.length - 1];
    if (last && last.kind === 'plain') {
      last.text += text;
    } else {
      tokens.push({text, kind: 'plain'});
    }
  };

  while (i < code.length) {
    const rest = code.slice(i);

    // 블록 주석
    if (def.blockComment && rest.startsWith(def.blockComment[0])) {
      const close = code.indexOf(def.blockComment[1], i + def.blockComment[0].length);
      const end = close === -1 ? code.length : close + def.blockComment[1].length;
      tokens.push({text: code.slice(i, end), kind: 'comment'});
      i = end;
      continue;
    }

    // 라인 주석
    if (def.lineComment && rest.startsWith(def.lineComment)) {
      const close = code.indexOf('\n', i);
      const end = close === -1 ? code.length : close;
      tokens.push({text: code.slice(i, end), kind: 'comment'});
      i = end;
      continue;
    }

    // 멀티라인 문자열 (''' / """ / `)
    const multi = def.multilineQuotes?.find(quote => rest.startsWith(quote));
    if (multi) {
      const close = code.indexOf(multi, i + multi.length);
      const end = close === -1 ? code.length : close + multi.length;
      tokens.push({text: code.slice(i, end), kind: 'string'});
      i = end;
      atCommand = false;
      continue;
    }

    // 한 줄 문자열
    const quote = def.stringQuotes.find(q => rest.startsWith(q));
    if (quote) {
      let end = i + 1;
      while (end < code.length && code[end] !== quote && code[end] !== '\n') {
        if (code[end] === '\\') {
          end += 1;
        }
        end += 1;
      }
      end = Math.min(end + 1, code.length);
      tokens.push({text: code.slice(i, end), kind: 'string'});
      i = end;
      atCommand = false;
      continue;
    }

    // 셸 word: 공백/메타문자로 구분된 단어 전체를 하나의 단위로 분류한다.
    // 호스트명(210.test…)·UUID·플래그(--blob-max)가 숫자/연산자로 조각나는 것을 막고,
    // 키워드는 명령 위치에서만 인정해 인자 자리의 set 등이 물들지 않게 한다.
    if (def.shellWords) {
      const space = /^\s+/.exec(rest);
      if (space) {
        if (space[0].includes('\n')) {
          atCommand = true;
        }
        pushPlain(space[0]);
        i += space[0].length;
        continue;
      }
      const word = SHELL_WORD_RE.exec(rest)?.[0];
      if (word) {
        if (word === '$') {
          // 프롬프트 표기(`$ cmd`)는 명령 위치를 소비하지 않는다
          pushPlain(word);
        } else if (NUMBER_RE.exec(word)?.[0] === word) {
          tokens.push({text: word, kind: 'number'});
          atCommand = false;
        } else if (atCommand && def.keywords.has(word)) {
          tokens.push({text: word, kind: 'keyword'});
          atCommand = SHELL_COMMAND_KEYWORDS.has(word);
        } else if (def.literals.has(word)) {
          tokens.push({text: word, kind: 'literal'});
          atCommand = false;
        } else if (code[i + word.length] === '(') {
          tokens.push({text: word, kind: 'function'});
          atCommand = false;
        } else {
          pushPlain(word);
          atCommand = false;
        }
        i += word.length;
        continue;
      }
      const operator = OPERATOR_RE.exec(rest);
      if (operator) {
        if (/[|;&(]/.test(operator[0])) {
          atCommand = true;
        }
        tokens.push({text: operator[0], kind: 'operator'});
        i += operator[0].length;
        continue;
      }
      pushPlain(code[i]);
      i += 1;
      continue;
    }

    // 숫자
    const number = NUMBER_RE.exec(rest);
    if (number && !/[\w$]/.test(code[i - 1] ?? '')) {
      tokens.push({text: number[0], kind: 'number'});
      i += number[0].length;
      continue;
    }

    // 식별자/키워드
    const ident = IDENT_RE.exec(rest);
    if (ident) {
      const word = ident[0];
      const compare = def.caseInsensitive ? word.toLowerCase() : word;
      let kind: TokenKind = 'plain';
      if (def.keywords.has(compare)) {
        kind = 'keyword';
      } else if (def.literals.has(word) || def.literals.has(compare)) {
        kind = 'literal';
      } else if (code[i + word.length] === '(') {
        kind = 'function';
      } else if (def.capitalizedTypes && /^[A-Z]/.test(word)) {
        kind = 'type';
      }
      if (kind === 'plain') {
        pushPlain(word);
      } else {
        tokens.push({text: word, kind});
      }
      i += word.length;
      continue;
    }

    // 연산자/구두점
    const operator = OPERATOR_RE.exec(rest);
    if (operator) {
      tokens.push({text: operator[0], kind: 'operator'});
      i += operator[0].length;
      continue;
    }

    pushPlain(code[i]);
    i += 1;
  }

  return tokens;
}

/**
 * 텍스트 편집 모드 오버레이용 마크다운 라인 하이라이터.
 * 라인 단위로 마크다운 구문 토큰을 돌려준다.
 */
export type MarkdownLineKind =
  'heading' | 'marker' | 'code' | 'codeFence' | 'quote' | 'plain';

export interface MarkdownLineToken {
  text: string;
  kind: MarkdownLineKind;
}

export function tokenizeMarkdownLine(
  line: string,
  inCodeFence: boolean
): MarkdownLineToken[] {
  if (/^ {0,3}(`{3,}|~{3,})/.test(line)) {
    return [{text: line, kind: 'codeFence'}];
  }
  if (inCodeFence) {
    return [{text: line, kind: 'code'}];
  }
  const heading = /^(#{1,6}\s)(.*)$/.exec(line);
  if (heading) {
    return [
      {text: heading[1], kind: 'marker'},
      {text: heading[2], kind: 'heading'},
    ];
  }
  if (/^\s*>/.test(line)) {
    return [{text: line, kind: 'quote'}];
  }
  const list = /^(\s*(?:[-*+]|\d{1,9}[.)])\s+)(.*)$/.exec(line);
  if (list) {
    return [
      {text: list[1], kind: 'marker'},
      {text: list[2], kind: 'plain'},
    ];
  }
  return [{text: line, kind: 'plain'}];
}
