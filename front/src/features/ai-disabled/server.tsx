import styles from './ai-disabled.module.css';

export function AiDisabledPage() {
    return (
        <section className={styles.notice} role="status">
            <h1>AI-функциональность временно отключена</h1>
            <p>
                Помощник, история, баланс и обращения по AI сейчас недоступны. Приложение не отправляет запросы в
                AI-контур, пока функция отключена на уровне продукта.
            </p>
        </section>
    );
}
