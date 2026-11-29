import { pt, showUpgrade } from "../features/billing/paywall";
import ProTag from "./ProTag";

// A calm "you used today's free ones" card. reason = a key of paywall.dict `why`.
export default function LockCard({ title, body, reason, children }) {
  return (
    <section className="q-card" style={{ maxWidth: 520, margin: "32px auto", padding: 24, textAlign: "center" }}>
      <h2 className="q-title">{title}</h2>
      <p className="q-muted" style={{ margin: "10px 0 16px" }}>{body}</p>
      {children}
      <button type="button" className="q-btn q-btn--primary" onClick={() => showUpgrade(reason, true)}>
        {pt("seePro")} <ProTag />
      </button>
    </section>
  );
}
