import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/ui/alert-dialog';
import {buttonVariants} from '@/ui/button.variants';
import {Spinner} from '@/ui/spinner';
import {useMarkdownI18n} from '@/i18n/useMarkdownI18n';

interface SlideInkKeepDialogProps {
  open?: boolean;
  /** 저장 중 — 버튼을 잠그고 스피너를 보인다. */
  saving?: boolean;
  /** 저장이 실패한 이유. 있으면 다이얼로그를 열어 둔 채 보여 준다. */
  error?: string;
  /** 잉크를 페이지에 남기고 나간다. */
  onKeep?: () => void;
  /** 잉크를 버리고 나간다. */
  onDiscard?: () => void;
  /** 발표로 되돌아간다. */
  onCancel?: () => void;
}

/**
 * 발표를 마칠 때 나타나는 확인 — PowerPoint 의 "잉크 주석을 유지하시겠습니까?".
 *
 * 세 갈래를 모두 둔다. "취소" 가 없으면 실수로 Esc 를 누른 발표자가 필기를
 * 잃거나 저장할지를 그 자리에서 결정해야 한다.
 */
export default function SlideInkKeepDialog({
  open = false,
  saving = false,
  error,
  onKeep,
  onDiscard,
  onCancel,
}: SlideInkKeepDialogProps) {
  const {t} = useMarkdownI18n();

  return (
    <AlertDialog
      open={open}
      onOpenChange={next => {
        if (!next && !saving) {
          onCancel?.();
        }
      }}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{t('wikiSlides.ink.keepTitle')}</AlertDialogTitle>
          <AlertDialogDescription>
            {t('wikiSlides.ink.keepBody')}
          </AlertDialogDescription>
        </AlertDialogHeader>

        {error && <p className="text-sm text-destructive">{error}</p>}

        <AlertDialogFooter>
          {/*
            onClick 을 따로 걸지 않는다 — Radix 가 이 버튼으로도 닫으므로
            onOpenChange 가 이미 취소를 알린다 (Esc·바깥 클릭과 같은 길).
          */}
          <AlertDialogCancel disabled={saving}>{t('common.cancel')}</AlertDialogCancel>
          {/* AlertDialogAction 은 variant prop 을 받지 않고 클래스를 고정한다. */}
          <AlertDialogAction
            disabled={saving}
            className={buttonVariants({variant: 'outline'})}
            onClick={event => {
              // 기본 동작(닫기)을 막아 저장 실패를 보여 줄 자리를 남긴다.
              event.preventDefault();
              onDiscard?.();
            }}
          >
            {t('wikiSlides.ink.discard')}
          </AlertDialogAction>
          <AlertDialogAction
            disabled={saving}
            onClick={event => {
              event.preventDefault();
              onKeep?.();
            }}
          >
            {saving && <Spinner className="mr-2 h-4 w-4" />}
            {t('wikiSlides.ink.keep')}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
