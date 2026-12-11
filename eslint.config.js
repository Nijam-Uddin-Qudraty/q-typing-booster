import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';

export default tseslint.config(
  { ignores: ['dist', 'node_modules', 'src-tauri', 'playwright-report', 'test-results'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ['**/*.{ts,tsx}'],
    languageOptions: { globals: { ...globals.browser, ...globals.node } },
    plugins: { 'react-hooks': reactHooks },
    rules: {
      ...reactHooks.configs.recommended.rules,
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
    },
  },
  // The website's service worker template (filled in at build time).
  { files: ['pwa/**/*.js'], languageOptions: { globals: { ...globals.serviceworker, __FILES__: 'readonly' } } },
  // Build helper scripts run in Node.
  { files: ['scripts/**/*.{js,mjs,ts}'], languageOptions: { globals: globals.node } },
);
