import tseslint from 'typescript-eslint';
export default [
  { ignores: ['**/dist/**', '**/coverage/**', 'server/src/generated/**'] },
  ...tseslint.configs.recommended,
];
