import {Loader2Icon} from 'lucide-react';

import {useMarkdownI18n} from '@/i18n/useMarkdownI18n';
import {cn} from '@/ui/cn';

function Spinner({className, ...props}: React.ComponentProps<'svg'>) {
  const {t} = useMarkdownI18n();
  return (
    <Loader2Icon
      role="status"
      aria-label={t('common.loading')}
      className={cn('size-4 animate-spin', className)}
      {...props}
    />
  );
}

export {Spinner};
