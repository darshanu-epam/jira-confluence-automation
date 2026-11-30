export interface PendingPageProps {
  title: string;
}

export const PendingPage = ({ title }: PendingPageProps) => (
  <section aria-labelledby="page-title">
    <h1 id="page-title">{title}</h1>
    <p role="status">This section is not implemented yet. No metric values are shown.</p>
  </section>
);
