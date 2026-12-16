import { useController, type Control, type FieldValues, type Path } from 'react-hook-form';

import { Switch } from '@/components/ui';

export function SwitchField<T extends FieldValues, TOut extends FieldValues = T>({
  control,
  name,
  label,
  hint,
}: {
  control: Control<T, unknown, TOut>;
  name: Path<T>;
  label: string;
  hint?: string;
}) {
  const { field } = useController({ control, name });
  return <Switch value={!!field.value} onChange={field.onChange} label={label} hint={hint} />;
}
