const { withAppBuildGradle, withGradleProperties } = require("expo/config-plugins");

const MINIFY = "android.enableMinifyInReleaseBuilds";

/**
 * Shrinks, optimizes and obfuscates the Android code of release builds with R8. Google Play
 * requires at least 25% of each from 15 February 2027.
 */
module.exports = function withCodeShrinking(config) {
  config = withGradleProperties(config, (mod) => {
    mod.modResults = mod.modResults.filter((item) => item.key !== MINIFY);
    mod.modResults.push({ type: "property", key: MINIFY, value: "true" });
    return mod;
  });

  return withAppBuildGradle(config, (mod) => {
    // The template's rules file turns R8's optimization off
    const optimized = mod.modResults.contents.replace(
      /getDefaultProguardFile\((["'])proguard-android(?:-optimize)?\.txt\1\)/,
      'getDefaultProguardFile("proguard-android-optimize.txt")'
    );
    if (!optimized.includes("proguard-android-optimize.txt")) {
      throw new Error("withCodeShrinking: no ProGuard rules line in app/build.gradle");
    }
    mod.modResults.contents = optimized;
    return mod;
  });
};
