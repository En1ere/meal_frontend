import { z } from 'zod';
import { contracts } from '../shared/api/contracts.generated.js';
import type { MockState } from './model.js';

const bucket = contracts['GET /api/v1/ai/balance'].success.shape.data.shape.buckets.element;

export const aiStateSchema = z.object({
    buckets: z.array(
        bucket.extend({
            userId: z.uuid().nullable(),
            familyId: z.uuid().nullable().default(null),
            requiresConfirmation: z.boolean().default(false),
        }),
    ),
    seeded: z.array(z.uuid()),
});

export type AiState = z.infer<typeof aiStateSchema>;

export const createAiState = (): AiState => ({ buckets: [], seeded: [] });

export function ensureAiState(state: MockState, userId: string, now: number) {
    if (state.ai.seeded.includes(userId)) return;
    state.ai.seeded.push(userId);
    const user = state.users.find((candidate) => candidate.id === userId)!;
    const family = state.family.families.find(
        (candidate) =>
            !candidate.archived &&
            candidate.members.some((member) => member.userId === userId && member.leftAt === null),
    );
    const effectivePlan = family?.plan ?? user.plan;
    const allowance = effectivePlan === 'pro' ? 120 : effectivePlan === 'plus' ? 40 : 0;
    const recipients = family ? family.members.filter((member) => member.leftAt === null).length : 1;
    const granted = allowance ? Math.floor(allowance / recipients) : 40;
    const spent = Math.min(8, granted);
    state.ai.buckets.push({
        userId,
        familyId: allowance && family ? family.id : null,
        id: crypto.randomUUID(),
        kind: allowance ? 'subscription' : 'purchased',
        granted,
        balance: granted - spent,
        reserved: 0,
        available: granted - spent,
        requiresConfirmation: false,
        expiresAt: allowance ? (family?.periodEndsAt ?? new Date(now + 31 * 86_400_000).toISOString()) : null,
    });
    const familyReserve = family ? allowance - granted * recipients : 0;
    if (
        family &&
        familyReserve > 0 &&
        !state.ai.buckets.some((entry) => entry.kind === 'family_reserve' && entry.familyId === family.id)
    )
        state.ai.buckets.push({
            userId: null,
            familyId: family.id,
            id: crypto.randomUUID(),
            kind: 'family_reserve',
            granted: familyReserve,
            balance: familyReserve,
            reserved: 0,
            available: familyReserve,
            requiresConfirmation: true,
            expiresAt: family.periodEndsAt,
        });
}
