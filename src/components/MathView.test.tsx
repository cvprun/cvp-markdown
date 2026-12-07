import {render, screen} from '@testing-library/react';
import {describe, expect, it} from 'vitest';

import MathView from '@/components/MathView';

describe('MathView', () => {
  it('renders greek symbols from latex source', () => {
    // JSX 속성 문자열은 백슬래시 이스케이프를 처리하지 않으므로 표현식으로 전달
    render(<MathView tex={'\\alpha + \\beta'} />);
    expect(screen.getByText('α')).toBeInTheDocument();
    expect(screen.getByText('β')).toBeInTheDocument();
  });

  it('exposes the original tex as aria-label', () => {
    render(<MathView tex="x^{2}" />);
    expect(screen.getByRole('math')).toHaveAttribute('aria-label', 'x^{2}');
  });

  it('renders fractions with numerator and denominator', () => {
    render(<MathView tex={'\\frac{a}{b}'} />);
    expect(screen.getByText('a')).toBeInTheDocument();
    expect(screen.getByText('b')).toBeInTheDocument();
  });

  it('renders big operators', () => {
    render(<MathView tex={'\\sum_{i}^{n}'} />);
    expect(screen.getByText('∑')).toBeInTheDocument();
  });

  it('renders nothing special for empty tex', () => {
    render(<MathView />);
    expect(screen.getByRole('math')).toBeInTheDocument();
  });
});
