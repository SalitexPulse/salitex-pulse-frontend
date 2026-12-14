/** Same shapes as the cards they stand for, so a section never flashes white while its numbers load. */
export function ScreenSkeleton({ today = false }: { today?: boolean }) {
  return (
    <div className="screen-skeleton" role="status" aria-live="polite" aria-label="Loading">
      <div className="skel-tiles">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="skel-card skel-tile">
            <span className="skeleton skel-line skel-w40" />
            <span className="skeleton skel-line skel-big" />
            <span className="skeleton skel-line skel-w60" />
          </div>
        ))}
      </div>
      <div className="skel-card skel-chart">
        <span className="skeleton skel-line skel-w30" />
        <span className="skeleton skel-block" />
      </div>
      <div className="skel-row">
        <div className="skel-card skel-list">
          {[0, 1, 2, 3].map((i) => (
            <span key={i} className="skeleton skel-line" />
          ))}
        </div>
        {!today && (
          <div className="skel-card skel-list">
            {[0, 1, 2, 3].map((i) => (
              <span key={i} className="skeleton skel-line" />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
