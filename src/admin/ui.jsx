export function Page({ title, children }) {
  return (
    <div className="stack">
      <h1 style={{ fontSize: "1.6rem" }}>{title}</h1>
      {children}
    </div>
  );
}

export function Stat({ label, value }) {
  return (
    <div className="card" style={{ padding: "16px 18px" }}>
      <div className="muted" style={{ fontSize: ".78rem", textTransform: "uppercase", letterSpacing: ".08em", fontWeight: 700 }}>{label}</div>
      <div style={{ fontSize: "1.7rem", fontWeight: 800, fontFamily: "Sora, sans-serif" }}>{value}</div>
    </div>
  );
}

export function Table({ head, children }) {
  return (
    <div className="lb-wrap card" style={{ padding: 0 }}>
      <table className="lb">
        <thead><tr>{head.map((h) => <th key={h}>{h}</th>)}</tr></thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}

export function Field({ label, children }) {
  return <label style={{ display: "block", marginBottom: 10 }}><span className="muted" style={{ fontSize: ".85rem", fontWeight: 600 }}>{label}</span><div style={{ marginTop: 4 }}>{children}</div></label>;
}
