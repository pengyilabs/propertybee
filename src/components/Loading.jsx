import './Loading.css';

// Shimmer placeholders shown while the first query is in flight. The label is
// visible so the page never claims "nothing here" before the data arrives.
export default function Loading({ variant = 'cards', count = 8, label }) {
  return (
    <div className="ld" role="status" aria-live="polite">
      <p className="ld-label">
        <span className="ld-spinner" aria-hidden="true" />
        <span>{label}</span>
      </p>
      <div className={'ld-grid ld-' + variant}>
        {Array.from({ length: count }).map((_, i) => (
          <div className="ld-block" key={i} />
        ))}
      </div>
    </div>
  );
}
