const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// Bật package exports (cần cho @react-three/fiber/native và three.js 0.18x)
config.resolver.unstable_enablePackageExports = true;
config.resolver.unstable_conditions = ['react-native', 'require', 'default'];

// Thêm định dạng asset cho Three.js / 3D models
config.resolver.assetExts.push('glb', 'gltf', 'bin', 'mtl', 'obj');

// Đảm bảo Metro resolve đúng ES modules của Three.js
config.resolver.sourceExts = [
  ...config.resolver.sourceExts,
  'mjs',
  'cjs',
];

module.exports = config;
