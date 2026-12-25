import {useEffect, useRef, useState} from 'react';
import type {KeyboardEvent} from 'react';

import {
  ArrowDown,
  ArrowUp,
  Code,
  Heading1,
  Heading2,
  Heading3,
  List,
  ListTodo,
  Minus,
  Plus,
  Sigma,
  Table,
  Tag,
  TextQuote,
  Trash2,
  Workflow,
} from 'lucide-react';

import MarkdownView, {type WikiDirectiveRenderer} from '@/components/MarkdownView';
import {useMarkdownI18n} from '@/i18n/useMarkdownI18n';
import {parseMarkdown} from '@/lib/markdown';

import type {LucideIcon} from 'lucide-react';

/** 수식/다이어그램/뱃지처럼 전용 팝업이 필요한 삽입 종류 */
export type WikiInsertKind = 'math' | 'diagram' | 'badge';

/**
 * host 가 슬래시 메뉴에 더하는 항목. 고르면 입력을 비우고 `onSelect` 를 부른다. 문서를 어떻게 바꿀지는 host 가
 * 정한다(대화 상자를 열고 `onChange` 로 블록을 더하는 식).
 */
export interface ExtraSlashCommand {
  /** 메뉴 항목의 키. `/` 뒤에 친 글자와 이 키 · `label` 을 맞춰 본다. */
  key: string;
  /** 메뉴에 보이는 이름(번역된 글자). */
  label: string;
  /** 항목 아이콘. 없으면 `Plus` 다. */
  icon?: LucideIcon;
  onSelect: () => void;
}

interface SlashCommand {
  key: string;
  labelKey: string;
  icon: LucideIcon;
  /** 새 블록으로 삽입할 Markdown 스니펫 (popup 계열은 undefined) */
  snippet?: string;
  popup?: WikiInsertKind;
}

interface SlashMatch {
  key: string;
  label: string;
  icon: LucideIcon;
  run: () => void;
}

const SLASH_COMMANDS: SlashCommand[] = [
  {key: 'h1', labelKey: 'wikiEditor.insertHeading1', icon: Heading1, snippet: '# '},
  {key: 'h2', labelKey: 'wikiEditor.insertHeading2', icon: Heading2, snippet: '## '},
  {key: 'h3', labelKey: 'wikiEditor.insertHeading3', icon: Heading3, snippet: '### '},
  {key: 'list', labelKey: 'wikiEditor.insertList', icon: List, snippet: '- '},
  {key: 'todo', labelKey: 'wikiEditor.insertTodo', icon: ListTodo, snippet: '- [ ] '},
  {key: 'quote', labelKey: 'wikiEditor.insertQuote', icon: TextQuote, snippet: '> '},
  {key: 'code', labelKey: 'wikiEditor.insertCode', icon: Code, snippet: '```\n\n```'},
  {
    key: 'table',
    labelKey: 'wikiEditor.insertTable',
    icon: Table,
    snippet: '| A | B |\n|---|---|\n|   |   |',
  },
  {key: 'divider', labelKey: 'wikiEditor.insertDivider', icon: Minus, snippet: '---'},
  {key: 'math', labelKey: 'wikiEditor.insertMath', icon: Sigma, popup: 'math'},
  {
    key: 'diagram',
    labelKey: 'wikiEditor.insertDiagram',
    icon: Workflow,
    popup: 'diagram',
  },
  {key: 'badge', labelKey: 'wikiEditor.insertBadge', icon: Tag, popup: 'badge'},
];

/** 슬래시 메뉴 최대 높이(max-h-72) + 여백 — 위쪽 공간이 이보다 좁으면 아래로 연다 */
const SLASH_MENU_SPACE = 304;

export interface MarkdownVisualEditorProps {
  value?: string;
  onChange?: (value: string) => void;
  /** 존재하는 위키 페이지 제목(소문자) — 끊어진 [[링크]] 표시용 */
  existingTitles?: ReadonlySet<string>;
  onWikiLinkClick?: (target: string) => void;
  resolveImageSrc?: (src: string) => string;
  /** 전용 편집 팝업(수식·다이어그램·뱃지) 요청 — 페이지가 다이얼로그를 소유한다 */
  onRequestInsert?: (kind: WikiInsertKind) => void;
  /** 블록 디렉티브 렌더러(`::grid` 등). 미리보기 블록에 그대로 전달한다. */
  directiveRenderers?: Record<string, WikiDirectiveRenderer>;
  /** 슬래시 메뉴에서 감출 삽입 종류. 전용 대화 상자를 두지 않는 host 가 그 항목을 뺀다. */
  hiddenInsertKinds?: readonly WikiInsertKind[];
  /** 기본 항목 뒤에 더할 슬래시 메뉴 항목(host 의 임베드 삽입 등). */
  extraSlashCommands?: readonly ExtraSlashCommand[];
}

/** 고치는 블록. `base` 는 고치기 시작할 때의 글 전체다. */
interface EditingBlock {
  index: number;
  base: string;
}

/**
 * Notion 풍 비주얼 편집 모드.
 * 문서를 블록 단위로 렌더링하고, 블록을 클릭하면 해당 블록의 Markdown
 * 소스만 텍스트로 편집한다. 하단 입력에서 '/' 로 블록 명령 메뉴를 연다.
 */
export default function MarkdownVisualEditor({
  value = '',
  onChange,
  existingTitles,
  onWikiLinkClick,
  resolveImageSrc,
  onRequestInsert,
  directiveRenderers,
  hiddenInsertKinds,
  extraSlashCommands,
}: MarkdownVisualEditorProps) {
  const {t} = useMarkdownI18n();
  const [editing, setEditing] = useState<EditingBlock | null>(null);
  const [draft, setDraft] = useState('');
  const [appendText, setAppendText] = useState('');
  const [slashOpensDown, setSlashOpensDown] = useState(false);
  const editRef = useRef<HTMLTextAreaElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const appendRowRef = useRef<HTMLDivElement>(null);

  // 고치는 동안에는 시작할 때의 글로 블록을 나눈다. 적는 대로 부모의 글이 바뀌므로, 새 글로 다시 나누면 빈 줄 하나에
  // 블록이 갈라져 고치던 칸의 번호가 어긋난다.
  const source = editing ? editing.base : value;
  const editingIndex = editing?.index ?? null;
  const lines = source.split('\n');
  const blocks = parseMarkdown(source);

  useEffect(() => {
    if (editingIndex !== null && editRef.current) {
      editRef.current.focus();
      editRef.current.style.height = 'auto';
      editRef.current.style.height = `${editRef.current.scrollHeight}px`;
    }
  }, [editingIndex, draft]);

  // 브라우저는 글이 이미 든 textarea 에 초점을 주면 커서를 맨 앞에 놓는다. 이어 쓰도록 끝에 둔다.
  useEffect(() => {
    const element = editRef.current;
    if (editingIndex !== null && element) {
      element.setSelectionRange(element.value.length, element.value.length);
    }
  }, [editingIndex]);

  const replaceBlock = (index: number, replacement: string | null) => {
    const block = blocks[index];
    const before = lines.slice(0, block.sourceStart);
    const after = lines.slice(block.sourceEnd);
    const middle = replacement === null ? [] : replacement.split('\n');
    if (middle.length === 0) {
      // 블록 삭제 시 블록 사이 구분용 빈 줄이 남지 않게 정리한다
      while (after.length > 0 && after[0].trim() === '') {
        after.shift();
      }
      while (before.length > 0 && before[before.length - 1].trim() === '') {
        before.pop();
      }
      if (before.length > 0 && after.length > 0) {
        before.push('');
      }
    }
    onChange?.([...before, ...middle, ...after].join('\n'));
  };

  const startEditing = (index: number) => {
    const block = blocks[index];
    setDraft(lines.slice(block.sourceStart, block.sourceEnd).join('\n'));
    setEditing({index, base: value});
  };

  // 적는 대로 부모에게 알린다. 칸을 닫을 때만 알리면 저장 단추가 꺼져 있고, 창을 닫을 때 경고도 뜨지 않는다.
  const changeDraft = (index: number, text: string) => {
    setDraft(text);
    replaceBlock(index, text.trim() === '' ? null : text);
  };

  const moveBlock = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= blocks.length) {
      return;
    }
    const sources = blocks.map(block =>
      lines.slice(block.sourceStart, block.sourceEnd).join('\n')
    );
    const [moved] = sources.splice(index, 1);
    sources.splice(target, 0, moved);
    onChange?.(sources.join('\n\n'));
  };

  const appendBlock = (snippet: string) => {
    const trimmed = value.replace(/\n+$/, '');
    onChange?.(trimmed === '' ? snippet : `${trimmed}\n\n${snippet}`);
  };

  const handleAppendChange = (text: string) => {
    setAppendText(text);
    // 슬래시 메뉴 방향 결정: 스크롤 컨테이너 안에서 입력 줄 위 공간이
    // 메뉴 높이보다 좁으면 (문서 상단 등) 입력 줄 아래로 연다
    const container = containerRef.current;
    const row = appendRowRef.current;
    if (text.startsWith('/') && container && row) {
      const spaceAbove =
        row.getBoundingClientRect().top - container.getBoundingClientRect().top;
      setSlashOpensDown(spaceAbove < SLASH_MENU_SPACE);
    }
  };

  const handleAppendKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (
      event.key === 'Enter' &&
      appendText.trim() !== '' &&
      !appendText.startsWith('/')
    ) {
      appendBlock(appendText);
      setAppendText('');
    }
    if (event.key === 'Escape') {
      setAppendText('');
    }
  };

  const slashQuery = appendText.startsWith('/')
    ? appendText.slice(1).trim().toLowerCase()
    : null;
  const runSlashCommand = (command: SlashCommand) => {
    if (command.popup) {
      onRequestInsert?.(command.popup);
    } else if (command.snippet) {
      appendBlock(command.snippet);
    }
  };

  const slashItems: SlashMatch[] = [
    ...SLASH_COMMANDS.filter(
      command => !(command.popup && hiddenInsertKinds?.includes(command.popup))
    ).map(command => ({
      key: command.key,
      label: t(command.labelKey),
      icon: command.icon,
      run: () => runSlashCommand(command),
    })),
    ...(extraSlashCommands ?? []).map(command => ({
      key: command.key,
      label: command.label,
      icon: command.icon ?? Plus,
      run: command.onSelect,
    })),
  ];
  const slashMatches =
    slashQuery === null
      ? []
      : slashItems.filter(
          item =>
            item.key.toLowerCase().includes(slashQuery) ||
            item.label.toLowerCase().includes(slashQuery)
        );

  const selectSlashItem = (item: SlashMatch) => {
    setAppendText('');
    item.run();
  };

  return (
    <div ref={containerRef} className="h-full overflow-y-auto bg-background">
      <div className="mx-auto flex min-h-full w-full max-w-3xl flex-col px-4 py-4">
        <div className="flex-1 space-y-1">
          {blocks.map((block, index) => {
            if (editingIndex === index) {
              return (
                <textarea
                  key={`edit-${index}`}
                  ref={editRef}
                  value={draft}
                  onChange={event => changeDraft(index, event.target.value)}
                  onBlur={() => setEditing(null)}
                  onKeyDown={event => {
                    if (event.key === 'Escape') {
                      event.preventDefault();
                      setEditing(null);
                    }
                    if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
                      event.preventDefault();
                      setEditing(null);
                    }
                  }}
                  aria-label={t('wikiEditor.editBlock')}
                  className="w-full resize-none rounded border border-primary/50 bg-muted/30 p-2 font-mono text-sm outline-none"
                />
              );
            }
            return (
              <div
                key={`block-${index}`}
                className="group relative rounded py-0.5 pl-9 pr-1 hover:bg-muted/40"
              >
                {/* 핸들을 왼쪽 거터(pl-9) 안에 두어 스크롤 클리핑과 호버 끊김을 막는다 */}
                <div className="absolute left-0 top-0.5 z-10 hidden flex-col gap-0.5 rounded-md border bg-background p-0.5 shadow-sm group-hover:flex">
                  <button
                    type="button"
                    aria-label={t('wikiEditor.moveUp')}
                    onClick={() => moveBlock(index, -1)}
                    className="rounded p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground"
                  >
                    <ArrowUp className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    aria-label={t('wikiEditor.moveDown')}
                    onClick={() => moveBlock(index, 1)}
                    className="rounded p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground"
                  >
                    <ArrowDown className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    aria-label={t('wikiEditor.deleteBlock')}
                    onClick={() => replaceBlock(index, null)}
                    className="rounded p-0.5 text-muted-foreground hover:bg-muted hover:text-destructive"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => startEditing(index)}
                  onKeyDown={event => {
                    if (event.key === 'Enter') {
                      startEditing(index);
                    }
                  }}
                  className="cursor-text"
                >
                  <MarkdownView
                    markdown={lines
                      .slice(block.sourceStart, block.sourceEnd)
                      .join('\n')}
                    existingTitles={existingTitles}
                    onWikiLinkClick={onWikiLinkClick}
                    resolveImageSrc={resolveImageSrc}
                    directiveRenderers={directiveRenderers}
                  />
                </div>
              </div>
            );
          })}
        </div>

        <div ref={appendRowRef} className="relative mt-2 shrink-0">
          {slashMatches.length > 0 && (
            <div
              className={`absolute left-0 z-20 max-h-72 w-64 overflow-y-auto rounded-md border bg-popover p-1 shadow-md ${
                slashOpensDown ? 'top-full mt-1' : 'bottom-full mb-1'
              }`}
            >
              {slashMatches.map(item => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => selectSlashItem(item)}
                    className="flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-sm hover:bg-muted"
                  >
                    <Icon className="h-4 w-4 shrink-0 text-muted-foreground" />
                    {item.label}
                  </button>
                );
              })}
            </div>
          )}
          <div className="flex items-center gap-2 pl-3 text-muted-foreground">
            <Plus className="h-4 w-4 shrink-0" aria-label={t('wikiEditor.addBlock')} />
            <input
              value={appendText}
              onChange={event => handleAppendChange(event.target.value)}
              onKeyDown={handleAppendKeyDown}
              placeholder={t('wikiEditor.blockPlaceholder')}
              className="w-full bg-transparent py-1 text-sm outline-none placeholder:text-muted-foreground/60"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
