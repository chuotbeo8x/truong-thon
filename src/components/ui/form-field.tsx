import type { ReactNode } from 'react';
import { View } from 'react-native';

import { Text } from './text';

export type FormFieldProps = {
  label: string;
  /** Shown as "Tuỳ chọn" next to the label; required fields carry no mark. */
  optionalLabel?: string;
  hint?: string;
  error?: string;
  children: ReactNode;
};

/** Label above the field, hint below, error under it (ui-standard §5). */
export function FormField({ label, optionalLabel, hint, error, children }: FormFieldProps) {
  return (
    <View className="gap-2">
      <Text className="font-medium">
        {label}
        {optionalLabel ? <Text variant="muted">{` · ${optionalLabel}`}</Text> : null}
      </Text>
      {children}
      {error ? (
        <Text variant="muted" tone="danger" role="alert">
          {error}
        </Text>
      ) : hint ? (
        <Text variant="muted">{hint}</Text>
      ) : null}
    </View>
  );
}
