import { Pressable, View } from 'react-native';

import { cn } from '@/lib/cn';

import { Text } from './text';

export type Choice<T extends string> = { value: T; label: string };

export type ChoiceGroupProps<T extends string> = {
  label: string;
  value: T;
  options: readonly Choice<T>[];
  onChange: (value: T) => void;
};

/** Pick one of a few options shown side by side ("Tiền mặt" / "Chuyển khoản"). */
export function ChoiceGroup<T extends string>({ label, value, options, onChange }: ChoiceGroupProps<T>) {
  return (
    <View role="radiogroup" accessibilityLabel={label} className="flex-row flex-wrap gap-2">
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <Pressable
            key={option.value}
            role="radio"
            aria-checked={selected}
            onPress={() => onChange(option.value)}
            className={cn(
              'min-h-11 flex-1 items-center justify-center rounded-md border px-3',
              selected ? 'border-primary bg-primary' : 'border-border bg-background',
            )}
          >
            <Text className={cn('font-medium', selected && 'text-primary-foreground')}>{option.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}
