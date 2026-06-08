// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require("eslint-config-expo/flat");

module.exports = defineConfig([
  expoConfig,
  {
    files: ["src/app/game.tsx", "src/game/**/*.tsx", "src/components/tiles/**/*.tsx", "src/screens/**/*.tsx"],
    rules: {
      "react/no-unknown-property": "off",
    },
  },
  {
    files: ["src/app/game.tsx"],
    rules: {
      "react-hooks/immutability": "off",
      "react-hooks/refs": "off",
    },
  },
  {
    ignores: ["dist/*"],
  }
]);
