const fs = require('node:fs/promises');
const path = require('node:path');
const { AndroidConfig, withAndroidManifest, withAndroidStyles, withDangerousMod } = require('expo/config-plugins');

const { palettes, paths, rotation } = require('../assets/journal.json');

const themes = Object.keys(palettes).map(name => ({
  name,
  alias: `.MainActivity${name}Icon`,
  resource: `ic_launcher_${name.toLowerCase()}`,
}));

// Adaptive layers use Android's 108 dp canvas. Android 7 needs a complete
// icon, so draw the same mark inside a rounded background at launcher size.
function journalVector(palette, adaptive) {
  const size = adaptive ? 108 : 48;
  const background = adaptive ? '' : `
    <path android:fillColor="${palette.background}" android:pathData="M36 18 H72 Q90 18 90 36 V72 Q90 90 72 90 H36 Q18 90 18 72 V36 Q18 18 36 18 Z" />`;
  const layers = Object.entries(paths).map(([key, data]) =>
    `        <path android:fillColor="${palette[key]}" android:pathData="${data}" />`,
  ).join('\n');
  return `<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="${size}dp" android:height="${size}dp"
    android:viewportWidth="108" android:viewportHeight="108">
  <group android:pivotX="54" android:pivotY="54" android:scaleX="${adaptive ? 1 : 1.4}" android:scaleY="${adaptive ? 1 : 1.4}">${background}
    <group android:rotation="${rotation}" android:pivotX="54" android:pivotY="54">
${layers}
    </group>
  </group>
</vector>
`;
}

function withThemeLauncherIcons(config) {
  config = withAndroidStyles(config, config => {
    config.modResults = AndroidConfig.Styles.assignStylesValue(config.modResults, {
      add: true,
      parent: { name: 'Theme.App.SplashScreen' },
      name: 'android:windowBackground',
      value: '@drawable/memoix_startup',
    });
    return config;
  });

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
      !themes.some(theme => alias.$['android:name'] === theme.alias),
    );
    for (const theme of themes) {
      application['activity-alias'].push({
        $: {
          'android:name': theme.alias,
          'android:targetActivity': '.MainActivity',
          'android:label': 'Memoix',
          'android:icon': `@mipmap/${theme.resource}`,
          'android:enabled': theme.name === 'Dark' ? 'true' : 'false',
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
    const drawable = path.join(res, 'drawable');
    const adaptive = path.join(res, 'mipmap-anydpi-v26');
    const fallback = path.join(res, 'mipmap-anydpi');
    const values = path.join(res, 'values');
    await Promise.all([drawable, adaptive, fallback, values].map(dir => fs.mkdir(dir, { recursive: true })));
    const colors = themes.map(({ resource, name }) =>
      `    <color name="${resource}_bg">${palettes[name].background}</color>`,
    ).join('\n');
    await fs.writeFile(path.join(values, 'memoix_launcher_colors.xml'), `<resources>\n${colors}\n</resources>\n`);
    await fs.writeFile(path.join(drawable, 'memoix_startup.xml'),
      `<layer-list xmlns:android="http://schemas.android.com/apk/res/android">
    <item android:drawable="@color/ic_launcher_dark_bg" />
    <item android:gravity="center" android:width="192dp" android:height="192dp" android:drawable="@drawable/ic_launcher_dark_mark" />
</layer-list>
`);
    for (const { resource, name } of themes) {
      const palette = palettes[name];
      await fs.writeFile(path.join(drawable, `${resource}_mark.xml`), journalVector(palette, true));
      await fs.writeFile(path.join(fallback, `${resource}.xml`), journalVector(palette, false));
      await fs.writeFile(path.join(adaptive, `${resource}.xml`),
        `<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@color/${resource}_bg" />
    <foreground android:drawable="@drawable/${resource}_mark" />
    <monochrome android:drawable="@mipmap/ic_launcher_monochrome" />
</adaptive-icon>
`);
    }
    return config;
  }]);
}

module.exports = withThemeLauncherIcons;
