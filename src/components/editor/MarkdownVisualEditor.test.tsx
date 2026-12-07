import {fireEvent, render, screen} from '@testing-library/react';
import {describe, expect, it, vi} from 'vitest';

import MarkdownVisualEditor from '@/components/editor/MarkdownVisualEditor';

vi.mock('@/i18n/useMarkdownI18n', () => ({
  useMarkdownI18n: () => ({t: (key: string) => key}),
}));

describe('MarkdownVisualEditor', () => {
  it('renders blocks from markdown', () => {
    render(<MarkdownVisualEditor value={'# Title\n\nBody text'} />);
    expect(screen.getByRole('heading', {level: 1})).toHaveTextContent('Title');
    expect(screen.getByText('Body text')).toBeInTheDocument();
  });

  it('switches a block to source editing on click', () => {
    render(<MarkdownVisualEditor value="# Title" />);
    fireEvent.click(screen.getByRole('heading', {level: 1}));
    expect(screen.getByRole('textbox', {name: 'wikiEditor.editBlock'})).toHaveValue(
      '# Title'
    );
  });

  it('commits edited block source on blur', () => {
    const onChange = vi.fn();
    render(<MarkdownVisualEditor value="# Title" onChange={onChange} />);
    fireEvent.click(screen.getByRole('heading', {level: 1}));
    const textarea = screen.getByRole('textbox', {name: 'wikiEditor.editBlock'});
    fireEvent.change(textarea, {target: {value: '## Changed'}});
    fireEvent.blur(textarea);
    expect(onChange).toHaveBeenCalledWith('## Changed');
  });

  it('appends a new block from the bottom input', () => {
    const onChange = vi.fn();
    render(<MarkdownVisualEditor value="# Title" onChange={onChange} />);
    const input = screen.getByPlaceholderText('wikiEditor.blockPlaceholder');
    fireEvent.change(input, {target: {value: 'new paragraph'}});
    fireEvent.keyDown(input, {key: 'Enter'});
    expect(onChange).toHaveBeenCalledWith('# Title\n\nnew paragraph');
  });

  it('opens the slash menu and inserts snippets', () => {
    const onChange = vi.fn();
    render(<MarkdownVisualEditor value="" onChange={onChange} />);
    const input = screen.getByPlaceholderText('wikiEditor.blockPlaceholder');
    fireEvent.change(input, {target: {value: '/h1'}});
    fireEvent.click(screen.getByRole('button', {name: 'wikiEditor.insertHeading1'}));
    expect(onChange).toHaveBeenCalledWith('# ');
  });

  it('requests popup inserts for math from the slash menu', () => {
    const onRequestInsert = vi.fn();
    render(<MarkdownVisualEditor value="" onRequestInsert={onRequestInsert} />);
    const input = screen.getByPlaceholderText('wikiEditor.blockPlaceholder');
    fireEvent.change(input, {target: {value: '/math'}});
    fireEvent.click(screen.getByRole('button', {name: 'wikiEditor.insertMath'}));
    expect(onRequestInsert).toHaveBeenCalledWith('math');
  });

  it('deletes a block via the hover handle', () => {
    const onChange = vi.fn();
    render(<MarkdownVisualEditor value={'# A\n\nB'} onChange={onChange} />);
    fireEvent.click(screen.getAllByRole('button', {name: 'wikiEditor.deleteBlock'})[0]);
    expect(onChange).toHaveBeenCalledWith('B');
  });

  it('moves a block down', () => {
    const onChange = vi.fn();
    render(<MarkdownVisualEditor value={'# A\n\nB'} onChange={onChange} />);
    fireEvent.click(screen.getAllByRole('button', {name: 'wikiEditor.moveDown'})[0]);
    expect(onChange).toHaveBeenCalledWith('B\n\n# A');
  });

  it('hides popup kinds the host does not offer', () => {
    render(<MarkdownVisualEditor value="" hiddenInsertKinds={['diagram']} />);
    const input = screen.getByPlaceholderText('wikiEditor.blockPlaceholder');
    fireEvent.change(input, {target: {value: '/'}});
    expect(
      screen.getByRole('button', {name: 'wikiEditor.insertMath'})
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', {name: 'wikiEditor.insertDiagram'})
    ).not.toBeInTheDocument();
  });

  it('offers no grid item of its own', () => {
    render(<MarkdownVisualEditor value="" />);
    const input = screen.getByPlaceholderText('wikiEditor.blockPlaceholder');
    fireEvent.change(input, {target: {value: '/grid'}});
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('shows extra slash commands and calls onSelect', () => {
    const onSelect = vi.fn();
    const onRequestInsert = vi.fn();
    render(
      <MarkdownVisualEditor
        value=""
        onRequestInsert={onRequestInsert}
        extraSlashCommands={[{key: 'grid', label: '그리드 넣기', onSelect}]}
      />
    );
    const input = screen.getByPlaceholderText('wikiEditor.blockPlaceholder');
    fireEvent.change(input, {target: {value: '/그리드'}});
    fireEvent.click(screen.getByRole('button', {name: '그리드 넣기'}));
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(onRequestInsert).not.toHaveBeenCalled();
    expect(input).toHaveValue('');
  });

  it('matches extra slash commands by key', () => {
    render(
      <MarkdownVisualEditor
        value=""
        extraSlashCommands={[{key: 'embed', label: '임베드', onSelect: vi.fn()}]}
      />
    );
    fireEvent.change(screen.getByPlaceholderText('wikiEditor.blockPlaceholder'), {
      target: {value: '/emb'},
    });
    expect(screen.getByRole('button', {name: '임베드'})).toBeInTheDocument();
  });
});
