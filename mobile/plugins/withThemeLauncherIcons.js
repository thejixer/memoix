const fs = require('node:fs/promises');
const path = require('node:path');
const { withAndroidManifest, withDangerousMod } = require('expo/config-plugins');

const themes = {
  Dark: { alias: '.MainActivityDarkIcon', resource: 'ic_launcher_dark', color: '#070B08' },
  Light: { alias: '.MainActivityLightIcon', resource: 'ic_launcher_light', color: '#264A34' },
  Legacy: { alias: '.MainActivityLegacyIcon', resource: 'ic_launcher_legacy', color: '#050805' },
  Pink: { alias: '.MainActivityPinkIcon', resource: 'ic_launcher_pink', color: '#542B3D' },
};

function withThemeLauncherIcons(config) {
  config = withAndroidManifest(config, config => {
    const application = config.modResults.manifest.application[0];
    const activities = application.activity ?? [];
    const mainActivity = activities.find(activity => activity.$['android:name'] === '.MainActivity');
    if (!mainActivity) throw new Error('MainActivity was not found while configuring launcher icons.');
    mainActivity['intent-filter'] = (mainActivity['intent-filter'] ?? []).filter(filter => {
      const actions = filter.action ?? [];
      return !actions.some(action => action.$['android:name'] === 'android.intent.action.MAIN') ||
        !(filter.category ?? []).some(category => category.$['android:name'] === 'android.intent.category.LAUNCHER');
    });
    application['activity-alias'] = (application['activity-alias'] ?? []).filter(alias =>
      !Object.values(themes).some(theme => alias.$['android:name'] === theme.alias),
    );
    for (const [name, theme] of Object.entries(themes)) {
      application['activity-alias'].push({
        $: {
          'android:name': theme.alias,
          'android:targetActivity': '.MainActivity',
          'android:label': 'Memoix',
          'android:icon': `@mipmap/${theme.resource}`,
          'android:enabled': name === 'Dark' ? 'true' : 'false',
          'android:exported': 'true',
        },
        'intent-filter': [{
          action: [{ $: { 'android:name': 'android.intent.action.MAIN' } }],
          category: [{ $: { 'android:name': 'android.intent.category.LAUNCHER' } }],
        }],
      });
    }
    return config;
  });

  return withDangerousMod(config, ['android', async config => {
    const res = path.join(config.modRequest.platformProjectRoot, 'app/src/main/res');
    const projectRoot = config.modRequest.projectRoot;
    const drawable = path.join(res, 'drawable');
    const mipmap = path.join(res, 'mipmap-anydpi-v26');
    const values = path.join(res, 'values');
    await Promise.all([fs.mkdir(drawable, { recursive: true }), fs.mkdir(mipmap, { recursive: true }), fs.mkdir(values, { recursive: true })]);
    await fs.copyFile(path.join(projectRoot, 'assets/android-icon-foreground.png'), path.join(drawable, 'memoix_icon_foreground.png'));
    await fs.copyFile(path.join(projectRoot, 'assets/android-icon-monochrome.png'), path.join(drawable, 'memoix_icon_monochrome.png'));
    const colors = Object.entries(themes).map(([name, theme]) => `    <color name="memoix_icon_bg_${name.toLowerCase()}">${theme.color}</color>`).join('\n');
    await fs.writeFile(path.join(values, 'memoix_launcher_colors.xml'), `<resources>\n${colors}\n</resources>\n`);
    for (const theme of Object.values(themes)) {
      await fs.writeFile(path.join(mipmap, `${theme.resource}.xml`), `<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">\n    <background android:drawable="@color/memoix_icon_bg_${theme.resource.replace('ic_launcher_', '')}" />\n    <foreground android:drawable="@drawable/memoix_icon_foreground" />\n    <monochrome android:drawable="@drawable/memoix_icon_monochrome" />\n</adaptive-icon>\n`);
    }
    return config;
  }]);
}

module.exports = withThemeLauncherIcons;
