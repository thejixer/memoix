import * as ImageManipulator from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { usePreventRemove, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, Pressable, StyleSheet, TextInput, TextInputProps, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ProfileAction, ProfileAvatar, ProfileIcon } from '../components/ProfileControls';
import { AppText, OptionalDateField, Page } from '../components/ui';
import {
  deletePerson, deleteTag, getAvatarUri, getEntityMemoryOverview, getProfileId, savePerson, savePlaceDetails, saveTag,
} from '../database';
import { localDateKey } from '../domain';
import { errorMessage, textDirection, useLocale } from '../locale';
import { markerName, Profile, ProfileKind, profilePath } from '../profile';
import { useKeyboardOpen } from '../useKeyboardOpen';
import { useTheme } from '../theme';

export default function ProfileForm({ kind, profile }: { kind: ProfileKind; profile: Profile | null }) {
  const { t, direction } = useLocale();
  const router = useRouter();
  const { theme, themeName, weekStartsOn } = useTheme();
  const saveColor = themeName === 'Pink' ? theme.black : theme.background;
  const keyboardOpen = useKeyboardOpen();
  const { bottom } = useSafeAreaInsets();
  const person = profile && 'mentionKey' in profile ? profile : null;
  const place = profile && 'displayName' in profile ? profile : null;
  const originalName = profile && 'name' in profile ? profile.name : person?.mentionKey ?? '';
  const [name, setName] = useState(originalName);
  const [fullName, setFullName] = useState(person?.fullName ?? place?.displayName ?? '');
  const [birthdate, setBirthdate] = useState(person?.birthdate ?? '');
  const [phoneNumber, setPhoneNumber] = useState(person?.phoneNumber ?? '');
  const [description, setDescription] = useState(person?.description ?? place?.description ?? '');
  const [avatarUri, setAvatarUri] = useState(() => person?.avatarPath ? getAvatarUri(person.avatarPath) : null);
  const [saving, setSaving] = useState(false);
  const [finished, setFinished] = useState(false);
  const [linked, setLinked] = useState<number>();
  const draft = JSON.stringify([name, fullName, birthdate, phoneNumber, description, avatarUri]);
  const [initial] = useState(draft);
  const isPerson = kind === 'person';
  const renamed = profile && markerName(originalName) !== markerName(name);
  const id = profile?.id;

  useEffect(() => {
    if (!id || kind === 'place') return;
    let active = true;
    getEntityMemoryOverview(kind, id).then(overview => {
      if (active) setLinked(overview.total);
    }).catch(error => {
      if (active) Alert.alert(errorMessage(error, t));
    });
    return () => { active = false; };
  }, [id, kind, t]);

  const disablePrevention = usePreventRemove(!finished && (saving || draft !== initial), ({ repeat }) => {
    if (saving) return;
    Alert.alert(t('memory.discardTitle'), t('memory.discardMessage'), [
      { text: t('memory.keepEditing'), style: 'cancel' },
      { text: t('memory.discard'), style: 'destructive', onPress: () => {
        setFinished(true);
        repeat();
      } },
    ]);
  });

  function finish() {
    setFinished(true);
    disablePrevention();
  }

  async function save() {
    if (saving || finished || (kind === 'place' && !place)) return;
    if (isPerson && !name.trim()) {
      Alert.alert(t('person.handleRequired'), t('person.handleHint'));
      return;
    }
    if (birthdate && !isValidDate(birthdate)) {
      Alert.alert(t('person.invalidBirthdate'), t('person.birthdateHint'));
      return;
    }
    setSaving(true);
    try {
      if (place) {
        await savePlaceDetails(place.id, fullName, description);
      } else if (isPerson) {
        await savePerson({
          id, mentionKey: name.trim(), fullName: fullName.trim(), birthdate: birthdate || null,
          phoneNumber: phoneNumber.trim(), description: description.trim(), avatarUri,
        });
      } else {
        await saveTag({ id, name });
      }
    } catch (error) {
      setSaving(false);
      Alert.alert(t(`${kind}.saveFailed`), errorMessage(error, t));
      return;
    }
    if (!profile) {
      // Existing save functions return void. Resolve the saved ID without changing their write path.
      try {
        const created = await getProfileId(kind, markerName(name));
        if (created !== null) {
          finish();
          router.replace({ pathname: profilePath(kind), params: { id: String(created) } });
          return;
        }
      } catch (error) {
        Alert.alert(errorMessage(error, t));
      }
    }
    finish();
    router.back();
  }

  function remove() {
    if (!id || saving || finished || kind === 'place') return;
    Alert.alert(t(`${kind}.deleteConfirm`), t(`${kind}.deleteExplanation`), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('common.delete'), style: 'destructive', onPress: async () => {
        setSaving(true);
        try {
          if (isPerson) await deletePerson(id);
          else await deleteTag(id);
          finish();
          // Pop the form and the profile it was opened from.
          router.dismiss(2);
        } catch (error) {
          setSaving(false);
          Alert.alert(t(`${kind}.deleteFailed`), errorMessage(error, t));
        }
      } },
    ]);
  }

  const panel = [styles.panel, { backgroundColor: theme.surface },
    theme.terminal && { borderRadius: 0, borderColor: theme.border, borderWidth: 1 }];
  const divider = <View style={{ backgroundColor: theme.border, height: StyleSheet.hairlineWidth }} />;
  const header = (
    <View style={styles.bar}>
      <ProfileAction name="close" label={t('common.close')} disabled={saving} onPress={() => router.back()} />
      <AppText bold style={styles.title}>{t(profile || kind === 'place' ? `${kind}.edit` : `${kind}.new`)}</AppText>
      {profile && kind !== 'place' ? <ProfileAction name="delete" label={t(`${kind}.delete`)} disabled={saving} onPress={remove} />
        : <View style={{ width: 46 }} />}
    </View>
  );
  const footer = (
    <View style={[styles.footer, { paddingBottom: keyboardOpen ? 8 : bottom + 12 }]}>
      <Pressable accessibilityRole="button" accessibilityState={{ busy: saving, disabled: saving }}
        disabled={saving} onPress={save}
        style={({ pressed }) => [styles.save, {
          backgroundColor: theme.green, opacity: pressed || saving ? 0.65 : 1,
          borderRadius: theme.terminal ? 0 : 14,
        }]}>
        <ProfileIcon name="check" color={saveColor} />
        <AppText bold style={{ color: saveColor, fontSize: 16 }}>{t(saving ? 'memory.saving' : 'common.save')}</AppText>
      </Pressable>
    </View>
  );
  return (
    <Page header={header} footer={footer} keyboardAware>
      <View style={styles.content} pointerEvents={saving ? 'none' : 'auto'}>
        {isPerson && <AvatarPicker uri={avatarUri} initial={name} onChange={setAvatarUri} />}
        <View style={panel}>
          {(isPerson || place) && <>
            <Field label={t(place ? 'person.displayName' : 'person.fullName')} value={fullName} onChangeText={setFullName}
              placeholder={t('person.optional')} autoCapitalize="words" />
            {divider}
          </>}
          {place ? (
            <View style={styles.field}>
              <AppText muted style={styles.label}>{t('place.marker')}</AppText>
              <AppText accent contentDirection={textDirection('&' + place.name, direction)}>{'&' + place.name}</AppText>
            </View>
          ) : (
            <Field label={t(isPerson ? 'person.handle' : 'common.name')} value={name}
              prefix={isPerson ? '@' : '#'} autoFocus={!isPerson}
              onChangeText={value => setName(value.replace(isPerson ? /^\s*@+/ : /^\s*#+/, ''))}
              placeholder={t(isPerson ? 'person.handleExample' : 'tag.example')}
              autoCapitalize="none" autoCorrect={false} />
          )}
          {renamed && linked !== undefined && (
            <AppText accent style={styles.hint}>
              {t(linked === 1 ? 'profile.renameOne' : 'profile.renameMany', { count: linked })}
            </AppText>
          )}
        </View>
        {isPerson && (
          <View style={panel}>
            <OptionalDateField label={t('person.birthdate')} weekStartsOn={weekStartsOn}
              value={birthdate ? new Date(birthdate + 'T12:00:00') : null}
              onChange={date => setBirthdate(date ? localDateKey(date) : '')} />
            {divider}
            <Field label={t('person.phone')} value={phoneNumber} onChangeText={setPhoneNumber}
              keyboardType="phone-pad" placeholder={t('person.optional')} />
          </View>
        )}
        {(isPerson || place) && (
          <View style={panel}>
            <Field label={t('person.description')} value={description} onChangeText={setDescription}
              multiline placeholder={t(place ? 'place.descriptionHint' : 'person.descriptionHint')} />
          </View>
        )}
      </View>
    </Page>
  );
}

function Field({ label, prefix, ...props }: TextInputProps & { label: string; prefix?: string }) {
  const { theme } = useTheme();
  const { direction } = useLocale();
  const writingDirection = props.keyboardType === 'phone-pad' ? 'ltr' : textDirection(props.value ?? '', direction);
  return (
    <View style={styles.field}>
      <AppText muted style={styles.label}>{label}</AppText>
      <View style={[styles.inputRow, { direction: writingDirection }]}>
        {prefix && <AppText accent bold style={styles.prefix}>{prefix}</AppText>}
        <TextInput accessibilityLabel={label} placeholderTextColor={theme.muted} selectionColor={theme.green}
          style={[styles.input, props.multiline && styles.multiline, {
            fontFamily: theme.font, color: theme.white, writingDirection,
            textAlign: 'left',
          }]} {...props} />
      </View>
    </View>
  );
}

function AvatarPicker({ uri, initial, onChange }: {
  uri: string | null;
  initial: string;
  onChange: (uri: string | null) => void;
}) {
  const { t } = useLocale();
  const { theme } = useTheme();
  const pickAvatar = async () => {
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        Alert.alert(t('person.photoPermission'), t('person.photoPermissionHint'));
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 1,
      });
      if (!result.canceled) {
        const thumbnail = await ImageManipulator.manipulateAsync(
          result.assets[0].uri,
          [{ resize: { width: 256, height: 256 } }],
          { compress: 0.72, format: ImageManipulator.SaveFormat.JPEG },
        );
        onChange(thumbnail.uri);
      }
    } catch (error) {
      Alert.alert(t('person.avatarFailed'), errorMessage(error, t));
    }
  };

  function choose() {
    if (!uri) return void pickAvatar();
    Alert.alert(t('person.chooseAvatarHint'), undefined, [
      { text: t('person.chooseAvatar'), onPress: pickAvatar },
      { text: t('person.removeAvatar'), style: 'destructive', onPress: () => onChange(null) },
      { text: t('common.cancel'), style: 'cancel' },
    ]);
  }
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={t('person.chooseAvatarHint')}
      onPress={choose} style={({ pressed }) => [styles.avatar, pressed && { opacity: 0.65 }]}>
      <ProfileAvatar uri={uri} initial={initial} size={90} />
      <View style={[styles.pencil, { backgroundColor: theme.green, borderColor: theme.background },
        theme.terminal && { borderRadius: 0 }]}>
        <ProfileIcon name="edit" size={16} color={theme.background} />
      </View>
    </Pressable>
  );
}

function isValidDate(value: string) {
  const date = new Date(value + 'T12:00:00');
  return Number.isFinite(date.getTime()) && localDateKey(date) === value;
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 6, minHeight: 50 },
  title: { flex: 1, textAlign: 'center', fontSize: 17, lineHeight: 24 },
  content: { gap: 14, paddingBottom: 12 },
  panel: { borderRadius: 16, paddingHorizontal: 16 },
  field: { paddingTop: 12, paddingBottom: 9, gap: 3 },
  label: { fontSize: 12, lineHeight: 18 },
  inputRow: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  input: { flex: 1, padding: 0, minHeight: 30, fontSize: 16 },
  prefix: { fontSize: 17, lineHeight: 23 },
  multiline: { minHeight: 100, textAlignVertical: 'top', lineHeight: 23 },
  hint: { paddingBottom: 12 },
  footer: { paddingHorizontal: 14, paddingTop: 10 },
  save: { minHeight: 50, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 8 },
  avatar: { alignSelf: 'center', marginBottom: 6 },
  pencil: { position: 'absolute', end: -2, bottom: 0, width: 32, height: 32, borderWidth: 3,
    borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
});
