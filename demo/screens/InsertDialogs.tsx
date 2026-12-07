import {useState} from 'react';

import {
  BadgeEditorDialog,
  DiagramEditorDialog,
  MathEditorDialog,
  type WikiInsertKind,
} from '@cvprun/markdown/editor';

export interface InsertDialogsProps {
  /** 열 대화상자. `null` 이면 모두 닫혀 있다. */
  kind: WikiInsertKind | null;
  onClose: () => void;
  /** 고른 내용을 마크다운 조각으로 넘긴다. 문서 끝에 새 블록으로 붙이는 일은 부르는 쪽이 한다. */
  onInsert: (snippet: string) => void;
}

/**
 * 라이브러리의 삽입 대화상자 셋(수식 · 다이어그램 · 배지). 대화상자는 값을 들지 않으므로 host 가 값을 들고,
 * 넣을 때 마크다운 조각을 만든다. 열 때마다 값을 비운다(`kind` 가 바뀌면 `key` 로 다시 만든다).
 */
export default function InsertDialogs({kind, onClose, onInsert}: InsertDialogsProps) {
  return (
    <InsertDialogsBody
      key={kind ?? 'none'}
      kind={kind}
      onClose={onClose}
      onInsert={onInsert}
    />
  );
}

function InsertDialogsBody({kind, onClose, onInsert}: InsertDialogsProps) {
  const [tex, setTex] = useState('');
  const [display, setDisplay] = useState(true);
  const [diagram, setDiagram] = useState('');
  const [label, setLabel] = useState('');
  const [message, setMessage] = useState('');
  const [color, setColor] = useState('blue');
  const onOpenChange = (open: boolean) => {
    if (!open) onClose();
  };
  const insert = (snippet: string) => {
    onInsert(snippet);
    onClose();
  };

  return (
    <>
      <MathEditorDialog
        open={kind === 'math'}
        onOpenChange={onOpenChange}
        tex={tex}
        onTexChange={setTex}
        displayMode={display}
        onDisplayModeChange={setDisplay}
        onInsert={() => insert(display ? `$$\n${tex}\n$$` : `$${tex}$`)}
      />
      <DiagramEditorDialog
        open={kind === 'diagram'}
        onOpenChange={onOpenChange}
        source={diagram}
        onSourceChange={setDiagram}
        onInsert={() => insert(`\`\`\`mermaid\n${diagram}\n\`\`\``)}
      />
      <BadgeEditorDialog
        open={kind === 'badge'}
        onOpenChange={onOpenChange}
        label={label}
        onLabelChange={setLabel}
        message={message}
        onMessageChange={setMessage}
        color={color}
        onColorChange={setColor}
        onInsert={() => insert(`:badge[${label}|${message}|${color}]`)}
      />
    </>
  );
}
