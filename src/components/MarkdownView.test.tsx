import {fireEvent, render, screen} from '@testing-library/react';
import {describe, expect, it, vi} from 'vitest';

import MarkdownView from '@/components/MarkdownView';

vi.mock('@/i18n/useMarkdownI18n', () => ({
  useMarkdownI18n: () => ({t: (key: string) => key}),
}));

describe('MarkdownView', () => {
  it('renders headings, emphasis and lists', () => {
    render(<MarkdownView markdown={'# Title\n\n**bold** text\n\n- item one'} />);
    expect(screen.getByRole('heading', {level: 1})).toHaveTextContent('Title');
    expect(screen.getByText('bold')).toBeInTheDocument();
    expect(screen.getByText('item one')).toBeInTheDocument();
  });

  it('renders code fences through CodeBlock', () => {
    render(<MarkdownView markdown={'```ts\nconst a = 1;\n```'} />);
    expect(screen.getByText('const')).toBeInTheDocument();
  });

  it('renders mermaid fences as diagrams (블록 확장 기본 제공)', () => {
    render(<MarkdownView markdown={'```mermaid\ngraph TD\n  A[Hello] --> B\n```'} />);
    expect(screen.getByRole('img')).toBeInTheDocument();
    expect(screen.getByText('Hello')).toBeInTheDocument();
  });

  it('renders math fences and $$ blocks as equations', () => {
    render(<MarkdownView markdown={'$$\n\\alpha\n$$'} />);
    expect(screen.getByText('α')).toBeInTheDocument();
  });

  it('fires wikilink clicks and flags missing pages', () => {
    const onWikiLinkClick = vi.fn();
    render(
      <MarkdownView
        markdown="[[Existing]] [[Missing]]"
        existingTitles={new Set(['existing'])}
        onWikiLinkClick={onWikiLinkClick}
      />
    );
    fireEvent.click(screen.getByRole('button', {name: 'Existing'}));
    expect(onWikiLinkClick).toHaveBeenCalledWith('Existing');
    expect(screen.getByRole('button', {name: 'Missing'})).toHaveClass(
      'text-destructive'
    );
  });

  it('resolves image sources through resolveImageSrc', () => {
    render(
      <MarkdownView
        markdown="![logo](images/logo.png)"
        resolveImageSrc={src => `/resolved/${src}`}
      />
    );
    expect(screen.getByAltText('logo')).toHaveAttribute(
      'src',
      '/resolved/images/logo.png'
    );
  });

  it('renders badges', () => {
    render(<MarkdownView markdown=":badge[build|passing|green]" />);
    expect(screen.getByText('passing')).toBeInTheDocument();
  });

  it('renders custom directive renderers and placeholders', () => {
    const {rerender} = render(<MarkdownView markdown="::embed{id=x}" />);
    expect(screen.getByText('wikiView.unsupportedDirective')).toBeInTheDocument();

    rerender(
      <MarkdownView
        markdown="::embed{id=x}"
        directiveRenderers={{embed: ({params}) => <div>embedded:{params.id}</div>}}
      />
    );
    expect(screen.getByText('embedded:x')).toBeInTheDocument();
  });

  // 공개 링크의 방문자도 본문을 고칠 수 있다. 실행되는 주소는 링크가 되지 않는다.
  it('links only http(s), mailto and in-page anchors', () => {
    render(
      <MarkdownView
        markdown={[
          '[web](https://example.com/a)',
          '[mail](mailto:ops@example.com)',
          '[top](#intro)',
          '[bad](javascript:alert(1))',
          '[data](data:text/html,x)',
        ].join(' ')}
      />
    );

    expect(screen.getByRole('link', {name: 'web'})).toHaveAttribute(
      'href',
      'https://example.com/a'
    );
    expect(screen.getByRole('link', {name: 'mail'})).toBeInTheDocument();
    expect(screen.getByRole('link', {name: 'top'})).toBeInTheDocument();
    expect(screen.queryByRole('link', {name: 'bad'})).toBeNull();
    expect(screen.queryByRole('link', {name: 'data'})).toBeNull();
    expect(screen.getByText('bad')).toBeInTheDocument();
  });

  it('renders tables', () => {
    render(<MarkdownView markdown={'| H |\n|---|\n| cell |'} />);
    expect(screen.getByRole('table')).toBeInTheDocument();
    expect(screen.getByText('cell')).toBeInTheDocument();
  });
});

describe('MarkdownView 읽기 화면 옵션', () => {
  it('headingAnchors 면 제목에 목차 id 를 단다', () => {
    render(<MarkdownView markdown={'## 설치\n\n## 설치'} headingAnchors />);
    const [first, second] = screen.getAllByRole('heading', {level: 2});
    expect(first).toHaveAttribute('id', '설치');
    expect(second).toHaveAttribute('id', '설치-2');
  });

  it('주지 않으면 id 가 없다', () => {
    render(<MarkdownView markdown={'## 설치'} />);
    expect(screen.getByRole('heading', {level: 2})).not.toHaveAttribute('id');
  });

  it('문서 제목과 같은 첫 제목은 건너뛰고, 다르면 그린다', () => {
    const {unmount} = render(
      <MarkdownView markdown={'# 운영 안내\n\n본문'} skipLeadingTitle="운영 안내" />
    );
    expect(screen.queryByRole('heading')).not.toBeInTheDocument();
    expect(screen.getByText('본문')).toBeInTheDocument();
    unmount();

    render(
      <MarkdownView markdown={'# 다른 제목\n\n본문'} skipLeadingTitle="운영 안내" />
    );
    expect(screen.getByRole('heading', {level: 1})).toHaveTextContent('다른 제목');
  });
});

describe('MarkdownView options', () => {
  it('wikiLinks: false shows [[…]] as text without a link button', () => {
    render(<MarkdownView markdown="[[Home]]" options={{wikiLinks: false}} />);
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    expect(screen.getByText('[[Home]]')).toBeInTheDocument();
  });

  it('badges: false shows :badge[…] as text', () => {
    render(
      <MarkdownView markdown=":badge[build|ok|green]" options={{badges: false}} />
    );
    expect(screen.getByText(':badge[build|ok|green]')).toBeInTheDocument();
  });

  it('directives: false shows ::name{…} as text instead of the embed notice', () => {
    render(<MarkdownView markdown="::grid{id=1}" options={{directives: false}} />);
    expect(screen.getByText('::grid{id=1}')).toBeInTheDocument();
    expect(screen.queryByText('wikiView.unsupportedDirective')).not.toBeInTheDocument();
  });

  it('math: false shows $…$ as text', () => {
    render(<MarkdownView markdown="값은 $x^2$ 이다" options={{math: false}} />);
    // 수식으로 읽으면 글이 `값은 ` · 수식 · ` 이다` 로 나뉘어 한 덩어리로 찾을 수 없다.
    expect(screen.getByText('값은 $x^2$ 이다')).toBeInTheDocument();
  });

  it("images: 'alt' draws the alt text and loads no image", () => {
    render(
      <MarkdownView
        markdown="![차트](https://a.example/chart.png)"
        options={{images: 'alt'}}
      />
    );
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
    expect(screen.getByText('차트')).toBeInTheDocument();
  });

  it('slideSyntax: false shows ::right:: as text', () => {
    render(
      <MarkdownView
        markdown={'왼쪽\n\n::right::\n\n오른쪽'}
        options={{slideSyntax: false}}
      />
    );
    expect(screen.getByText('::right::')).toBeInTheDocument();
  });
});
