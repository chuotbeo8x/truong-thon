import { useController, type Control, type FieldValues, type Path } from 'react-hook-form';

import { ChoiceGroup, FormField, type Choice } from '@/components/ui';

export function ChoiceField<T extends FieldValues, V extends string, TOut extends FieldValues = T>({
  control,
  name,
  label,
  options,
}: {
  control: Control<T, unknown, TOut>;
  name: Path<T>;
  label: string;
  options: readonly Choice<V>[];
}) {
  const { field } = useController({ control, name });
  return (
    <FormField label={label}>
      <ChoiceGroup label={label} value={field.value as V} options={options} onChange={field.onChange} />
    </FormField>
  );
}
