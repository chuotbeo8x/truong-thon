import { Pressable, View } from 'react-native';

import { cn } from '@/lib/cn';

import { Text } from './text';

export type SwitchProps = { value: boolean; onChange: (value: boolean) => void; label: string; hint?: string };

/** A row with a label and an on/off switch; the whole row is tappable. */
export function Switch({ value, onChange, label, hint }: SwitchProps) {
  return (
    <Pressable
      role="switch"
      aria-checked={value}
      accessibilityLabel={label}
      onPress={() => onChange(!value)}
      className="min-h-11 flex-row items-center gap-3 py-2"
    >
      <View className="flex-1 gap-1">
        <Text>{label}</Text>
        {hint ? <Text variant="muted">{hint}</Text> : null}
      </View>
      <View className={cn('h-7 w-12 justify-center rounded-full px-1', value ? 'bg-primary' : 'bg-border')}>
        <View className={cn('h-5 w-5 rounded-full bg-background', value && 'self-end')} />
      </View>
    </Pressable>
  );
}
