import './Loading.css';

// Skeletons shown while the first query is in flight. The header carries the
// brand mark and the label so the page says "loading" instead of "empty".
export default function Loading({ variant = 'cards', count = 8, label }) {
  const isRow = variant === 'rows';
  return (
    <div className="ld" role="status" aria-live="polite">
      <div className="ld-head">
        <span className="ld-mark" aria-hidden="true">
          蜂
        </span>
        <span className="ld-text">{label}</span>
        <span className="ld-dots" aria-hidden="true">
          <i />
          <i />
          <i />
        </span>
      </div>

      <div className={'ld-grid ld-' + variant}>
        {Array.from({ length: count }).map((_, i) => (
          <div
            className={'ld-item' + (isRow ? ' ld-item-row' : '')}
            key={i}
            style={{ animationDelay: Math.min(i, 10) * 70 + 'ms' }}
          >
            {isRow ? (
              <>
                <span className="ld-avatar" />
                <span className="ld-stack">
                  <span className="ld-line ld-w60" />
                  <span className="ld-line ld-w35" />
                </span>
                <span className="ld-line ld-w12" />
              </>
            ) : (
              <>
                <span className="ld-media" />
                <span className="ld-body">
                  <span className="ld-line ld-w75" />
                  <span className="ld-line ld-w45" />
                  <span className="ld-line ld-w30" />
                </span>
              </>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
