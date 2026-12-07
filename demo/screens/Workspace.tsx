import {useMemo, useState} from 'react';

import {Code, Eye, LayoutTemplate, Presentation} from 'lucide-react';
import {useTranslation} from 'react-i18next';

import {collectHeadings, parseMarkdown, wikiTitleKey} from '@cvprun/markdown';
import {
  MarkdownTextEditor,
  MarkdownVisualEditor,
  type WikiInsertKind,
} from '@cvprun/markdown/editor';
import {MarkdownView} from '@cvprun/markdown/react';

import MissingPageDialog from '~/chrome/MissingPageDialog';
import InsertDialogs from '~/screens/InsertDialogs';
import {appendSnippet} from '~/screens/snippets';
import {
  createDocument,
  type DemoDocument,
  documentsStore,
  type DocumentsState,
  findByTitle,
  findImage,
  openDocument,
  updateSource,
} from '~/store/documents';
import {cn} from '~/ui/cn';

export type WorkspaceMode = 'view' | 'visual' | 'source';

const MODES = [
  {value: 'view', icon: Eye},
  {value: 'visual', icon: LayoutTemplate},
  {value: 'source', icon: Code},
] as const;

export interface WorkspaceProps {
  state: DocumentsState;
  doc: DemoDocument;
  mode: WorkspaceMode;
  onModeChange: (mode: WorkspaceMode) => void;
  onPresent: () => void;
}

/** 문서 목록 · 방식 전환(보기 · 비주얼 · 원문) · 목차 · 위키링크 이동 · 삽입 대화상자. */
export default function Workspace({
  state,
  doc,
  mode,
  onModeChange,
  onPresent,
}: WorkspaceProps) {
  const {t} = useTranslation();
  const [insertKind, setInsertKind] = useState<WikiInsertKind | null>(null);
  const [missingTitle, setMissingTitle] = useState<string | null>(null);

  const existingTitles = useMemo(
    () => new Set(state.documents.map(d => wikiTitleKey(d.title))),
    [state.documents]
  );
  const headings = useMemo(
    () => collectHeadings(parseMarkdown(doc.source)).filter(h => h.level <= 3),
    [doc.source]
  );
  const resolveImageSrc = (src: string) => findImage(state, src)?.url ?? src;
  const onWikiLinkClick = (target: string) => {
    const found = findByTitle(state, target);
    if (found) openDocument(documentsStore, found.id);
    else setMissingTitle(target);
  };
  const onChange = (source: string) => updateSource(documentsStore, doc.id, source);
  const view = (
    <MarkdownView
      markdown={doc.source}
      existingTitles={existingTitles}
      onWikiLinkClick={onWikiLinkClick}
      resolveImageSrc={resolveImageSrc}
      headingAnchors
    />
  );

  return (
    <div className="flex min-h-0 flex-1">
      <nav
        aria-label={t('workspace.documents')}
        className="hidden w-56 shrink-0 flex-col gap-0.5 overflow-y-auto border-r p-2 sm:flex"
      >
        <p className="px-2 pb-1 text-xs font-medium text-muted-foreground">
          {t('workspace.documents')}
        </p>
        {state.documents.map(d => (
          <button
            key={d.id}
            type="button"
            aria-current={d.id === doc.id ? 'page' : undefined}
            onClick={() => openDocument(documentsStore, d.id)}
            className={cn(
              'flex items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm hover:bg-accent',
              d.id === doc.id && 'bg-accent font-medium'
            )}
          >
            <span className="min-w-0 flex-1 truncate">{d.title}</span>
            {d.dirty && (
              <span
                role="img"
                aria-label={t('workspace.unsaved')}
                className="size-1.5 shrink-0 rounded-full bg-primary"
              />
            )}
          </button>
        ))}
      </nav>

      <section className="flex min-w-0 flex-1 flex-col">
        <div className="flex flex-wrap items-center gap-2 border-b px-3 py-1.5">
          <h2 className="mr-auto truncate text-sm font-semibold">{doc.title}</h2>
          <div
            role="group"
            aria-label={t('workspace.mode.label')}
            className="flex rounded-md border p-0.5"
          >
            {MODES.map(({value, icon: Icon}) => (
              <button
                key={value}
                type="button"
                aria-pressed={mode === value}
                onClick={() => onModeChange(value)}
                className={cn(
                  'flex items-center gap-1.5 rounded px-2 py-1 text-xs [&_svg]:size-3.5',
                  mode === value
                    ? 'bg-accent font-medium text-accent-foreground'
                    : 'text-muted-foreground hover:text-foreground'
                )}
              >
                <Icon aria-hidden />
                {t(`workspace.mode.${value}`)}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={onPresent}
            className="flex items-center gap-1.5 rounded-md border px-2 py-1 text-xs hover:bg-accent [&_svg]:size-3.5"
          >
            <Presentation aria-hidden />
            {t('workspace.present')}
          </button>
        </div>

        {mode === 'view' && (
          <div className="flex min-h-0 flex-1">
            <div className="min-w-0 flex-1 overflow-y-auto">
              <article className="mx-auto max-w-3xl px-6 py-6">{view}</article>
            </div>
            {headings.length > 0 && (
              <nav
                aria-label={t('workspace.toc')}
                className="hidden w-56 shrink-0 overflow-y-auto border-l p-3 text-sm lg:block"
              >
                <p className="pb-2 text-xs font-medium text-muted-foreground">
                  {t('workspace.toc')}
                </p>
                <ul className="space-y-1">
                  {headings.map(h => (
                    <li key={h.id} style={{paddingLeft: `${(h.level - 1) * 0.75}rem`}}>
                      <button
                        type="button"
                        onClick={() =>
                          document
                            .getElementById(h.id)
                            ?.scrollIntoView({behavior: 'smooth', block: 'start'})
                        }
                        className="text-left text-muted-foreground hover:text-foreground"
                      >
                        {h.text}
                      </button>
                    </li>
                  ))}
                </ul>
              </nav>
            )}
          </div>
        )}

        {mode === 'visual' && (
          <div className="min-h-0 flex-1">
            <MarkdownVisualEditor
              value={doc.source}
              onChange={onChange}
              existingTitles={existingTitles}
              onWikiLinkClick={onWikiLinkClick}
              resolveImageSrc={resolveImageSrc}
              onRequestInsert={setInsertKind}
            />
          </div>
        )}

        {mode === 'source' && (
          <div className="grid min-h-0 flex-1 lg:grid-cols-2">
            <div className="min-h-0 overflow-hidden">
              <MarkdownTextEditor value={doc.source} onChange={onChange} />
            </div>
            <aside
              aria-label={t('workspace.preview')}
              className="hidden min-h-0 overflow-y-auto border-l px-6 py-6 lg:block"
            >
              {view}
            </aside>
          </div>
        )}
      </section>

      <InsertDialogs
        kind={insertKind}
        onClose={() => setInsertKind(null)}
        onInsert={snippet => onChange(appendSnippet(doc.source, snippet))}
      />
      <MissingPageDialog
        title={missingTitle}
        onCancel={() => setMissingTitle(null)}
        onCreate={title => {
          createDocument(documentsStore, title);
          setMissingTitle(null);
        }}
      />
    </div>
  );
}
