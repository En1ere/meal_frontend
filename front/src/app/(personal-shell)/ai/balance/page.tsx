import { AiDisabledPage } from '../../../../features/ai-disabled/server.js';
export const metadata = { title: 'Баланс AI', robots: { index: false, follow: false } };
export default function Page() {
    return <AiDisabledPage />;
}
