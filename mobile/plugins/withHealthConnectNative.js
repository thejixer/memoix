const { AndroidConfig, withAndroidManifest, withDangerousMod, withGradleProperties } = require('expo/config-plugins');
const fs = require('node:fs/promises');
const path = require('node:path');

module.exports = config => {
  const packageName = config.android?.package;
  if (!packageName) throw new Error('Android package is required for Health Connect');

  // Health Connect's Android client requires API 26 or later.
  config = withGradleProperties(config, mod => {
    const key = 'android.minSdkVersion';
    const existing = mod.modResults.find(item => item.type === 'property' && item.key === key);
    if (existing) existing.value = String(Math.max(26, Number(existing.value) || 26));
    else mod.modResults.push({ type: 'property', key, value: '26' });
    return mod;
  });

  // This plugin must precede react-native-health-connect in app.json so its manifest mod runs afterward.
  config = withAndroidManifest(config, mod => {
    const app = AndroidConfig.Manifest.getMainApplicationOrThrow(mod.modResults);
    const main = AndroidConfig.Manifest.getMainActivityOrThrow(mod.modResults);
    const rationale = 'androidx.health.ACTION_SHOW_PERMISSIONS_RATIONALE';
    const isRationale = filter => (filter.action ?? []).some(action => action.$['android:name'] === rationale);
    main['intent-filter'] = (main['intent-filter'] ?? []).filter(filter => !isRationale(filter));
    const privacy = '.HealthPrivacyActivity';
    const activities = app.activity ?? [];
    if (!activities.some(activity => activity.$['android:name'] === privacy)) {
      activities.push({
        $: { 'android:name': privacy, 'android:exported': 'true', 'android:theme': '@android:style/Theme.NoDisplay' },
        'intent-filter': [{ action: [{ $: { 'android:name': rationale } }] }],
      });
    }
    app.activity = activities;
    for (const alias of app['activity-alias'] ?? []) {
      if (alias.$['android:name'] === 'ViewPermissionUsageActivity') alias.$['android:targetActivity'] = privacy;
    }
    return mod;
  });

  return withDangerousMod(config, ['android', async mod => {
    const root = mod.modRequest.platformProjectRoot;
    const rules = path.join(root, 'app', 'proguard-rules.pro');
    const rule = '-keep class * extends androidx.room.RoomDatabase { <init>(); }';
    const contents = await fs.readFile(rules, 'utf8');
    if (!contents.includes(rule)) await fs.appendFile(rules, '\n# WorkManager database used by Expo BackgroundTask\n' + rule + '\n');
    const source = await fs.readFile(path.join(__dirname, 'HealthPrivacyActivity.kt'), 'utf8');
    const directory = path.join(root, 'app', 'src', 'main', 'java', ...packageName.split('.'));
    await fs.mkdir(directory, { recursive: true });
    await fs.writeFile(path.join(directory, 'HealthPrivacyActivity.kt'), source.replace('__PACKAGE__', packageName));
    return mod;
  }]);
};
