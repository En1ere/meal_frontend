import js from '@eslint/js';
import stylistic from '@stylistic/eslint-plugin';
import tseslint from 'typescript-eslint';
import globals from 'globals';
import reactHooks from 'eslint-plugin-react-hooks';

export default [
    {
        ignores: [
            'dist/**',
            'node_modules/**',
            'coverage/**',
            'contracts/openapi.json',
            'legacy-mocks/**',
            'public/**',
            '.next/**',
            'next-env.d.ts',
        ],
    },
    { linterOptions: { reportUnusedDisableDirectives: 'error' } },
    { ...js.configs.recommended, files: ['**/*.{js,mjs}'], languageOptions: { globals: globals.node } },
    {
        files: [
            'scripts/browser-smoke.mjs',
            'scripts/profile-ui-smoke.mjs',
            'scripts/inventory-browser-smoke.mjs',
            'scripts/product-inventory-url-smoke.mjs',
            'scripts/recipes-browser-smoke.mjs',
        ],
        languageOptions: { globals: { ...globals.node, ...globals.browser } },
    },
    ...tseslint.configs.recommendedTypeChecked.map((config) => ({ ...config, files: ['**/*.{ts,tsx}'] })),
    { ...reactHooks.configs.flat.recommended, files: ['**/*.tsx'] },
    {
        files: ['**/*.{ts,tsx}'],
        languageOptions: {
            globals: { ...globals.node, ...globals.browser },
            parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
        },
        plugins: { '@stylistic': stylistic },
        rules: {
            '@stylistic/comma-dangle': ['error', 'always-multiline'],
            '@stylistic/quotes': ['error', 'single', { avoidEscape: true }],
            '@stylistic/semi': ['error', 'always'],
            '@typescript-eslint/consistent-type-imports': ['error', { prefer: 'type-imports' }],
            '@typescript-eslint/no-explicit-any': 'error',
            '@typescript-eslint/no-floating-promises': 'error',
        },
    },
];
