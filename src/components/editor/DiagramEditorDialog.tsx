import {Button} from '@/ui/button';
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
import DiagramView from '@/components/DiagramView';
import {useMarkdownI18n} from '@/i18n/useMarkdownI18n';
import {DIAGRAM_TEMPLATES} from '@/lib/mermaid-lite';

const TEMPLATE_LABEL_KEYS: Record<string, string> = {
  flowchart: 'diagramEditor.templateFlowchart',
  sequence: 'diagramEditor.templateSequence',
};

export interface DiagramEditorDialogProps {
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  source?: string;
  onSourceChange?: (source: string) => void;
  onInsert?: () => void;
}

/** Mermaid 서브셋 다이어그램을 라이브 프리뷰로 편집하는 팝업 */
export default function DiagramEditorDialog({
  open = false,
  onOpenChange,
  source = '',
  onSourceChange,
  onInsert,
}: DiagramEditorDialogProps) {
  const {t} = useMarkdownI18n();

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{t('diagramEditor.title')}</DialogTitle>
          <DialogDescription>{t('diagramEditor.description')}</DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="flex items-center gap-2">
            <Label>{t('diagramEditor.templates')}</Label>
            {DIAGRAM_TEMPLATES.map(([key, template]) => (
              <Button
                key={key}
                variant="outline"
                size="sm"
                onClick={() => onSourceChange?.(template)}
              >
                {t(TEMPLATE_LABEL_KEYS[key] ?? 'diagramEditor.templates')}
              </Button>
            ))}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="diagram-source">{t('diagramEditor.inputLabel')}</Label>
              <Textarea
                id="diagram-source"
                value={source}
                onChange={event => onSourceChange?.(event.target.value)}
                rows={10}
                spellCheck={false}
                className="font-mono text-xs"
              />
            </div>
            <div className="space-y-2">
              <Label>{t('diagramEditor.preview')}</Label>
              <div className="min-h-40 overflow-auto rounded-md border bg-muted/30 p-2">
                <DiagramView source={source} />
              </div>
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange?.(false)}>
            {t('diagramEditor.cancel')}
          </Button>
          <Button onClick={onInsert} disabled={source.trim() === ''}>
            {t('diagramEditor.insert')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
