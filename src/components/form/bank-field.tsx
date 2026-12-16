import { Search } from '@/components/ui/icons';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useController, type Control, type FieldValues, type Path } from 'react-hook-form';
import { Pressable, View } from 'react-native';

import { BANKS, findBank, removeVietnameseMarks } from '@/core';
import { FormField, Icon, Input, ListItem, Sheet, Text } from '@/components/ui';
import { useErrorText } from '@/hooks/use-error-text';
import { cn } from '@/lib/cn';

/** Pick the fund's bank from the VietQR list, with a search box. */
export function BankField<T extends FieldValues, TOut extends FieldValues = T>({ control, name, label }: { control: Control<T, unknown, TOut>; name: Path<T>; label: string }) {
  const { t } = useTranslation();
  const errorText = useErrorText();
  const { field, fieldState } = useController({ control, name });
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const bank = findBank((field.value as string | undefined) ?? '');
  const error = errorText(fieldState.error?.message);

  const matches = useMemo(() => {
    const q = removeVietnameseMarks(query).toLowerCase().trim();
    return q ? BANKS.filter((b) => b.shortName.toLowerCase().includes(q)) : BANKS;
  }, [query]);

  return (
    <FormField label={label} error={error}>
      <Pressable
        role="button"
        accessibilityLabel={label}
        onPress={() => setOpen(true)}
        className={cn(
          'min-h-12 justify-center rounded-md border border-border bg-surface px-3',
          error && 'border-danger',
        )}
      >
        <Text className={cn(!bank && 'text-text-muted')}>{bank ? bank.shortName : t('form.pickBank')}</Text>
      </Pressable>
      <Sheet open={open} onClose={() => setOpen(false)} title={t('form.pickBank')}>
        <View className="flex-row items-center gap-2">
          <Icon as={Search} tone="muted" size={20} />
          <Input
            value={query}
            onChangeText={setQuery}
            placeholder={t('form.searchBank')}
            accessibilityLabel={t('form.searchBank')}
            className="flex-1"
            autoFocus
          />
        </View>
        <View>
          {matches.map((b) => (
            <ListItem
              key={b.bin}
              title={b.shortName}
              onPress={() => {
                field.onChange(b.bin);
                setOpen(false);
                setQuery('');
              }}
              className={cn('rounded-md', b.bin === field.value && 'bg-primary/10')}
            />
          ))}
        </View>
      </Sheet>
    </FormField>
  );
}
