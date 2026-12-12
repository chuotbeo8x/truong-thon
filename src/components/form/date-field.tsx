import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useController, type Control, type FieldValues, type Path } from 'react-hook-form';

import { FormField, Input } from '@/components/ui';
import { parseDayMonthYear, toDayMonthYear } from '@/lib/dates';
import { useErrorText } from '@/hooks/use-error-text';

/**
 * A day typed as "20/12/2026". The form keeps "2026-12-20", null when left empty (optional fields),
 * or the typed text when it is not a real day, so the form's check shows "Ngày chưa đúng".
 */
export function DateField<T extends FieldValues, TOut extends FieldValues = T>({
  control,
  name,
  label,
  optional,
  hint,
}: {
  control: Control<T, unknown, TOut>;
  name: Path<T>;
  label: string;
  optional?: boolean;
  hint?: string;
}) {
  const { t } = useTranslation();
  const errorText = useErrorText();
  const { field, fieldState } = useController({ control, name });
  const initial = field.value as string | null;
  const [text, setText] = useState(() => (initial && /^\d{4}-\d{2}-\d{2}$/.test(initial) ? toDayMonthYear(initial) : ''));
  const error = errorText(fieldState.error?.message);
  return (
    <FormField
      label={label}
      optionalLabel={optional ? t('form.optional') : undefined}
      hint={hint ?? t('form.dateHint')}
      error={error}
    >
      <Input
        value={text}
        inputMode="numeric"
        placeholder={t('form.dateExample')}
        accessibilityLabel={label}
        invalid={!!error}
        onChangeText={(value) => {
          setText(value);
          const trimmed = value.trim();
          field.onChange(trimmed ? (parseDayMonthYear(trimmed) ?? trimmed) : optional ? null : '');
        }}
        onBlur={field.onBlur}
      />
    </FormField>
  );
}
