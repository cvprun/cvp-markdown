import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/ui/dialog';
import {Kbd} from '@/ui/kbd';
import {SLIDESHOW_SHORTCUTS, type SlideshowLabelKey} from '@/constants/slideshow';
import {useMarkdownI18n} from '@/i18n/useMarkdownI18n';

interface SlideShortcutsHelpProps {
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}

/**
 * 발표 단축키 표 (`?` · `F1`).
 *
 * 내용은 전부 `SLIDESHOW_SHORTCUTS` 에서 나온다 — 도움말이 실제 디스패처와 다른
 * 글자를 말하는 사고를 막으려면 표가 하나여야 한다.
 */
export default function SlideShortcutsHelp({
  open = false,
  onOpenChange,
}: SlideShortcutsHelpProps) {
  const {t} = useMarkdownI18n();

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{t('wikiSlides.shortcuts.title')}</DialogTitle>
          <DialogDescription>{t('wikiSlides.shortcuts.intro')}</DialogDescription>
        </DialogHeader>

        <div className="space-y-5">
          {SLIDESHOW_SHORTCUTS.map(group => (
            <section key={group.section} className="space-y-2">
              <h3 className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                {t(group.titleKey as SlideshowLabelKey)}
              </h3>
              <dl className="space-y-1.5">
                {group.rows.map(row => (
                  <div
                    key={`${group.section}-${row.labelKey}`}
                    className="flex items-center justify-between gap-4"
                  >
                    <dt className="text-sm">{t(row.labelKey as SlideshowLabelKey)}</dt>
                    <dd className="flex shrink-0 items-center gap-1">
                      {row.keys.map((key, position) => (
                        <span key={key} className="flex items-center gap-1">
                          {position > 0 && (
                            <span className="text-xs text-muted-foreground">/</span>
                          )}
                          <Kbd>{key}</Kbd>
                        </span>
                      ))}
                    </dd>
                  </div>
                ))}
              </dl>
            </section>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}
