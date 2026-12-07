import {describe, expect, it} from 'vitest';

import {parseLatex} from '@/lib/latex';

describe('parseLatex', () => {
  it('maps greek letters and symbols', () => {
    expect(parseLatex('\\alpha')).toEqual([{type: 'text', text: 'α'}]);
    expect(parseLatex('\\infty')).toEqual([{type: 'text', text: '∞'}]);
    expect(parseLatex('\\leq')).toEqual([{type: 'text', text: '≤'}]);
  });

  it('parses fractions with grouped arguments', () => {
    const nodes = parseLatex('\\frac{a+b}{2}');
    expect(nodes).toHaveLength(1);
    const frac = nodes[0];
    if (frac.type !== 'frac') throw new Error('expected frac');
    expect(frac.numerator).toHaveLength(3);
    expect(frac.denominator).toEqual([{type: 'text', text: '2'}]);
  });

  it('parses sqrt with optional index', () => {
    const nodes = parseLatex('\\sqrt[3]{x}');
    const sqrt = nodes[0];
    if (sqrt.type !== 'sqrt') throw new Error('expected sqrt');
    expect(sqrt.index).toEqual([{type: 'text', text: '3'}]);
    expect(sqrt.body).toEqual([{type: 'text', text: 'x'}]);
  });

  it('attaches superscript and subscript to the previous node', () => {
    const nodes = parseLatex('x^{2}');
    const script = nodes[0];
    if (script.type !== 'script') throw new Error('expected script');
    expect(script.base).toEqual({type: 'text', text: 'x'});
    expect(script.sup).toEqual([{type: 'text', text: '2'}]);
  });

  it('merges sup and sub on the same base', () => {
    const nodes = parseLatex('x_i^2');
    expect(nodes).toHaveLength(1);
    const script = nodes[0];
    if (script.type !== 'script') throw new Error('expected script');
    expect(script.sub).toEqual([{type: 'text', text: 'i'}]);
    expect(script.sup).toEqual([{type: 'text', text: '2'}]);
  });

  it('parses big operators with limits', () => {
    const nodes = parseLatex('\\sum_{i=1}^{n}');
    const op = nodes[0];
    if (op.type !== 'bigop') throw new Error('expected bigop');
    expect(op.op).toBe('∑');
    expect(op.sub).toHaveLength(3);
    expect(op.sup).toEqual([{type: 'text', text: 'n'}]);
  });

  it('renders \\text upright', () => {
    expect(parseLatex('\\text{if}')).toEqual([
      {type: 'text', text: 'if', upright: true},
    ]);
  });

  it('keeps unknown commands visible', () => {
    expect(parseLatex('\\unknowncmd')).toEqual([
      {type: 'text', text: '\\unknowncmd', upright: true},
    ]);
  });

  it('ignores \\left and \\right sizing', () => {
    const nodes = parseLatex('\\left( x \\right)');
    expect(nodes).toEqual([
      {type: 'text', text: '('},
      {type: 'text', text: 'x'},
      {type: 'text', text: ')'},
    ]);
  });
});
