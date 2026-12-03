export default function PageHeader({ title, description, badge }) {
  return (
    <section className="page-intro">
      <div>
        <h2>{title}</h2>
        <p>{description}</p>
      </div>
      {badge && <span className="record-count">{badge}</span>}
    </section>
  );
}
