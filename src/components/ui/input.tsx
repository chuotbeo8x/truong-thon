import type { ComponentRef, Ref } from 'react';
import { TextInput, type TextInputProps } from 'react-native';

import { cn } from '@/lib/cn';

export type InputProps = TextInputProps & { className?: string; invalid?: boolean; ref?: Ref<ComponentRef<typeof TextInput>> };

export function Input({ className, invalid, multiline, ...props }: InputProps) {
  return (
    <TextInput
      multiline={multiline}
      textAlignVertical={multiline ? 'top' : 'center'}
      placeholderClassName="text-text-muted"
      className={cn(
        'min-h-12 rounded-md border border-border bg-surface px-3 py-2 font-normal text-base text-text',
        'focus:border-primary web:outline-none',
        multiline && 'min-h-textarea',
        invalid && 'border-danger',
        className,
      )}
      aria-invalid={invalid}
      {...props}
    />
  );
}
