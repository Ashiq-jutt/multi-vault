module.exports = {
  presets: ['@react-native/babel-preset'],
  plugins: [
    [
      'module-resolver',
      {
        root: ['./src'],
        alias: { '@': './src' },
        extensions: ['.ts', '.tsx', '.js', '.jsx', '.json'],
      },
    ],
    // Must stay last — the worklets plugin rewrites worklets and expects to run
    // after every other transform. Reanimated 4 moved worklet compilation out of
    // `react-native-reanimated/plugin` and into `react-native-worklets`.
    'react-native-worklets/plugin',
  ],
};
