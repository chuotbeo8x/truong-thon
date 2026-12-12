import { useTranslation } from 'react-i18next';
import { useController, type Control, type FieldValues, type Path } from 'react-hook-form';

import { FormField, Input, type InputProps } from '@/components/ui';
import { useErrorText } from '@/hooks/use-error-text';

export type TextFieldProps<T extends FieldValues, TOut extends FieldValues = T> = Omit<InputProps, 'value' | 'onChangeText'> & {
  control: Control<T, unknown, TOut>;
  name: Path<T>;
  label: string;
  optional?: boolean;
  hint?: string;
};

/** Text input wired to a form: label on top, error from the form's check below. */
export function TextField<T extends FieldValues, TOut extends FieldValues = T>({ control, name, label, optional, hint, ...input }: TextFieldProps<T, TOut>) {
  const { t } = useTranslation();
  const errorText = useErrorText();
  const { field, fieldState } = useController({ control, name });
  const error = errorText(fieldState.error?.message);
  return (
    <FormField label={label} optionalLabel={optional ? t('form.optional') : undefined} hint={hint} error={error}>
      <Input
        value={(field.value as string | null | undefined) ?? ''}
        onChangeText={field.onChange}
        onBlur={field.onBlur}
        invalid={!!error}
        accessibilityLabel={label}
        {...input}
      />
    </FormField>
  );
}
