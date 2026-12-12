import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useController, type Control, type FieldValues, type Path } from 'react-hook-form';

import { FormField, Input } from '@/components/ui';
import { parseAmount } from '@/lib/dates';
import { useErrorText } from '@/hooks/use-error-text';

function group(amount: number | null): string {
  return amount === null ? '' : new Intl.NumberFormat('vi-VN').format(amount);
}

/** Money in đồng, shown with dots as people write it ("200.000"); the form keeps a number. */
export function MoneyField<T extends FieldValues, TOut extends FieldValues = T>({
  control,
  name,
  label,
  hint,
  optional,
}: {
  control: Control<T, unknown, TOut>;
  name: Path<T>;
  label: string;
  hint?: string;
  optional?: boolean;
}) {
  const { t } = useTranslation();
  const errorText = useErrorText();
  const { field, fieldState } = useController({ control, name });
  const [text, setText] = useState(() => group(field.value as number | null));
  const error = errorText(fieldState.error?.message);
  return (
    <FormField label={label} optionalLabel={optional ? t('form.optional') : undefined} hint={hint} error={error}>
      <Input
        value={text}
        inputMode="numeric"
        keyboardType="number-pad"
        accessibilityLabel={label}
        placeholder={t('form.moneyExample')}
        invalid={!!error}
        onChangeText={(value) => {
          const amount = parseAmount(value);
          setText(group(amount));
          field.onChange(amount);
        }}
        onBlur={field.onBlur}
      />
    </FormField>
  );
}
