import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Text } from './text';

type ToastOptions = { action?: { label: string; onPress: () => void } };
type ToastState = { message: string; options: ToastOptions } | null;

const ToastContext = createContext<(message: string, options?: ToastOptions) => void>(() => {});

/** Short message that hides itself ("Đã lưu"), with an optional "Hoàn tác". */
export function useToast() {
  return useContext(ToastContext);
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<ToastState>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const insets = useSafeAreaInsets();

  const show = useCallback((message: string, options: ToastOptions = {}) => {
    if (timer.current) clearTimeout(timer.current);
    setToast({ message, options });
    timer.current = setTimeout(() => setToast(null), options.action ? 6000 : 3000);
  }, []);

  const value = useMemo(() => show, [show]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      {toast ? (
        <View
          pointerEvents="box-none"
          className="absolute inset-x-0 items-center px-4"
          style={{ bottom: insets.bottom + 72 }}
        >
          <View
            role="status"
            aria-live="polite"
            className="w-full max-w-screen-sm flex-row items-center gap-3 rounded-lg bg-text px-4 py-3"
          >
            <Text className="flex-1 text-background">{toast.message}</Text>
            {toast.options.action ? (
              <Pressable
                role="button"
                className="min-h-11 justify-center px-2"
                onPress={() => {
                  toast.options.action?.onPress();
                  setToast(null);
                }}
              >
                <Text className="font-semibold text-background underline">{toast.options.action.label}</Text>
              </Pressable>
            ) : null}
          </View>
        </View>
      ) : null}
    </ToastContext.Provider>
  );
}
