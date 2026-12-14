import { AiDisabledPage } from '../../../../../features/ai-disabled/server.js';

export const metadata = { title: 'AI-апелляция', robots: { index: false, follow: false } };

export default function Page() {
    return <AiDisabledPage />;
}
