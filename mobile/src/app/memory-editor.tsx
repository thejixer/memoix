import { errorMessage, useLocale } from '../locale';
import { useEffect, useState } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { AppText, BackButton, Card, Page } from '../components/ui';
import MemoryEditor from '../components/MemoryEditor';
import { getMemoryById } from '../database';
import { Memory } from '../domain';

export default function MemoryEditorRoute() {
  const { t } = useLocale();
  const { id, text: textParam } = useLocalSearchParams<{ id?: string; text?: string | string[] }>();
  const text = Array.isArray(textParam) ? textParam[0] : textParam;
  const router = useRouter();
  const [memory, setMemory] = useState<Memory | null>(null);
  const [loading, setLoading] = useState(Boolean(id));
  const [failure, setFailure] = useState<Error | null>(null);

  useEffect(() => {
    let active = true;
    setMemory(null);
    setFailure(null);
    if (!id) {
      setLoading(false);
      return () => { active = false; };
    }
    setLoading(true);
    getMemoryById(Number(id))
      .then(result => {
        if (active) setMemory(result);
      })
      .catch(error => {
        if (active) setFailure(error instanceof Error ? error : new Error(String(error)));
      })
      .finally(() => {
        if (active) setLoading(false);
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
