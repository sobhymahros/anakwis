const { withAppBuildGradle, withGradleProperties } = require('expo/config-plugins');

/**
 * Ships one CPU architecture instead of four.
 *
 * With every architecture in one APK the file was 157 MB, and most of it was
 * native libraries for phones the app will never run on: x86 and x86_64 are
 * emulators, and armeabi-v7a is 32-bit hardware from before 2016. Every phone
 * that installs this app today is arm64-v8a.
 *
 * The two knobs below do the same job through the two places that decide it:
 *  - reactNativeArchitectures: what the React Native gradle plugin builds,
 *  - ndk.abiFilters: what the Android gradle plugin packages.
 * Setting both means no library for another architecture can slip in.
 */
module.exports = function withArm64Only(config, { abis = ['arm64-v8a'] } = {}) {
  config = withGradleProperties(config, (cfg) => {
    const props = cfg.modResults;
    const key = 'reactNativeArchitectures';
    const value = abis.join(',');
    const found = props.find((p) => p.type === 'property' && p.key === key);
    if (found) found.value = value;
    else props.push({ type: 'property', key, value });
    return cfg;
  });

  config = withAppBuildGradle(config, (cfg) => {
    if (cfg.modResults.language !== 'groovy') {
      throw new Error('withArm64Only expects the groovy app/build.gradle');
    }
    let contents = cfg.modResults.contents;
    if (contents.includes('anakois-abi-filter')) return cfg;

    const marker = 'defaultConfig {';
    const at = contents.indexOf(marker);
    if (at === -1) throw new Error('withArm64Only: no defaultConfig block in app/build.gradle');

    const block = [
      '',
      '        // anakois-abi-filter: one architecture, not four (the universal APK was 157 MB)',
      '        ndk {',
      `            abiFilters ${abis.map((a) => `"${a}"`).join(', ')}`,
      '        }',
    ].join('\n');

    contents = contents.slice(0, at + marker.length) + block + contents.slice(at + marker.length);
    cfg.modResults.contents = contents;
    return cfg;
  });

  return config;
};
