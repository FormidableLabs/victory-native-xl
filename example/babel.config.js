const path = require("path");

const libSource = path.resolve(__dirname, "../lib/src") + path.sep;

module.exports = function (api) {
  api.cache(true);
  return {
    presets: [
      [
        "babel-preset-expo",
        {
          // Apps never run React Compiler on victory-native (Expo's preset
          // skips node_modules), so keep it off for the library source here
          // too. Example code is still compiled.
          "react-compiler": {
            sources: (filename) => !filename.startsWith(libSource),
          },
        },
      ],
    ],
    plugins: ["react-native-dark/plugin"],
  };
};
