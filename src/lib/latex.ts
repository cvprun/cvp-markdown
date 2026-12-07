/**
 * 자체 구현 LaTeX 수식 서브셋 파서.
 * KaTeX 같은 외부 의존성 없이 자주 쓰는 수식(분수, 첨자, 루트, 합/적분,
 * 그리스 문자, 비교/화살표 심볼)을 HTML/CSS 로 렌더링할 수 있는 AST 를 만든다.
 * 렌더링은 components/wiki/MathView 가 담당한다.
 */

export type LatexNode =
  | {type: 'text'; text: string; upright?: boolean}
  | {type: 'group'; children: LatexNode[]}
  | {type: 'frac'; numerator: LatexNode[]; denominator: LatexNode[]}
  | {type: 'sqrt'; body: LatexNode[]; index?: LatexNode[]}
  | {type: 'script'; base: LatexNode | null; sup?: LatexNode[]; sub?: LatexNode[]}
  | {type: 'bigop'; op: string; sup?: LatexNode[]; sub?: LatexNode[]};

const GREEK_AND_SYMBOLS: Record<string, string> = {
  alpha: 'α',
  beta: 'β',
  gamma: 'γ',
  delta: 'δ',
  epsilon: 'ε',
  zeta: 'ζ',
  eta: 'η',
  theta: 'θ',
  iota: 'ι',
  kappa: 'κ',
  lambda: 'λ',
  mu: 'μ',
  nu: 'ν',
  xi: 'ξ',
  pi: 'π',
  rho: 'ρ',
  sigma: 'σ',
  tau: 'τ',
  upsilon: 'υ',
  phi: 'φ',
  chi: 'χ',
  psi: 'ψ',
  omega: 'ω',
  Gamma: 'Γ',
  Delta: 'Δ',
  Theta: 'Θ',
  Lambda: 'Λ',
  Xi: 'Ξ',
  Pi: 'Π',
  Sigma: 'Σ',
  Upsilon: 'Υ',
  Phi: 'Φ',
  Psi: 'Ψ',
  Omega: 'Ω',
  cdot: '·',
  times: '×',
  div: '÷',
  pm: '±',
  mp: '∓',
  ast: '∗',
  leq: '≤',
  le: '≤',
  geq: '≥',
  ge: '≥',
  neq: '≠',
  ne: '≠',
  approx: '≈',
  equiv: '≡',
  sim: '∼',
  simeq: '≃',
  propto: '∝',
  infty: '∞',
  partial: '∂',
  nabla: '∇',
  forall: '∀',
  exists: '∃',
  in: '∈',
  notin: '∉',
  subset: '⊂',
  supset: '⊃',
  subseteq: '⊆',
  supseteq: '⊇',
  cup: '∪',
  cap: '∩',
  emptyset: '∅',
  setminus: '∖',
  rightarrow: '→',
  to: '→',
  leftarrow: '←',
  leftrightarrow: '↔',
  Rightarrow: '⇒',
  Leftarrow: '⇐',
  Leftrightarrow: '⇔',
  mapsto: '↦',
  uparrow: '↑',
  downarrow: '↓',
  land: '∧',
  lor: '∨',
  neg: '¬',
  oplus: '⊕',
  otimes: '⊗',
  angle: '∠',
  perp: '⊥',
  parallel: '∥',
  degree: '°',
  circ: '∘',
  ldots: '…',
  cdots: '⋯',
  dots: '…',
  vdots: '⋮',
  ddots: '⋱',
  prime: '′',
  hbar: 'ℏ',
  ell: 'ℓ',
  Re: 'ℜ',
  Im: 'ℑ',
  aleph: 'ℵ',
  langle: '⟨',
  rangle: '⟩',
  lfloor: '⌊',
  rfloor: '⌋',
  lceil: '⌈',
  rceil: '⌉',
  quad: ' ',
  qquad: '  ',
  ',': ' ',
  ';': ' ',
  ' ': ' ',
  '{': '{',
  '}': '}',
  '%': '%',
  '&': '&',
  '#': '#',
  $: '$',
  _: '_',
  backslash: '\\',
};

const BIG_OPERATORS: Record<string, string> = {
  sum: '∑',
  prod: '∏',
  coprod: '∐',
  int: '∫',
  iint: '∬',
  oint: '∮',
  bigcup: '⋃',
  bigcap: '⋂',
  lim: 'lim',
  max: 'max',
  min: 'min',
  sup: 'sup',
  inf: 'inf',
};

const UPRIGHT_FUNCTIONS = new Set([
  'sin',
  'cos',
  'tan',
  'cot',
  'sec',
  'csc',
  'arcsin',
  'arccos',
  'arctan',
  'sinh',
  'cosh',
  'tanh',
  'log',
  'ln',
  'lg',
  'exp',
  'det',
  'dim',
  'ker',
  'arg',
  'deg',
  'gcd',
  'mod',
]);

interface ParserState {
  source: string;
  pos: number;
}

function skipSpaces(state: ParserState) {
  while (state.pos < state.source.length && /\s/.test(state.source[state.pos])) {
    state.pos += 1;
  }
}

// '{...}' 그룹 또는 단일 토큰을 子노드 배열로 읽는다 (^, _, \frac 인자용)
function parseArgument(state: ParserState): LatexNode[] {
  skipSpaces(state);
  if (state.source[state.pos] === '{') {
    state.pos += 1;
    const children = parseNodes(state, '}');
    if (state.source[state.pos] === '}') {
      state.pos += 1;
    }
    return children;
  }
  const single = parseSingle(state);
  return single ? [single] : [];
}

function parseCommand(state: ParserState): LatexNode | null {
  // state.pos 는 '\' 다음을 가리킨다
  const rest = state.source.slice(state.pos);
  const named = /^[a-zA-Z]+/.exec(rest);
  const name = named ? named[0] : (state.source[state.pos] ?? '');
  state.pos += name.length || 1;

  if (name === 'frac' || name === 'dfrac' || name === 'tfrac') {
    const numerator = parseArgument(state);
    const denominator = parseArgument(state);
    return {type: 'frac', numerator, denominator};
  }

  if (name === 'sqrt') {
    skipSpaces(state);
    let index: LatexNode[] | undefined;
    if (state.source[state.pos] === '[') {
      state.pos += 1;
      const close = state.source.indexOf(']', state.pos);
      if (close !== -1) {
        const sub: ParserState = {
          source: state.source.slice(state.pos, close),
          pos: 0,
        };
        index = parseNodes(sub);
        state.pos = close + 1;
      }
    }
    const body = parseArgument(state);
    return {type: 'sqrt', body, index};
  }

  if (name === 'text' || name === 'mathrm' || name === 'operatorname') {
    const body = parseArgument(state);
    const text = body.map(node => (node.type === 'text' ? node.text : '')).join('');
    return {type: 'text', text, upright: true};
  }

  if (name in BIG_OPERATORS) {
    return {type: 'bigop', op: BIG_OPERATORS[name]};
  }

  if (name in GREEK_AND_SYMBOLS) {
    return {type: 'text', text: GREEK_AND_SYMBOLS[name]};
  }

  if (UPRIGHT_FUNCTIONS.has(name)) {
    return {type: 'text', text: name, upright: true};
  }

  if (name === 'left' || name === 'right') {
    // 구분자 크기 조절은 무시하고 구분자 자체만 출력한다
    const delim = state.source[state.pos] ?? '';
    if (delim === '\\') {
      state.pos += 1;
      return parseCommand(state);
    }
    state.pos += 1;
    return delim === '.' ? null : {type: 'text', text: delim};
  }

  // 미지원 커맨드는 이름 그대로 노출해 사용자가 알 수 있게 한다
  return {type: 'text', text: `\\${name}`, upright: true};
}

function parseSingle(state: ParserState): LatexNode | null {
  skipSpaces(state);
  const ch = state.source[state.pos];
  if (ch === undefined) {
    return null;
  }

  if (ch === '\\') {
    state.pos += 1;
    return parseCommand(state);
  }

  if (ch === '{') {
    state.pos += 1;
    const children = parseNodes(state, '}');
    if (state.source[state.pos] === '}') {
      state.pos += 1;
    }
    return {type: 'group', children};
  }

  state.pos += 1;
  return {type: 'text', text: ch};
}

function parseNodes(state: ParserState, closer?: string): LatexNode[] {
  const nodes: LatexNode[] = [];

  while (state.pos < state.source.length) {
    skipSpaces(state);
    const ch = state.source[state.pos];
    if (ch === undefined || (closer && ch === closer)) {
      break;
    }

    // 첨자는 직전 노드에 붙인다
    if (ch === '^' || ch === '_') {
      const isSup = ch === '^';
      state.pos += 1;
      const argument = parseArgument(state);
      const prev = nodes[nodes.length - 1];

      if (prev && prev.type === 'bigop') {
        if (isSup) {
          prev.sup = argument;
        } else {
          prev.sub = argument;
        }
        continue;
      }
      if (prev && prev.type === 'script') {
        if (isSup && !prev.sup) {
          prev.sup = argument;
          continue;
        }
        if (!isSup && !prev.sub) {
          prev.sub = argument;
          continue;
        }
      }
      const base = prev ?? null;
      if (base) {
        nodes.pop();
      }
      nodes.push({
        type: 'script',
        base,
        sup: isSup ? argument : undefined,
        sub: isSup ? undefined : argument,
      });
      continue;
    }

    const node = parseSingle(state);
    if (node) {
      // 연속 일반 텍스트는 합치되, 숫자/문자 구분 없이 그대로 둔다
      nodes.push(node);
    }
  }

  return nodes;
}

export function parseLatex(tex: string): LatexNode[] {
  const state: ParserState = {source: tex, pos: 0};
  return parseNodes(state);
}

/** 수식 편집 팝업의 심볼 팔레트 정의 — [표시 텍스트, 삽입 스니펫] */
export const LATEX_PALETTE: ReadonlyArray<readonly [string, string]> = [
  ['x²', 'x^{2}'],
  ['xₙ', 'x_{n}'],
  ['a/b', '\\frac{a}{b}'],
  ['√x', '\\sqrt{x}'],
  ['∑', '\\sum_{i=1}^{n}'],
  ['∏', '\\prod_{i=1}^{n}'],
  ['∫', '\\int_{a}^{b}'],
  ['lim', '\\lim_{x \\to \\infty}'],
  ['α', '\\alpha'],
  ['β', '\\beta'],
  ['γ', '\\gamma'],
  ['θ', '\\theta'],
  ['λ', '\\lambda'],
  ['π', '\\pi'],
  ['σ', '\\sigma'],
  ['ω', '\\omega'],
  ['≤', '\\leq'],
  ['≥', '\\geq'],
  ['≠', '\\neq'],
  ['≈', '\\approx'],
  ['∞', '\\infty'],
  ['∈', '\\in'],
  ['→', '\\rightarrow'],
  ['⇒', '\\Rightarrow'],
  ['×', '\\times'],
  ['·', '\\cdot'],
  ['±', '\\pm'],
  ['∂', '\\partial'],
];
