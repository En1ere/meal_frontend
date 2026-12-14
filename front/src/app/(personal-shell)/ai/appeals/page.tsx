import { AiDisabledPage } from '../../../../features/ai-disabled/server.js';

export const metadata = { title: 'AI-апелляции', robots: { index: false, follow: false } };

export default function Page() {
    return <AiDisabledPage />;
}
