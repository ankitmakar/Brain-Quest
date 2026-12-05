import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import reactHooks from 'eslint-plugin-react-hooks';
import jsxA11y from 'eslint-plugin-jsx-a11y';

export default tseslint.config(
  { ignores: ['dist/**', 'node_modules/**', 'public/sw.js', 'eslint.config.js', 'vite.config.ts', 'vitest.config.ts'] },
  js.configs.recommended,
  ...tseslint.configs.strict,
  {
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    plugins: {
      'react-hooks': reactHooks,
      'jsx-a11y': jsxA11y,
    },
    rules: {
      ...reactHooks.configs.recommended.rules,
      ...jsxA11y.configs.strict.rules,
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/consistent-type-imports': 'error',
      'no-eval': 'error',
      'no-implied-eval': 'error',
      'no-new-func': 'error',
      'no-script-url': 'error',
      'no-restricted-properties': [
        'error',
        { property: 'innerHTML', message: 'S03: innerHTML is forbidden. Use safe text nodes or SafeRichText.' },
        { property: 'outerHTML', message: 'S03: outerHTML is forbidden.' },
        { property: 'insertAdjacentHTML', message: 'S03: insertAdjacentHTML is forbidden.' },
        { object: 'document', property: 'write', message: 'S03: document.write is forbidden.' },
        { object: 'document', property: 'writeln', message: 'S03: document.writeln is forbidden.' },
        { property: 'dangerouslySetInnerHTML', message: 'S03: dangerouslySetInnerHTML is forbidden.' }
      ],
      'no-restricted-syntax': [
        'error',
        {
          selector: "JSXAttribute[name.name='dangerouslySetInnerHTML']",
          message: 'S03: dangerouslySetInnerHTML is forbidden.'
        },
        {
          selector: "CallExpression[callee.name='Function']",
          message: 'S03: Function constructor is forbidden.'
        }
      ]
    },
  },
  {
    files: ['src/engine/**/*.ts', 'src/storage/**/*.ts'],
    rules: {
      'no-restricted-properties': [
        'error',
        { object: 'Math', property: 'random', message: 'Use seeded RNG in engine/storage.' },
        { object: 'Date', property: 'now', message: 'Inject clock in engine/storage.' }
      ],
      'no-restricted-globals': ['error', 'window', 'document', 'localStorage', 'sessionStorage', 'fetch']
    }
  }
);
