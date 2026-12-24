import js from '@eslint/js'
import tseslint from 'typescript-eslint'
import hooks from 'eslint-plugin-react-hooks'

export default tseslint.config(
  { ignores: ['**/dist', '**/node_modules', '**/.tmp', '**/test-results', '**/playwright-report'] },
  js.configs.recommended,
  ...tseslint.configs.strict,
  {
    files: ['**/*.{ts,tsx}'],
    rules: {
      '@typescript-eslint/consistent-type-imports': 'error',
      // Crypto code indexes fixed-length arrays constantly; `!` there is honest, not lazy.
      '@typescript-eslint/no-non-null-assertion': 'off',
    },
  },
  { files: ['apps/web/src/**/*.{ts,tsx}'], ...hooks.configs.flat['recommended-latest'] },
)
