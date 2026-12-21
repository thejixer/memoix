import { errorMessage, useLocale } from '../locale';
import { useEffect, useState } from 'react';
import * as Linking from 'expo-linking';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { AppText, BackButton, Card, Page } from '../components/ui';
import MemoryEditor from '../components/MemoryEditor';
import { getMemoryById } from '../database';
import { Memory } from '../domain';

export default function MemoryEditorRoute() {
  const { t } = useLocale();
  const { id, text: textParam } = useLocalSearchParams<{ id?: string; text?: string | string[] }>();
  const routerText = Array.isArray(textParam) ? textParam[0] : textParam;
  // Expo Router can cut deep-link text at an encoded "#", so read it from the raw URL.
  const url = Linking.useLinkingURL();
  const rawText = url?.includes('memory-editor?')
    ? new URL(url).searchParams.get('text')
    : null;
  const text = routerText === undefined ? undefined : rawText ?? routerText;
  const router = useRouter();
  const [lookup, setLookup] = useState<{
    id: string;
    memory: Memory | null;
    failure: Error | null;
  } | null>(null);
  const loading = Boolean(id && lookup?.id !== id);
  const memory = id && lookup?.id === id ? lookup.memory : null;
  const failure = id && lookup?.id === id ? lookup.failure : null;

  useEffect(() => {
    let active = true;
    if (!id) return () => { active = false; };
    getMemoryById(Number(id))
      .then(result => {
        if (active) setLookup({ id, memory: result, failure: null });
      })
      .catch(error => {
        if (active) {
          setLookup({
            id,
            memory: null,
            failure: error instanceof Error ? error : new Error(String(error)),
          });
        }
      });
    return () => {
      active = false;
    };
  }, [id]);

  if (loading) {
    return <Page><AppText muted>{t('memory.loading')}</AppText></Page>;
  }
  if (failure) {
    return (
      <Page>
        <BackButton onPress={() => router.back()} />
        <Card><AppText>{errorMessage(failure, t)}</AppText></Card>
      </Page>
    );
  }
  if (id && !memory) {
    return (
      <Page>
        <BackButton onPress={() => router.back()} />
        <AppText bold accent>{t('memory.notFound')}</AppText>
      </Page>
    );
  }

  return (
    <MemoryEditor
      key={memory?.id ?? `new:${text ?? ''}`}
      memory={memory}
      initialContent={memory ? undefined : text}
      autoFocus={!memory && text !== undefined}
      onClose={() => {
        if (memory) router.back();
        else router.replace('/');
      }}
    />
  );
}