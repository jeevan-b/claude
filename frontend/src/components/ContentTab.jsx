export default function ContentTab({ material }) {
  return (
    <section className="panel">
      <p className="muted small">
        This is what we read from your {material.page_count} uploaded page
        {material.page_count === 1 ? "" : "s"}. Quizzes and answers are based on it.
      </p>
      <pre className="extracted-text">{material.extracted_text}</pre>
    </section>
  );
}
