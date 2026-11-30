import { useEffect, useMemo, useState } from "react";
import { LEAK_DEFS } from "./leaks";
import { useT } from "./i18n/i18n";
import { lit } from "./i18n/pages/today";
import { lt } from "./loopStrings";
import {
  REASONS, leakCount, loadRule, reasonTotals, recordCheck, ruleStreak, saveRule, startOfDay, topLeakOf,
} from "./loopStore";
import { useLocked, showUpgrade } from "./features/billing/paywall"; // QV-PAYWALL
import ProTag from "./components/ProTag"; // QV-PAYWALL
import "./ReviewLoop.css";

/*
  THE REVIEW LOOP: Moment -> Why -> Rule -> (agle game me) Check
  1. Moment: turning point par guess karo (pehle se hai)
  2. Why: "us waqt kya soch rahe the?" ek tap
  3. Rule: is game ki sabse mehengi aadat ka ek niyam, agle game ke liye
  Agla game review karte hi niyam apne aap check hota hai: nibha ya chook gaye.
*/

const leakTitle = (id) => LEAK_DEFS.find((d) => d.id === id)?.title || id;

/* Teen steps ki patli patti */
export function LoopSteps({ step }) {
  useT();
  const keys = ["stepMoment", "stepWhy", "stepRule"];

  return (
    <ol className="rl-steps" aria-label={lt("loopTitle")}>
      {keys.map((key, i) => (
        <li
          key={key}
          className={`rl-step ${step === i + 1 ? "is-on" : step > i + 1 ? "is-done" : ""}`}
          aria-current={step === i + 1 ? "step" : undefined}
        >
          <b>{i + 1}</b>
          <span>{lt(key)}</span>
        </li>
      ))}
    </ol>
  );
}

/* "Us waqt kya soch rahe the?" */
export function ReasonPicker({ san, value, onPick }) {
  useT();

  return (
    <div className="rl-why">
      <span className="st-label">{lt("whyAsk", { san })}</span>
      <div className="rl-chips" role="group" aria-label={lt("whyAsk", { san })}>
        {REASONS.map((id) => (
          <button
            key={id}
            type="button"
            className={`rl-chip ${value === id ? "is-on" : ""}`}
            aria-pressed={value === id}
            onClick={() => onPick(id)}
          >
            {lt(`r_${id}`)}
          </button>
        ))}
      </div>
      <p className="rl-note">{value ? lt(`tip_${value}`) : lt("whyNote")}</p>
    </div>
  );
}

/* Agle game ka niyam + pichle niyam ki jaanch + apni galtiyon ki wajah ka pattern */
export function RuleCard({ data, reasons }) {
  useT();
  const [rule, setRule] = useState(loadRule);
  const ruleLocked = useLocked("rule"); // QV-PAYWALL: "Save rule" Pro hai. Purana saved rule aur uski jaanch free rehti hai.
  const record = data.record;
  const gameId = data.game.id;

  const suggestion = useMemo(() => topLeakOf(record), [record]);
  const totals = useMemo(() => reasonTotals(reasons), [reasons]);

  // Ye game niyam save hone ke din ya baad ka hai, aur niyam isi game se nahi bana
  const qualifies = Boolean(rule) && rule.gameId !== gameId && record.time >= startOfDay(rule.savedAt);
  const thisCount = rule ? leakCount(record, rule.leakId) : 0;

  useEffect(() => {
    if (!qualifies) return;
    const next = recordCheck(gameId, thisCount, record.time);
    if (next) setRule(next);
  }, [qualifies, gameId, thisCount, record.time]);

  const check = rule?.checks.find((c) => c.gameId === gameId);
  const streak = ruleStreak(rule);
  const sameRule = Boolean(rule && suggestion && rule.leakId === suggestion.leakId);

  let status = "";
  if (rule) {
    if (rule.gameId === gameId) status = lt("ruleOwn");
    else if (check) status = check.count === 0 ? lt("ruleKept") : lt("ruleSlipped", { n: check.count });
    else if (!qualifies) status = lt("ruleOlder");
  }

  const topReason = REASONS.filter((id) => totals.counts[id]).sort((a, b) => totals.counts[b] - totals.counts[a])[0];

  return (
    <details className="q-card rl-rule">
      <summary>
        <span className="q-eyebrow">{lt("ruleTitle")}</span>
        <span className="rl-sum">
          {check ? (
            <span className={`rl-badge ${check.count === 0 ? "is-good" : "is-bad"}`}>
              {check.count === 0 ? lt("badgeKept") : lt("badgeSlipped", { n: check.count })}
            </span>
          ) : rule ? (
            <span className="rl-tag">{lit(leakTitle(rule.leakId))}</span>
          ) : (
            <span className="rl-none">{lt("ruleNoneShort")}</span>
          )}
        </span>
      </summary>

      <div className="rl-cols">
        {/* 1. Abhi ka niyam aur uski jaanch */}
        <div className="rl-block">
          <span className="st-label">{lt("ruleCurrent")}</span>
          {rule ? (
            <>
              <p className="rl-text">{lt(`rule_${rule.leakId}`)}</p>
              {status && <p className="rl-note">{status}</p>}
              {rule.checks.length > 0 && (
                <p className="rl-note">
                  {lt("ruleChecked", { n: rule.checks.length })}
                  {streak >= 2 ? ` · ${lt("ruleStreak", { n: streak })}` : ""}
                </p>
              )}
            </>
          ) : (
            <p className="rl-note">{lt("ruleNone")}</p>
          )}
        </div>

        {/* 2. Is game se naya niyam */}
        <div className="rl-block">
          <span className="st-label">{lt("ruleSuggest")}</span>
          {suggestion ? (
            <>
              <p className="rl-leak">{lt("ruleFrom", { leak: lit(leakTitle(suggestion.leakId)), n: suggestion.count })}</p>
              <p className="rl-text">{lt(`rule_${suggestion.leakId}`)}</p>
              <div className="st-actions">
                <button
                  type="button"
                  className="st-btn st-btn--primary"
                  disabled={sameRule}
                  onClick={() => (ruleLocked ? showUpgrade("rule", true) : setRule(saveRule(suggestion.leakId, gameId)))}
                >
                  {sameRule ? lt("ruleSaved") : rule ? lt("ruleReplace") : lt("ruleSave")}
                  {ruleLocked && !sameRule && <ProTag />}
                </button>
              </div>
            </>
          ) : (
            <p className="rl-note">{lt("ruleClean")}</p>
          )}
        </div>

        {/* 3. Galtiyon ki wajah ka pattern */}
        <div className="rl-block rl-block--wide">
          <span className="st-label">{lt("reasonsTitle")}</span>
          {totals.total ? (
            <>
              <div className="rl-bars">
                {REASONS.map((id) => (
                  <div key={id} className={`rl-bar ${id === topReason ? "is-top" : ""}`}>
                    <span>{lt(`r_${id}`)}</span>
                    <div>
                      <i style={{ width: `${((totals.counts[id] || 0) / totals.total) * 100}%` }} />
                    </div>
                    <b>{totals.counts[id] || 0}</b>
                  </div>
                ))}
              </div>
              {topReason && <p className="rl-note">{lt("reasonsTop", { reason: lt(`r_${topReason}`) })}</p>}
            </>
          ) : (
            <p className="rl-note">{lt("reasonsEmpty")}</p>
          )}
        </div>
      </div>
    </details>
  );
}
