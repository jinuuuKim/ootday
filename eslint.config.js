import js from '@eslint/js';
import prettier from 'eslint-config-prettier';
import { defineConfig, globalIgnores } from 'eslint/config';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default defineConfig([
  globalIgnores(['dist', 'src-tauri']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      js.configs.recommended,
      tseslint.configs.recommendedTypeChecked,
      reactHooks.configs.flat['recommended-latest'],
      reactRefresh.configs.vite,
    ],
    languageOptions: {
      globals: globals.browser,
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      // CONVENTIONS.md: 유니온 분기는 switch로 누락 없이 처리
      '@typescript-eslint/switch-exhaustiveness-check': 'error',
      // 객체에서 일부 필드만 빼고 나머지를 쓰는 구조 분해({ id, ...rest })는 허용
      '@typescript-eslint/no-unused-vars': ['error', { ignoreRestSiblings: true }],
      // CONVENTIONS.md: async/await만 사용
      'no-restricted-syntax': [
        'error',
        {
          selector: "CallExpression[callee.property.name='then']",
          message: '.then() 체이닝 대신 async/await를 쓴다 (CONVENTIONS.md).',
        },
      ],
    },
  },
  prettier,
]);
