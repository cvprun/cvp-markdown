import Hint from '@/ui/Hint';
import {Button} from '@/ui/button';
import {Checkbox} from '@/ui/checkbox';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/ui/dialog';
import {Label} from '@/ui/label';
import {Textarea} from '@/ui/textarea';
import MathView from '@/components/MathView';
import {useMarkdownI18n} from '@/i18n/useMarkdownI18n';
import {LATEX_PALETTE} from '@/lib/latex';

export interface MathEditorDialogProps {
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  tex?: string;
  onTexChange?: (tex: string) => void;
  /** true 면 $$ 블록 수식, false 면 인라인 $ 수식으로 삽입 */
  displayMode?: boolean;
  onDisplayModeChange?: (display: boolean) => void;
  onInsert?: () => void;
}

/** LaTeX 수식을 라이브 프리뷰와 심볼 팔레트로 편집하는 팝업 */
export default function MathEditorDialog({
  open = false,
  onOpenChange,
  tex = '',
  onTexChange,
  displayMode = true,
  onDisplayModeChange,
  onInsert,
}: MathEditorDialogProps) {
  const {t} = useMarkdownI18n();

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{t('mathEditor.title')}</DialogTitle>
          <DialogDescription>{t('mathEditor.description')}</DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-2">
            <Label>{t('mathEditor.palette')}</Label>
            <div className="flex flex-wrap gap-1">
              {LATEX_PALETTE.map(([symbol, snippet]) => (
                <Hint key={snippet} label={snippet}>
                  <button
                    type="button"
                    onClick={() =>
                      onTexChange?.(tex === '' ? snippet : `${tex} ${snippet}`)
                    }
                    className="rounded border px-1.5 py-0.5 text-sm hover:bg-muted"
                  >
                    {symbol}
                  </button>
                </Hint>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="math-tex">{t('mathEditor.inputLabel')}</Label>
            <Textarea
              id="math-tex"
              value={tex}
              onChange={event => onTexChange?.(event.target.value)}
              rows={3}
              spellCheck={false}
              className="font-mono"
            />
          </div>

          <div className="flex items-center gap-2">
            <Checkbox
              id="math-display"
              checked={displayMode}
              onCheckedChange={checked => onDisplayModeChange?.(checked === true)}
            />
            <Label htmlFor="math-display">{t('mathEditor.displayMode')}</Label>
          </div>

          <div className="space-y-2">
            <Label>{t('mathEditor.preview')}</Label>
            <div className="min-h-16 rounded-md border bg-muted/30 p-3">
              <MathView tex={tex} display={displayMode} />
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange?.(false)}>
            {t('mathEditor.cancel')}
          </Button>
          <Button onClick={onInsert} disabled={tex.trim() === ''}>
            {t('mathEditor.insert')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
