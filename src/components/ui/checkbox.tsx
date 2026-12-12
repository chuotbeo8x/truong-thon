import { Check } from '@/components/ui/icons';
import { Pressable, View } from 'react-native';

import { cn } from '@/lib/cn';

import { Icon } from './icon';
import { Text } from './text';

export type CheckboxProps = { checked: boolean; onChange: (checked: boolean) => void; label: string; className?: string };

export function Checkbox({ checked, onChange, label, className }: CheckboxProps) {
  return (
    <Pressable
      role="checkbox"
      aria-checked={checked}
      accessibilityLabel={label}
      onPress={() => onChange(!checked)}
      className={cn('min-h-11 flex-row items-start gap-3 py-2', className)}
    >
      <View
        className={cn(
          'h-6 w-6 items-center justify-center rounded-md border-2',
          checked ? 'border-primary bg-primary' : 'border-text-muted bg-background',
        )}
      >
        {checked ? <Icon as={Check} tone="onPrimary" size={16} /> : null}
      </View>
      <Text className="flex-1">{label}</Text>
    </Pressable>
  );
}
