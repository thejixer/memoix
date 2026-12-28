import { useRouter } from 'expo-router';
import { useCallback, useRef } from 'react';
import { Alert } from 'react-native';
import { getProfileId } from './database';
import { errorMessage, useLocale } from './locale';
import { profilePath } from './profile';

export function useProfileNavigation() {
  const router = useRouter();
  const { t } = useLocale();
  const opening = useRef(false);
  return useCallback(async (token: string) => {
    if (opening.current || !['@', '#'].includes(token[0])) return;
    opening.current = true;
    const kind = token[0] === '@' ? 'person' : 'tag';
    try {
      const id = await getProfileId(kind, token.slice(1));
      if (id === null) {
        Alert.alert(t(`${kind}.notFound`));
        return;
      }
      router.push({ pathname: profilePath(kind), params: { id: String(id) } });
    } catch (error) {
      Alert.alert(errorMessage(error, t));
    } finally {
      opening.current = false;
    }
  }, [router, t]);
}
