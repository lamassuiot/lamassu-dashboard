export default {
  paths: ['e2e/features/**/*.feature'],
  import: ['e2e/support/**/*.mjs', 'e2e/steps/**/*.mjs'],
  format: ['progress'],
  parallel: 1,
};
