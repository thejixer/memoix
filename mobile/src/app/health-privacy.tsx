import { useRouter } from 'expo-router';
import { AppText, BackButton, Card, Page } from '../components/ui';
import { useLocale } from '../locale';

export default function HealthPrivacy() {
  const { t } = useLocale();
  const router = useRouter();
  return (
    <Page>
      <BackButton onPress={() => router.canGoBack() ? router.back() : router.replace('/')} />
      <Card>
        <AppText bold accent>{t('health.privacyTitle')}</AppText>
        <AppText>{t('health.privacy')}</AppText>
        <AppText>{t('health.privacyUse')}</AppText>
        <AppText>{t('health.privacyControl')}</AppText>
      </Card>
    </Page>
  );
}
