module.exports = {
  presets: [require.resolve("@docusaurus/core/lib/babel/preset")],
  // Required on web: gives worklets (chart gestures, derived values) their
  // closures so Reanimated can track shared values.
  plugins: ["react-native-worklets/plugin"],
};
