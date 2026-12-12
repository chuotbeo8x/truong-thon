import { useController, type Control, type FieldValues, type Path } from 'react-hook-form';

import { Input } from '@/components/ui';
import { parseAmount } from '@/lib/dates';

/**
 * A whole number such as a meter reading, written without dots ("1234").
 * It has no label of its own: it sits in a row whose heading names it, so give it an accessibility label.
 */
export function NumberInput<T extends FieldValues, TOut extends FieldValues = T>({
  control,
  name,
  accessibilityLabel,
  placeholder,
}: {
  control: Control<T, unknown, TOut>;
  name: Path<T>;
  accessibilityLabel: string;
  placeholder?: string;
}) {
  const { field, fieldState } = useController({ control, name });
  const value = field.value as number | null | undefined;
  return (
    <Input
      value={value === null || value === undefined ? '' : String(value)}
      inputMode="numeric"
      keyboardType="number-pad"
      accessibilityLabel={accessibilityLabel}
      placeholder={placeholder}
      invalid={!!fieldState.error}
      onChangeText={(text) => field.onChange(parseAmount(text))}
      onBlur={field.onBlur}
    />
  );
}
