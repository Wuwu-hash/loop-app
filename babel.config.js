module.exports = function (api) {
  api.cache(true);
  return {
    presets: ['babel-preset-expo'],
    // Reanimated 4 ships its worklets transform in react-native-worklets.
    // This must stay last in the plugin list.
    plugins: ['react-native-worklets/plugin'],
  };
};
