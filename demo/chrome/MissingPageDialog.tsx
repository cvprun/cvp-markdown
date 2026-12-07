import {useTranslation} from 'react-i18next';

import {Button} from '~/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '~/ui/dialog';

/** 끊어진 위키링크를 눌렀을 때: 그 제목의 새 문서를 만들지 묻는다. */
export default function MissingPageDialog({
  title,
  onCancel,
  onCreate,
}: {
  /** 없는 문서의 제목. `null` 이면 닫혀 있다. */
  title: string | null;
  onCancel: () => void;
  onCreate: (title: string) => void;
}) {
  const {t} = useTranslation();
  return (
    <Dialog open={title !== null} onOpenChange={open => !open && onCancel()}>
      <DialogContent closeLabel={t('common.close')}>
        <DialogHeader>
          <DialogTitle>{t('missing.title', {title})}</DialogTitle>
          <DialogDescription>{t('missing.description')}</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" onClick={onCancel}>
            {t('common.cancel')}
          </Button>
          <Button onClick={() => title !== null && onCreate(title)}>
            {t('missing.create')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
