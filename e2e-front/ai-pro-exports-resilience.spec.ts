import { expect, test, type Page } from '@playwright/test';

const databaseName = 'meal-planner-api-v1-mock';

test.use({ timezoneId: 'Europe/Berlin' });

async function installFetchHarness(page: Page) {
    await page.addInitScript(() => {
        const nativeFetch = window.fetch.bind(window);
        window.fetch = async (input, init) => {
            const url = new URL(input instanceof Request ? input.url : String(input), window.location.origin);
            const raw = localStorage.getItem(`e2e-fault:${url.pathname}`);
            if (raw) {
                const fault = JSON.parse(raw) as {
                    kind: '503' | 'malformed';
                    remaining: number;
                };
                if (fault.remaining > 0) {
                    fault.remaining -= 1;
                    localStorage.setItem(`e2e-fault:${url.pathname}`, JSON.stringify(fault));
                    if (fault.kind === 'malformed')
                        return Response.json({
                            data: { malformed: true },
                            meta: { requestId: crypto.randomUUID() },
                        });
                    return Response.json(
                        {
                            error: {
                                code: 'UPSTREAM_UNAVAILABLE',
                                message: 'Временная ошибка',
                                details: null,
                            },
                            meta: { requestId: crypto.randomUUID() },
                        },
                        { status: 503 },
                    );
                }
            }
            return nativeFetch(input, init);
        };
    });
}

async function setFault(page: Page, path: string, kind: '503' | 'malformed', remaining = 1) {
    await page.evaluate(
        ({ faultPath, faultKind, count }) =>
            localStorage.setItem(`e2e-fault:${faultPath}`, JSON.stringify({ kind: faultKind, remaining: count })),
        { faultPath: path, faultKind: kind, count: remaining },
    );
}

async function ensureServiceWorker(page: Page) {
    await expect
        .poll(() => page.evaluate(async () => Boolean(await navigator.serviceWorker.ready)).catch(() => false), {
            timeout: 30_000,
        })
        .toBe(true);
    if (!(await page.evaluate(() => Boolean(navigator.serviceWorker.controller)))) {
        await page.reload({ waitUntil: 'domcontentloaded' }).catch((error: unknown) => {
            if (
                !(error instanceof Error) ||
                (!error.message.includes('NS_BINDING_ABORTED') &&
                    !error.message.includes('net::ERR_ABORTED') &&
                    !error.message.includes('is interrupted by another navigation'))
            )
                throw error;
        });
        await page.getByText('Тестовые аккаунты', { exact: true }).waitFor();
    }
}

async function login(page: Page, email = 'pro1@meal-planner.test') {
    await installFetchHarness(page);
    await page.goto('/auth');
    await page.getByText('Тестовые аккаунты', { exact: true }).waitFor();
    await ensureServiceWorker(page);
    await page.getByLabel('Электронная почта', { exact: true }).fill(email);
    await page.getByLabel('Пароль', { exact: true }).fill('1');
    await page.getByRole('button', { name: 'Войти', exact: true }).click();
    await expect.poll(() => new URL(page.url()).pathname, { timeout: 60_000 }).toBe('/');
    await expect(page.getByRole('button', { name: 'Войти', exact: true })).toHaveCount(0);
    await expect(page.getByText(/Проверяем сессию/u)).toHaveCount(0, {
        timeout: 30_000,
    });
    await expect(page.getByRole('link', { name: /^Профиль:/u })).toBeVisible({
        timeout: 30_000,
    });
}

async function logout(page: Page) {
    await gotoExact(page, '/settings/account');
    await page.getByRole('button', { name: 'Выйти', exact: true }).click();
    await page.waitForURL((url) => url.pathname === '/auth');
}

async function gotoExact(page: Page, path: string) {
    let response = null;
    let lastError: unknown;
    for (let attempt = 1; attempt <= 3; attempt += 1) {
        try {
            response = await page.goto(path, { waitUntil: 'domcontentloaded' });
            lastError = undefined;
            break;
        } catch (error) {
            lastError = error;
            if (
                attempt === 3 ||
                !(error instanceof Error) ||
                (!error.message.includes('NS_ERROR_FAILURE') &&
                    !error.message.includes('NS_BINDING_ABORTED') &&
                    !error.message.includes('net::ERR_ABORTED') &&
                    !error.message.includes('is interrupted by another navigation'))
            )
                throw error;
            await page.waitForLoadState('domcontentloaded').catch(() => undefined);
        }
    }
    if (lastError) throw lastError;
    expect([200, 304], `${path}: document status`).toContain(response?.status());
    await expect
        .poll(
            async () => {
                const text = await page
                    .locator('main')
                    .innerText()
                    .catch(() => '');
                return text.trim().length > 0 && !text.includes('Проверяем сессию');
            },
            { timeout: 30_000 },
        )
        .toBe(true);
    expect(new URL(page.url()).pathname).toBe(path);
}

async function updateState(
    page: Page,
    mutation: 'special-consent-on' | 'partial-nutrition' | 'former-pro' | 'export-ready-short',
) {
    await page.evaluate(
        async ({ name, mutation: kind }) => {
            const database = await new Promise<IDBDatabase>((resolve, reject) => {
                const request = indexedDB.open(name, 1);
                request.onsuccess = () => resolve(request.result);
                request.onerror = () => reject(request.error);
            });
            await new Promise<void>((resolve, reject) => {
                const transaction = database.transaction('state', 'readwrite');
                const store = transaction.objectStore('state');
                const read = store.get('current');
                read.onerror = () => reject(read.error);
                read.onsuccess = () => {
                    const state = read.result;
                    const user = state.users.find((candidate: { login: string }) => candidate.login === 'pro1');
                    if (kind === 'special-consent-on') {
                        const consent = state.legal[user.id].consents.special_category;
                        consent.revision += 1;
                        consent.enabled = true;
                        consent.changedAt = new Date().toISOString();
                    }
                    if (kind === 'partial-nutrition') {
                        const entry = [...state.diary.entries]
                            .reverse()
                            .find((candidate: { userId: string }) => candidate.userId === user.id)?.entry;
                        entry.nutrition = {
                            energyKcal: '1000.5',
                            proteinG: null,
                            fatG: null,
                            carbohydrateG: null,
                            fiberG: null,
                        };
                        entry.completeness = 'partial';
                    }
                    if (kind === 'former-pro') {
                        user.plan = 'free';
                        for (const family of state.family.families) {
                            if (
                                family.plan === 'pro' &&
                                family.members.some(
                                    (member: { userId: string; leftAt: string | null }) =>
                                        member.userId === user.id && member.leftAt === null,
                                )
                            ) {
                                family.plan = 'plus';
                            }
                        }
                        const record = state.subscription.records.find(
                            (candidate: { userId: string }) => candidate.userId === user.id,
                        );
                        if (record) {
                            record.plan = 'free';
                            record.source = 'none';
                            record.subscriptionId = null;
                            record.period = null;
                            record.startsAt = null;
                            record.endsAt = null;
                            record.autoRenew = false;
                            record.downgradeToFreeAt = null;
                            record.scheduledPlan = null;
                            record.scheduledPeriod = null;
                            record.scheduledEndsAt = null;
                            record.version += 1;
                        }
                        if (!state.subscription.trialHistory.includes(user.id))
                            state.subscription.trialHistory.push(user.id);
                    }
                    if (kind === 'export-ready-short') {
                        const row = [...state.exports.jobs]
                            .reverse()
                            .find((candidate: { userId: string }) => candidate.userId === user.id);
                        row.job.status = 'ready';
                        row.job.completedAt = new Date().toISOString();
                        row.job.expiresAt = new Date(Date.now() + 15_000).toISOString();
                        row.job.failureCode = null;
                    }
                    store.put(state, 'current');
                };
                transaction.oncomplete = () => resolve();
                transaction.onabort = () => reject(transaction.error);
            });
            database.close();
        },
        { name: databaseName, mutation },
    );
}

async function rawRequest(page: Page, method: 'GET' | 'POST' | 'PUT', path: string, body?: unknown, ifMatch?: number) {
    return page.evaluate(
        async ({ method: requestMethod, path: requestPath, body: requestBody, ifMatch: expectedVersion }) => {
            const headers: Record<string, string> = {};
            if (requestMethod !== 'GET') {
                const csrfResponse = await fetch('/api/v1/auth/csrf', {
                    credentials: 'include',
                    cache: 'no-store',
                });
                const csrf = (await csrfResponse.json()) as { data: { token: string } };
                headers['content-type'] = 'application/json';
                headers['x-csrf-token'] = csrf.data.token;
                if (expectedVersion !== undefined) headers['if-match'] = `"${expectedVersion}"`;
            }
            const response = await fetch(requestPath, {
                method: requestMethod,
                credentials: 'include',
                cache: 'no-store',
                headers,
                body: requestBody === undefined ? undefined : JSON.stringify(requestBody),
            });
            return { status: response.status, body: await response.json() };
        },
        { method, path, body, ifMatch },
    );
}

async function createExport(page: Page) {
    await gotoExact(page, '/exports');
    await page.getByRole('button', { name: 'Проверить состав', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Состав экспорта' })).toBeVisible();
    await page.getByRole('button', { name: 'Создать экспорт', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: 'Подтвердите личность' });
    await dialog.getByLabel('Текущий пароль').fill('1');
    await dialog.getByRole('button', { name: 'Подтвердить', exact: true }).click();
    await expect(dialog).not.toBeVisible();
}

test('all AI routes render a request-free maintenance stub', async ({ page }) => {
    const requests: string[] = [];
    page.on('request', (request) => {
        if (/\/api\/v1\/ai(?:\/|$)/u.test(new URL(request.url()).pathname)) requests.push(request.url());
    });
    await login(page);
    for (const path of [
        '/ai',
        '/ai/history',
        '/ai/balance',
        '/ai/appeals',
        '/ai/00000000-0000-4000-8000-000000000001',
        '/ai/appeals/00000000-0000-4000-8000-000000000001',
    ]) {
        await gotoExact(page, path);
        await expect(
            page.getByRole('heading', {
                name: 'AI-функциональность временно отключена',
            }),
        ).toBeVisible();
    }
    expect(requests).toEqual([]);
});

test('special-category consent gates diary and analytics and diary date navigation survives DST', async ({ page }) => {
    await page.clock.setFixedTime(new Date('2026-03-29T00:30:00.000Z'));
    await login(page);
    await gotoExact(page, '/diary');
    await expect(
        page.getByRole('heading', {
            name: 'Дневник заблокирован настройкой согласия',
        }),
    ).toBeVisible();
    await gotoExact(page, '/diary/analytics');
    await expect(
        page.getByRole('heading', {
            name: 'Аналитика дневника заблокирована настройкой согласия',
        }),
    ).toBeVisible();
    await updateState(page, 'special-consent-on');
    await gotoExact(page, '/diary');
    await expect(page.getByRole('button', { name: /29 марта/u })).toBeVisible();
    await page.getByRole('button', { name: 'Следующий день' }).click();
    await expect(page.getByRole('button', { name: /30 марта/u })).toBeVisible();
    await page.getByRole('button', { name: 'Предыдущий день' }).click();
    await expect(page.getByRole('button', { name: /29 марта/u })).toBeVisible();
});

test('former Pro keeps read-only diary, incomplete nutrition and exact-money finance history', async ({ page }) => {
    await login(page);
    await updateState(page, 'special-consent-on');
    const today = await page.evaluate(() => {
        const value = new Date();
        const pad = (part: number) => String(part).padStart(2, '0');
        return `${value.getFullYear()}-${pad(value.getMonth() + 1)}-${pad(value.getDate())}`;
    });
    const diary = await rawRequest(page, 'POST', '/api/v1/diary', {
        eatenAt: new Date(`${today}T12:00:00`).toISOString(),
        meal: 'lunch',
        note: 'История former Pro',
        components: [
            {
                id: crypto.randomUUID(),
                source: { type: 'manual', name: 'Тестовое блюдо' },
                quantity: '1',
                unit: 'serv',
            },
        ],
        idempotencyKey: crypto.randomUUID(),
    });
    expect(diary.status).toBe(200);
    const profile = await rawRequest(page, 'PUT', '/api/v1/nutrition/profile', {
        goal: 'maintain',
        expectedVersion: null,
        idempotencyKey: crypto.randomUUID(),
    });
    expect(profile.status).toBe(200);
    expect(
        (
            await rawRequest(
                page,
                'POST',
                '/api/v1/nutrition/targets',
                {
                    effectiveFrom: today,
                    energyKcal: '2000',
                    proteinG: null,
                    fatG: null,
                    carbohydrateG: null,
                    fiberG: null,
                    expectedProfileVersion: 1,
                    idempotencyKey: crypto.randomUUID(),
                },
                1,
            )
        ).status,
    ).toBe(200);
    expect(
        (
            await rawRequest(page, 'POST', '/api/v1/finance/expenses', {
                category: 'groceries',
                amountMinor: 1005,
                occurredAt: new Date(`${today}T12:00:00`).toISOString(),
                financeConsent: true,
                idempotencyKey: crypto.randomUUID(),
            })
        ).status,
    ).toBe(200);
    await updateState(page, 'partial-nutrition');
    await updateState(page, 'former-pro');

    await gotoExact(page, '/diary');
    await expect(page.getByText('Режим чтения', { exact: true })).toBeVisible();
    await expect(page.getByText('Pro завершился: история сохранена, новые изменения отключены.')).toBeVisible();
    await expect(page.getByText('История former Pro')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Добавить приём пищи' })).toHaveCount(0);
    await gotoExact(page, '/diary/analytics');
    await expect(page.getByText('История только для чтения', { exact: true })).toBeVisible();
    await expect(page.getByText('1000.5 ккал')).toBeVisible();
    await expect(page.getByText(/с пропусками: 1/u)).toBeVisible();
    await expect(page.getByRole('button', { name: 'Сохранить профиль' })).toHaveCount(0);

    await gotoExact(page, '/finance');
    await expect(page.getByText('История только для чтения', { exact: true })).toBeVisible();
    await expect(page.getByRole('region', { name: 'Итоги периода' }).getByText(/10,05\s*₽/u)).toBeVisible();
    await gotoExact(page, '/finance/expenses');
    await expect(page.getByRole('button', { name: 'Добавить расход' })).toHaveCount(0);
    const detail = await page.locator('a[href^="/finance/expenses/"]').first().getAttribute('href');
    expect(detail).toBeTruthy();
    await gotoExact(page, detail!);
    await expect(page.getByText('История только для чтения', { exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Сохранить изменения' })).toHaveCount(0);
    await gotoExact(page, '/finance/analytics');
    await expect(page.getByText('Недостаточно данных', { exact: true }).first()).toBeVisible();
    await gotoExact(page, '/finance/prices');
    await expect(page.getByRole('button', { name: 'Добавить цену' })).toHaveCount(0);
});

test('export creation retries explicitly and storage delivery remains fail closed', async ({ page }) => {
    await login(page);
    await gotoExact(page, '/exports');
    await page.getByRole('button', { name: 'Проверить состав', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Состав экспорта' })).toBeVisible();
    await setFault(page, '/api/v1/exports', '503');
    await page.getByRole('button', { name: 'Создать экспорт', exact: true }).click();
    let dialog = page.getByRole('dialog', { name: 'Подтвердите личность' });
    await dialog.getByLabel('Текущий пароль').fill('1');
    await dialog.getByRole('button', { name: 'Подтвердить', exact: true }).click();
    await expect(page.getByRole('alert').filter({ hasText: 'Результат создания не подтверждён' })).toBeVisible();
    await page.getByRole('button', { name: 'Создать экспорт', exact: true }).click();
    dialog = page.getByRole('dialog', { name: 'Подтвердите личность' });
    await dialog.getByLabel('Текущий пароль').fill('1');
    await dialog.getByRole('button', { name: 'Подтвердить', exact: true }).click();
    await expect(dialog).not.toBeVisible();
    await expect(page.getByRole('heading', { name: 'Основные данные' })).toHaveCount(1);
    await expect(page.getByRole('alert').filter({ hasText: 'Защищённое хранилище ещё не подключено' })).toBeVisible({
        timeout: 15_000,
    });
    await expect(page.getByRole('button', { name: 'Скачать JSON' })).toBeDisabled();
});

test('ready export expires in place, download fails closed and another user cannot see it', async ({ page }) => {
    await login(page);
    await createExport(page);
    await updateState(page, 'export-ready-short');
    await gotoExact(page, '/exports');
    const job = page.getByRole('article').filter({
        has: page.getByRole('heading', { name: 'Основные данные', exact: true }),
    });
    const download = job.getByRole('button', { name: 'Скачать JSON' });
    await expect(download).toBeEnabled();
    await download.click();
    await expect(job.getByRole('alert').filter({ hasText: 'Защищённое скачивание пока недоступно' })).toBeVisible();

    await expect(job.getByText('Срок скачивания истёк')).toBeVisible({
        timeout: 20_000,
    });
    await expect(download).toBeDisabled();
    await expect(job.getByRole('link', { name: 'Проверить состав заново' })).toBeVisible();

    await logout(page);
    await login(page, 'user2@meal-planner.test');
    await gotoExact(page, '/exports');
    await expect(page.getByText('Вы ещё не создавали доступных экспортов.')).toBeVisible({ timeout: 30_000 });
    await expect(page.getByRole('heading', { name: 'Основные данные' })).toHaveCount(0);
});
