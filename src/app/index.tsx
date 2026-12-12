import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { readEnv } from '@/lib/env';

// Placeholder start screen; the real one (with Google sign-in) comes with the screen work.
export default function StartScreen() {
  const { t } = useTranslation();
  const ready = readEnv() !== null;
  return (
    <View style={styles.page}>
      <Text style={styles.title}>{t('appName')}</Text>
      <Text style={styles.tagline}>{t('start.tagline')}</Text>
      {!ready && <Text style={styles.note}>{t('start.notReady')}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, backgroundColor: '#ffffff' },
  title: { fontSize: 32, fontWeight: '700', color: '#4f46e5' },
  tagline: { marginTop: 8, fontSize: 18, color: '#18181b' },
  note: { marginTop: 24, fontSize: 16, color: '#52525b', textAlign: 'center' },
});
