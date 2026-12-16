import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from './icon';
import { X } from './icons';
import { Text } from './text';

type ToastOptions = { action?: { label: string; onPress: () => void } };
type ToastState = { message: string; options: ToastOptions } | null;

const ToastContext = createContext<(message: string, options?: ToastOptions) => void>(() => {});

/** Short message that hides itself ("Đã lưu"), with an optional "Hoàn tác". */
export function useToast() {
  return useContext(ToastContext);
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  const [toast, setToast] = useState<ToastState>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const insets = useSafeAreaInsets();

  const dismiss = useCallback(() => {
    if (timer.current) {
      clearTimeout(timer.current);
      timer.current = null;
    }
    setToast(null);
  }, []);

  const show = useCallback(
    (message: string, options: ToastOptions = {}) => {
      if (timer.current) clearTimeout(timer.current);
      setToast({ message, options });
      timer.current = setTimeout(() => {
        timer.current = null;
        setToast(null);
      }, options.action ? 6000 : 3000);
    },
    [],
  );

  useEffect(() => {
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, []);

  const value = useMemo(() => show, [show]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      {toast ? (
        <View
          pointerEvents="box-none"
          className="absolute inset-x-0 items-center px-4"
          style={{ bottom: insets.bottom + 84 }}
        >
          <View
            role="status"
            aria-live="polite"
            className="w-full max-w-screen-sm flex-row items-center gap-2 rounded-lg bg-text px-4 py-3"
          >
            <Text className="flex-1 text-background">{toast.message}</Text>
            {toast.options.action ? (
              <Pressable
                role="button"
                className="min-h-11 justify-center px-2"
                onPress={() => {
                  toast.options.action?.onPress();
                  dismiss();
                }}
              >
                <Text className="font-semibold text-background underline">{toast.options.action.label}</Text>
              </Pressable>
            ) : null}
            <Pressable
              role="button"
              accessibilityLabel={t('actions.close')}
              className="min-h-11 min-w-11 items-center justify-center"
              onPress={dismiss}
            >
              <Icon as={X} size={18} className="text-background" />
            </Pressable>
          </View>
        </View>
      ) : null}
    </ToastContext.Provider>
  );
}
