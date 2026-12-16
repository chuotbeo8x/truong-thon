import { useTranslation } from 'react-i18next';

import { Button, useToast, type ButtonProps } from '@/components/ui';
import { Send } from '@/components/ui/icons';
import { shareLink } from '@/lib/share';

/** "Chia sẻ lên Zalo": sends a page's link, with a line saying what it is, or copies it when sharing isn't available. */
export function ShareButton({
  url,
  text,
  label,
  variant = 'secondary',
  ...props
}: { url: string; text?: string; label?: string } & Omit<ButtonProps, 'label' | 'onPress'>) {
  const { t } = useTranslation();
  const toast = useToast();
  const share = async () => {
    const result = await shareLink(url, text);
    if (result === 'copied') toast(t('share.copied'));
    else if (result === 'failed') toast(t('share.failed'));
  };
  return (
    <Button
      {...props}
      variant={variant}
      icon={Send}
      label={label ?? t('actions.shareZalo')}
      onPress={() => void share()}
    />
  );
}
