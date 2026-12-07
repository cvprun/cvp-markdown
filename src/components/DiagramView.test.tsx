import {render, screen} from '@testing-library/react';
import {describe, expect, it, vi} from 'vitest';

import DiagramView from '@/components/DiagramView';

vi.mock('@/i18n/useMarkdownI18n', () => ({
  useMarkdownI18n: () => ({t: (key: string) => key}),
}));

describe('DiagramView', () => {
  it('renders flowchart nodes as svg', () => {
    render(<DiagramView source={'graph TD\n  A[Start] --> B[End]'} />);
    expect(screen.getByRole('img')).toBeInTheDocument();
    expect(screen.getByText('Start')).toBeInTheDocument();
    expect(screen.getByText('End')).toBeInTheDocument();
  });

  it('renders edge labels', () => {
    render(<DiagramView source={'graph TD\n  A -->|yes| B'} />);
    expect(screen.getByText('yes')).toBeInTheDocument();
  });

  it('renders sequence diagrams with participants and messages', () => {
    render(
      <DiagramView
        source={'sequenceDiagram\n  participant U as User\n  U->>S: Hello'}
      />
    );
    expect(screen.getByText('User')).toBeInTheDocument();
    expect(screen.getByText('Hello')).toBeInTheDocument();
  });

  it('shows an error box for unsupported sources', () => {
    render(<DiagramView source="gantt" />);
    expect(screen.getByText('wikiView.diagramError')).toBeInTheDocument();
  });
});
