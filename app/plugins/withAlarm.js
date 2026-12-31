/**
 * Makes the Android build a real alarm clock:
 *  - SCHEDULE_EXACT_ALARM (Play compliant; USE_EXACT_ALARM is restricted to clock apps),
 *  - MainActivity shows over the lockscreen and turns the screen on,
 *  - the alarm sound ships as res/raw/alarm.wav for the notification channel.
 */
const { withAndroidManifest, withDangerousMod } = require('expo/config-plugins');
const fs = require('fs');
const path = require('path');

const withAlarmManifest = (config) =>
  withAndroidManifest(config, (cfg) => {
    const manifest = cfg.modResults;
    const perms = manifest.manifest['uses-permission'] || [];
    const wanted = [
      'android.permission.USE_FULL_SCREEN_INTENT',
      'android.permission.SCHEDULE_EXACT_ALARM',
      'android.permission.POST_NOTIFICATIONS',
      'android.permission.RECEIVE_BOOT_COMPLETED',
      'android.permission.VIBRATE',
      'android.permission.WAKE_LOCK',
    ];
    const restricted = new Set(['android.permission.USE_EXACT_ALARM', 'android.permission.FOREGROUND_SERVICE']);
    const kept = perms.filter((p) => !restricted.has(p?.$?.['android:name']));
    manifest.manifest['uses-permission'] = kept;
    const have = new Set(kept.map((p) => p.$['android:name']));
    for (const name of wanted) {
      if (!have.has(name)) kept.push({ $: { 'android:name': name } });
    }

    // the camera is only for photographing a medicine box: the app must install on phones without one
    const features = manifest.manifest['uses-feature'] || [];
    const wantedFeatures = [
      { name: 'android.hardware.camera', required: 'false' },
      { name: 'android.hardware.camera.autofocus', required: 'false' },
    ];
    const haveFeatures = new Set(features.map((f) => f?.$?.['android:name']));
    for (const f of wantedFeatures) {
      if (!haveFeatures.has(f.name)) {
        features.push({ $: { 'android:name': f.name, 'android:required': f.required } });
      }
    }
    manifest.manifest['uses-feature'] = features;

    const app = manifest.manifest.application?.[0];
    const activities = app?.activity || [];
    for (const activity of activities) {
      const name = activity.$['android:name'] || '';
      if (name.endsWith('MainActivity')) {
        activity.$['android:showWhenLocked'] = 'true';
        activity.$['android:turnScreenOn'] = 'true';
      }
    }
    return cfg;
  });

const withAlarmSound = (config) =>
  withDangerousMod(config, [
    'android',
    async (cfg) => {
      const assets = path.join(cfg.modRequest.projectRoot, 'assets');
      const dir = path.join(cfg.modRequest.platformProjectRoot, 'app', 'src', 'main', 'res', 'raw');
      fs.mkdirSync(dir, { recursive: true });
      // the medicine siren sits in assets/, the prayer and reminder sounds in assets/sounds/
      fs.copyFileSync(path.join(assets, 'alarm.wav'), path.join(dir, 'alarm.wav'));
      const soundsDir = path.join(assets, 'sounds');
      const names = ['alarm'];
      if (fs.existsSync(soundsDir)) {
        for (const file of fs.readdirSync(soundsDir)) {
          if (!file.toLowerCase().endsWith('.wav')) continue;
          fs.copyFileSync(path.join(soundsDir, file), path.join(dir, file));
          names.push(path.basename(file, path.extname(file)));
        }
      }
      // keep the raw sounds through resource shrinking: they are referenced by name at runtime
      fs.writeFileSync(
        path.join(dir, 'keep.xml'),
        '<?xml version="1.0" encoding="utf-8"?>\n<resources xmlns:tools="http://schemas.android.com/tools" tools:keep="' +
          names.map((n) => `@raw/${n}`).join(',') +
          '" />\n',
      );
      return cfg;
    },
  ]);

module.exports = (config) => withAlarmSound(withAlarmManifest(config));
