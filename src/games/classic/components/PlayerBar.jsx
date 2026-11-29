import { tx } from "../../../i18n/pages/play"; // QV-I18N
import { mmss } from "../timeFormat";

/* Board ke upar / neeche wali patti: naam + clock */
export default function PlayerBar({ name, sub, letter, clock, active, thinking, tone }) {
  return (
    <div className="pl-bar">
      <span className={`pl-avatar pl-avatar--${tone}`}>{letter}</span>

      <div className="pl-bar-text">
        <strong>{name}</strong>
        <span>{thinking ? tx("Thinking…") : sub}</span>
      </div>

      <span
        className={`pl-clock ${active ? "is-active" : ""} ${
          clock <= 30 ? "is-low" : ""
        }`}
      >
        {mmss(clock)}
      </span>
    </div>
  );
}
