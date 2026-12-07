import {HelpCircle} from 'lucide-react';

import {Button} from '@/ui/button';
import {Popover, PopoverContent, PopoverTrigger} from '@/ui/popover';
import {useMarkdownI18n} from '@/i18n/useMarkdownI18n';

const LAYOUTS = [
  'cover',
  'section',
  'center',
  'two-cols',
  'image-left',
  'image-right',
  'quote',
  'end',
  'default',
];

const TRANSITIONS = [
  'slide-left',
  'slide-right',
  'slide-up',
  'slide-down',
  'fade',
  'zoom',
  'none',
];

const EXAMPLE = `---
layout: cover
transition: fade
---

# 제목

---

## 다음 슬라이드`;

function Chips({items}: {items: string[]}) {
  return (
    <div className="flex flex-wrap gap-1">
      {items.map(item => (
        <code
          key={item}
          className="rounded bg-muted px-1.5 py-0.5 text-[11px] text-foreground"
        >
          {item}
        </code>
      ))}
    </div>
  );
}

/** 발표 슬라이드 문법을 요약해 보여주는 도움말 팝오버. 위키 페이지 발표 버튼 옆. */
export default function SlidesSyntaxHelp() {
  const {t} = useMarkdownI18n();

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="h-8 w-8"
          aria-label={t('wikiSlides.help')}
        >
          <HelpCircle className="h-4 w-4" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-96 space-y-3 text-sm">
        <p className="font-semibold">{t('wikiSlides.helpTitle')}</p>
        <p className="text-muted-foreground">{t('wikiSlides.helpIntro')}</p>
        <pre className="overflow-x-auto rounded-md bg-muted p-2 text-xs leading-relaxed">
          {EXAMPLE}
        </pre>
        <div className="space-y-1">
          <p className="text-xs font-medium text-muted-foreground">
            {t('wikiSlides.helpLayouts')}
          </p>
          <Chips items={LAYOUTS} />
        </div>
        <div className="space-y-1">
          <p className="text-xs font-medium text-muted-foreground">
            {t('wikiSlides.helpTransitions')}
          </p>
          <Chips items={TRANSITIONS} />
        </div>
        <p className="text-xs text-muted-foreground">{t('wikiSlides.helpColumns')}</p>
        <p className="text-xs text-muted-foreground">{t('wikiSlides.helpFit')}</p>
        <p className="text-xs text-muted-foreground">{t('wikiSlides.helpNotes')}</p>
      </PopoverContent>
    </Popover>
  );
}
