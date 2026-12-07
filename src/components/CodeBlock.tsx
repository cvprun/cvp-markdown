import {useState} from 'react';

import {Check, Copy} from 'lucide-react';

import {useMarkdownI18n} from '@/i18n/useMarkdownI18n';
import {tokenizeCode, type TokenKind} from '@/lib/markdown-highlight';

const TOKEN_CLASSES: Record<TokenKind, string> = {
  keyword: 'text-purple-600 dark:text-purple-400',
  string: 'text-green-700 dark:text-green-400',
  comment: 'text-muted-foreground italic',
  number: 'text-amber-600 dark:text-amber-400',
  literal: 'text-amber-600 dark:text-amber-400',
  function: 'text-blue-600 dark:text-blue-400',
  type: 'text-teal-600 dark:text-teal-400',
  operator: 'text-foreground/70',
  tag: 'text-rose-600 dark:text-rose-400',
  attr: 'text-amber-700 dark:text-amber-300',
  plain: '',
};

export interface CodeBlockProps {
  code?: string;
  lang?: string;
}

/** 자체 토크나이저 기반 syntax highlight 코드 블록 (복사 버튼 포함) */
export default function CodeBlock({code = '', lang = ''}: CodeBlockProps) {
  const {t} = useMarkdownI18n();
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // clipboard 권한이 없으면 조용히 무시
    }
  };

  const tokens = tokenizeCode(code, lang);

  return (
    <div className="group relative my-2 rounded-md border bg-muted/40">
      <div className="flex items-center justify-between border-b px-3 py-1">
        <span className="text-xs text-muted-foreground">{lang || 'text'}</span>
        <button
          type="button"
          onClick={handleCopy}
          aria-label={t('wikiView.copy')}
          className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-xs text-muted-foreground hover:bg-muted hover:text-foreground"
        >
          {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
          {copied ? t('wikiView.copied') : t('wikiView.copy')}
        </button>
      </div>
      <pre className="overflow-x-auto px-3 py-2 text-sm leading-relaxed">
        <code>
          {tokens.map((token, index) =>
            token.kind === 'plain' ? (
              token.text
            ) : (
              <span key={index} className={TOKEN_CLASSES[token.kind]}>
                {token.text}
              </span>
            )
          )}
        </code>
      </pre>
    </div>
  );
}
