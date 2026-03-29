// web/babel.config.js
export default {
  presets: [
    [
      '@babel/preset-env',
      {
        targets: { node: 'current' },
        modules: 'commonjs', // converts import/export to require() for Jest
      },
    ],
  ],
};