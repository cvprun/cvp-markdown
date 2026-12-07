import {act, fireEvent, render, screen, within} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';

import App from '~/App';
import {setTheme} from '~/chrome/theme';
import {i18n} from '~/i18n';
import {clearAll, documentsStore} from '~/store/documents';

beforeEach(() => {
  vi.spyOn(URL, 'createObjectURL').mockImplementation(() => 'blob:test');
  vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
});

afterEach(() => {
  act(() => clearAll(documentsStore));
  vi.restoreAllMocks();
  setTheme('system');
  void i18n.changeLanguage('ko');
});

async function upload(...files: [name: string, text: string][]) {
  const input = screen.getByTestId('file-input');
  fireEvent.change(input, {
    target: {files: files.map(([name, text]) => new File([text], name))},
  });
  return screen.findByRole('navigation', {name: '문서'});
}

describe('App', () => {
  it('shows the drop hint when no document is open', () => {
    render(<App />);
    expect(screen.getByRole('heading', {name: '마크다운'})).toBeInTheDocument();
    expect(screen.getByText(/끌어다 놓으면/)).toBeInTheDocument();
  });

  it('links the CVP logo and the repository', () => {
    render(<App />);
    expect(screen.getByRole('link', {name: 'CVP 홈페이지'})).toHaveAttribute(
      'href',
      'https://www.cvp.run'
    );
    expect(screen.getByRole('link', {name: 'GitHub 저장소'})).toHaveAttribute(
      'href',
      'https://github.com/cvprun/cvp-markdown'
    );
  });

  it('switches the language and the theme from the icon menus', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole('combobox', {name: '테마'}));
    await user.click(screen.getByRole('option', {name: '어둡게'}));
    expect(document.documentElement).toHaveClass('dark');

    await user.click(screen.getByRole('combobox', {name: '언어'}));
    await user.click(screen.getByRole('option', {name: 'English'}));
    expect(await screen.findByRole('combobox', {name: 'Language'})).toBeInTheDocument();
  });
});

describe('App workspace', () => {
  it('opens dropped documents and lists them', async () => {
    render(<App />);
    const list = await upload(
      ['Home.md', '# Home\n\n| a | b |\n|---|---|\n| 1 | 2 |'],
      ['Guide.md', '# Guide']
    );
    expect(within(list).getByRole('button', {name: 'Home'})).toHaveAttribute(
      'aria-current',
      'page'
    );
    expect(within(list).getByRole('button', {name: 'Guide'})).toBeInTheDocument();
    expect(screen.getByRole('table')).toBeInTheDocument();
    expect(await screen.findByText('문서 2개를 열었습니다.')).toBeInTheDocument();
  });

  it('follows wiki links and offers to create missing pages', async () => {
    const user = userEvent.setup();
    render(<App />);
    await upload(
      ['Home.md', '# Home\n\n[[Guide]] 와 [[Later]]'],
      ['Guide.md', '# Guide\n\n안내']
    );
    await user.click(
      within(screen.getByRole('article')).getByRole('button', {name: 'Guide'})
    );
    expect(
      await screen.findByRole('heading', {name: 'Guide', level: 1})
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', {name: 'Home'}));
    await user.click(
      await within(screen.getByRole('article')).findByRole('button', {name: 'Later'})
    );
    const dialog = await screen.findByRole('dialog');
    expect(dialog).toHaveTextContent('‘Later’ 문서가 없습니다');
    await user.click(within(dialog).getByRole('button', {name: '새 문서 만들기'}));
    expect(
      await screen.findByRole('heading', {name: 'Later', level: 1})
    ).toBeInTheDocument();
    expect(
      within(screen.getByRole('navigation', {name: '문서'})).getByRole('img', {
        name: '내보내지 않은 변경',
      })
    ).toBeInTheDocument();
  });

  it('edits the source and exports it as markdown', async () => {
    const user = userEvent.setup();
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => {});
    const blobs: Blob[] = [];
    vi.mocked(URL.createObjectURL).mockImplementation(blob => {
      blobs.push(blob as Blob);
      return 'blob:test';
    });
    render(<App />);
    await upload(['Note.md', '# Note']);
    await user.click(screen.getByRole('button', {name: '원문 편집'}));
    const editor = screen.getByRole('textbox');
    fireEvent.change(editor, {target: {value: '# Note\n\n고친 글'}});
    expect(screen.getByRole('img', {name: '내보내지 않은 변경'})).toBeInTheDocument();

    await user.click(screen.getByRole('button', {name: '내보내기'}));
    expect(click).toHaveBeenCalledTimes(1);
    expect(await blobs.at(-1)?.text()).toBe('# Note\n\n고친 글');
    expect(
      screen.queryByRole('img', {name: '내보내지 않은 변경'})
    ).not.toBeInTheDocument();
    expect(await screen.findByText('Note.md 을 내려받았습니다.')).toBeInTheDocument();
  });

  it('clears everything after confirming', async () => {
    const user = userEvent.setup();
    render(<App />);
    await upload(['Note.md', '# Note']);
    await user.click(screen.getByRole('button', {name: '모두 지우기'}));
    await user.click(
      within(await screen.findByRole('dialog')).getByRole('button', {
        name: '모두 지우기',
      })
    );
    expect(await screen.findByText(/끌어다 놓으면/)).toBeInTheDocument();
  });
});
