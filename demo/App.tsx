import {lazy, Suspense, useCallback, useRef, useState} from 'react';

import {useTranslation} from 'react-i18next';
import {toast, Toaster} from 'sonner';

import ClearDialog from '~/chrome/ClearDialog';
import {downloadText, markdownFileName} from '~/chrome/download';
import DropOverlay from '~/chrome/DropOverlay';
import EmptyState from '~/chrome/EmptyState';
import {useIsDark} from '~/chrome/theme';
import TopBar from '~/chrome/TopBar';
import {useFileDrop} from '~/chrome/useFileDrop';
import {useLeaveGuard} from '~/chrome/useLeaveGuard';
import {type DemoSampleSet, fetchSampleSet} from '~/intake/demo-samples';
import {ACCEPT, ingestFiles, type IngestSummary} from '~/intake/ingest';
import type {WorkspaceMode} from '~/screens/Workspace';
import {
  clearAll,
  documentsStore,
  hasUnsaved,
  markExported,
  useDocuments,
} from '~/store/documents';

type T = ReturnType<typeof useTranslation>['t'];

// 보기 · 편집기와 발표 화면은 처음 쓸 때 읽는다.
const Workspace = lazy(() => import('~/screens/Workspace'));
const Present = lazy(() => import('~/screens/Present'));

/** 받은 결과를 토스트로 알린다. */
function announce(summary: IngestSummary, t: T) {
  const {added, duplicates, images, imageDuplicates, skipped} = summary;
  if (added.length > 0) toast.success(t('intake.added', {count: added.length}));
  if (images > 0) toast.success(t('intake.images', {count: images}));
  const taken = [...duplicates, ...imageDuplicates];
  if (taken.length > 0) {
    toast.warning(
      t('intake.duplicates', {count: taken.length, files: taken.join(', ')})
    );
  }
  if (skipped.length > 0) {
    toast.error(
      t('intake.skipped', {count: skipped.length, files: skipped.join(', ')})
    );
  }
  if (added.length + images + taken.length + skipped.length === 0) {
    toast.message(t('intake.nothing'));
  }
}

/** 데모 앱: `.md` 파일을 놓으면 브라우저 메모리에서 보고 · 고치고 · 발표한다(docs/guides/demo-app.md). */
export default function App() {
  const {t} = useTranslation();
  const state = useDocuments();
  const dark = useIsDark();
  const [mode, setMode] = useState<WorkspaceMode>('view');
  const [presenting, setPresenting] = useState(false);
  const [clearOpen, setClearOpen] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const addFiles = () => fileInput.current?.click();

  useLeaveGuard(hasUnsaved(state));

  const ingest = useCallback(
    (files: File[]) =>
      ingestFiles(documentsStore, files).then(summary => announce(summary, t)),
    [t]
  );
  const onFiles = useCallback((files: File[]) => void ingest(files), [ingest]);
  const pickSample = (set: DemoSampleSet) =>
    fetchSampleSet(set)
      .then(ingest)
      .catch(() => {
        toast.error(
          t('demoSamples.failed', {name: t(`demoSamples.sets.${set.id}.name`)})
        );
      });
  const {dragging} = useFileDrop(onFiles);

  const doc = state.documents.find(d => d.id === state.openId);

  const exportDocument = () => {
    if (!doc) return;
    const file = markdownFileName(doc.title);
    downloadText(file, doc.source);
    markExported(documentsStore, doc.id);
    toast.success(t('export.done', {file}));
  };

  return (
    <div className="flex h-full flex-col bg-background text-foreground">
      <TopBar
        hasDocuments={state.documents.length > 0}
        onAddFiles={addFiles}
        onExport={exportDocument}
        onClearAll={() => setClearOpen(true)}
      />
      <main className="flex min-h-0 flex-1 flex-col">
        {doc ? (
          <Suspense fallback={null}>
            <Workspace
              state={state}
              doc={doc}
              mode={mode}
              onModeChange={setMode}
              onPresent={() => setPresenting(true)}
            />
            {presenting && (
              <Present state={state} doc={doc} onClose={() => setPresenting(false)} />
            )}
          </Suspense>
        ) : (
          <EmptyState onAddFiles={addFiles} onPickSample={pickSample} />
        )}
      </main>
      <input
        ref={fileInput}
        type="file"
        multiple
        hidden
        data-testid="file-input"
        accept={ACCEPT}
        onChange={e => {
          const files = [...(e.target.files ?? [])];
          e.target.value = '';
          if (files.length > 0) onFiles(files);
        }}
      />
      {dragging && <DropOverlay />}
      <ClearDialog
        open={clearOpen}
        onOpenChange={setClearOpen}
        onConfirm={() => {
          setPresenting(false);
          clearAll(documentsStore);
        }}
      />
      <Toaster theme={dark ? 'dark' : 'light'} position="bottom-right" richColors />
    </div>
  );
}
