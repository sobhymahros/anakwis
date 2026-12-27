const { withGradleProperties } = require('expo/config-plugins');

/**
 * Keeps the release build as plain as possible:
 * - R8 minification off, resource shrinking off: they are the classic way a
 *   release APK dies before the first screen while every debug build works.
 * - keep rules stay in place for the libraries that need them, so turning
 *   minification back on later is a one-line change, not a rewrite.
 */
module.exports = function withBuildSafety(config) {
  config = withGradleProperties(config, (cfg) => {
    const props = cfg.modResults;
    const set = (key, value) => {
      const found = props.find((p) => p.type === 'property' && p.key === key);
      if (found) found.value = value;
      else props.push({ type: 'property', key, value });
    };
    set('android.enableMinifyInReleaseBuilds', 'false');
    set('android.enableShrinkResourcesInReleaseBuilds', 'false');
    return cfg;
  });

  return config;
};
