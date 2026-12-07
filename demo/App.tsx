import {useRef} from 'react';

import {Toaster} from 'sonner';

import EmptyState from '~/chrome/EmptyState';
import {useIsDark} from '~/chrome/theme';
import TopBar from '~/chrome/TopBar';

/** 데모 앱: `.md` 파일을 놓으면 브라우저 메모리에서 보고 · 고치고 · 발표한다(docs/guides/demo-app.md). */
export default function App() {
  const dark = useIsDark();
  const fileInput = useRef<HTMLInputElement>(null);
  const addFiles = () => fileInput.current?.click();

  return (
    <div className="flex h-full flex-col bg-background text-foreground">
      <TopBar onAddFiles={addFiles} />
      <main className="flex min-h-0 flex-1 flex-col">
        <EmptyState onAddFiles={addFiles} />
      </main>
      <input
        ref={fileInput}
        type="file"
        multiple
        hidden
        data-testid="file-input"
        accept=".md,.markdown,.txt"
      />
      <Toaster theme={dark ? 'dark' : 'light'} position="bottom-right" richColors />
    </div>
  );
}
