import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const routeFiles = [
    'src/app/(personal-shell)/ai/page.tsx',
    'src/app/(personal-shell)/ai/[id]/page.tsx',
    'src/app/(personal-shell)/ai/history/page.tsx',
    'src/app/(personal-shell)/ai/balance/page.tsx',
    'src/app/(personal-shell)/ai/appeals/page.tsx',
    'src/app/(personal-shell)/ai/appeals/[id]/page.tsx',
] as const;

void test('all AI routes render the request-free server stub', async () => {
    const [stub, ...routes] = await Promise.all([
        readFile('src/features/ai-disabled/server.tsx', 'utf8'),
        ...routeFiles.map((file) => readFile(file, 'utf8')),
    ]);

    assert.match(stub, /AI-функциональность временно отключена/u);
    assert.doesNotMatch(stub, /use client|api\.request|useQuery|useMutation/u);
    for (const route of routes) {
        assert.match(route, /features\/ai-disabled\/server\.js/u);
        assert.match(route, /<AiDisabledPage \/>/u);
    }
});

void test('mock API rejects authenticated AI traffic without dispatching legacy handlers', async () => {
    const source = await readFile('src/mocks/api.ts', 'utf8');

    assert.match(source, /path === '\/api\/v1\/ai' \|\| path\.startsWith\('\/api\/v1\/ai\/'\)/u);
    assert.match(source, /fail\(503, 'AI_TEMPORARILY_DISABLED'\)/u);
    assert.doesNotMatch(source, /aiHandle|aiAppealsHandle/u);
});
