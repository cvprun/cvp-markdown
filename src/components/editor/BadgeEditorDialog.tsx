import {Button} from '@/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/ui/dialog';
import {Input} from '@/ui/input';
import {Label} from '@/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/ui/select';
import Badge from '@/components/Badge';
import {useMarkdownI18n} from '@/i18n/useMarkdownI18n';

const BADGE_COLOR_CHOICES = [
  'blue',
  'green',
  'red',
  'orange',
  'yellow',
  'purple',
  'pink',
  'cyan',
  'gray',
] as const;

export interface BadgeEditorDialogProps {
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  label?: string;
  onLabelChange?: (label: string) => void;
  message?: string;
  onMessageChange?: (message: string) => void;
  color?: string;
  onColorChange?: (color: string) => void;
  onInsert?: () => void;
}

/** `:badge[label|message|color]` 스니펫을 구성하는 뱃지 편집 팝업 */
export default function BadgeEditorDialog({
  open = false,
  onOpenChange,
  label = '',
  onLabelChange,
  message = '',
  onMessageChange,
  color = 'blue',
  onColorChange,
  onInsert,
}: BadgeEditorDialogProps) {
  const {t} = useMarkdownI18n();

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t('badgeEditor.title')}</DialogTitle>
          <DialogDescription>{t('badgeEditor.description')}</DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="badge-label">{t('badgeEditor.labelLabel')}</Label>
              <Input
                id="badge-label"
                value={label}
                onChange={event => onLabelChange?.(event.target.value)}
                placeholder={t('badgeEditor.labelPlaceholder')}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="badge-message">{t('badgeEditor.messageLabel')}</Label>
              <Input
                id="badge-message"
                value={message}
                onChange={event => onMessageChange?.(event.target.value)}
                placeholder={t('badgeEditor.messagePlaceholder')}
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label>{t('badgeEditor.colorLabel')}</Label>
            <Select value={color} onValueChange={value => onColorChange?.(value)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {BADGE_COLOR_CHOICES.map(choice => (
                  <SelectItem key={choice} value={choice}>
                    {choice}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label>{t('badgeEditor.preview')}</Label>
            <div className="rounded-md border bg-muted/30 p-3">
              <Badge label={label} message={message} color={color} />
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange?.(false)}>
            {t('badgeEditor.cancel')}
          </Button>
          <Button onClick={onInsert} disabled={message.trim() === ''}>
            {t('badgeEditor.insert')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
