import {useMemo} from 'react';

import {wikiTitleKey} from '@cvprun/markdown';
import {SlideDeck} from '@cvprun/markdown/slides';

import {
  type DemoDocument,
  documentsStore,
  type DocumentsState,
  findImage,
  setInk,
} from '~/store/documents';

export interface PresentProps {
  state: DocumentsState;
  doc: DemoDocument;
  onClose: () => void;
}

/**
 * 발표: `SlideDeck` 을 화면 전체에 그린다. 마칠 때 잉크를 유지하면 문서에 둔다(새로 고치면 사라진다). 다음
 * 발표는 그 잉크로 시작한다.
 */
export default function Present({state, doc, onClose}: PresentProps) {
  const existingTitles = useMemo(
    () => new Set(state.documents.map(d => wikiTitleKey(d.title))),
    [state.documents]
  );
  return (
    <SlideDeck
      markdown={doc.source}
      existingTitles={existingTitles}
      resolveImageSrc={src => findImage(state, src)?.url ?? src}
      initialInk={doc.ink}
      onSaveInk={ink => {
        setInk(documentsStore, doc.id, ink);
        return Promise.resolve();
      }}
      onClose={onClose}
    />
  );
}
