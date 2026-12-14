import assert from 'node:assert/strict';
import { access, readFile } from 'node:fs/promises';
import test from 'node:test';

const removed = [
    'src/app/(personal-shell)/ai/page.tsx',
    'src/app/(personal-shell)/ai/[id]/page.tsx',
    'src/app/(personal-shell)/ai/history/page.tsx',
    'src/app/(personal-shell)/ai/balance/page.tsx',
    'src/app/(personal-shell)/ai/appeals/page.tsx',
    'src/app/(personal-shell)/ai/appeals/[id]/page.tsx',
    'src/features/ai-disabled/server.tsx',
];

void test('AI routes and maintenance UI are absent from the application tree', async () => {
    for (const path of removed) await assert.rejects(access(path));
});

void test('AI has no visible navigation or product entry points', async () => {
    const sources = await Promise.all(
        [
            'src/widgets/user-app-shell/UserAppShell.tsx',
            'src/widgets/public-shell/PublicShell.tsx',
            'src/app/about/page.tsx',
            'src/features/search/search-page.tsx',
            'src/features/pro/pro-overview-page.tsx',
            'src/features/public-info/help-page.tsx',
            'src/features/public-info/pricing-page.tsx',
            'src/features/subscription/subscription-page.tsx',
            'src/features/family/family-details.tsx',
            'src/features/family/family-invite.tsx',
            'src/features/exports/exports-page.tsx',
        ].map((path) => readFile(path, 'utf8')),
    );
    const visibleSource = sources.join('\n');
    assert.doesNotMatch(visibleSource, /href=["']\/ai|AI-помощник|AI-действ|AI-квот/u);
});

void test('mock API keeps AI traffic fail-closed after the UI is removed', async () => {
    const source = await readFile('src/mocks/api.ts', 'utf8');
    assert.match(source, /path === '\/api\/v1\/ai' \|\| path\.startsWith\('\/api\/v1\/ai\/'\)/u);
    assert.match(source, /userId \? fail\(503, 'AI_TEMPORARILY_DISABLED'\) : fail\(401\)/u);
});
