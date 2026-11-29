import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { useT, getLang } from "../../i18n/i18n";
import { tx } from "../../i18n/pages/app";
import { getLocalJSON, setLocalJSON } from "../../storage";
import { track } from "../telemetry/track";
import { getCoachContext, getCoachVersion, subscribeCoachContext } from "./coachContext";
import { streamCoach } from "./coachApi";
import { chipsFor, errorKey, lessonLabel, newId, shouldNudge, storable, todayKey, trimHistory } from "./coachLogic";
import { ct } from "./strings";
import "./coach.css";

const CHAT_KEY = "qv-coach-chat";
const NUDGE_KEY = "qv-coach-nudge";
const NUDGE_DELAY_MS = 6000;
const NUDGE_SHOW_MS = 12000;

function autoGrow(el) {
  if (!el) return;
  el.style.height = "auto";
  el.style.height = Math.min(el.scrollHeight, 120) + "px";
}

// Floating coach: a round button on every page that opens a chat. `page` is the open page of the app.
// Pages describe what the player is looking at with useCoachContext(); live games never share position data.
export default function Coach({ page }) {
  useT();
  const version = useSyncExternalStore(subscribeCoachContext, getCoachVersion, getCoachVersion);
  const pageCtx = useMemo(() => getCoachContext(page) || {}, [page, version]);

  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState(() => {
    const saved = getLocalJSON(CHAT_KEY, []);
    return Array.isArray(saved) ? saved : [];
  });
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [nudge, setNudge] = useState(null);

  const messagesRef = useRef(messages);
  messagesRef.current = messages;
  const pageRef = useRef(page);
  pageRef.current = page;
  const pageCtxRef = useRef(pageCtx);
  pageCtxRef.current = pageCtx;
  const openRef = useRef(open);
  openRef.current = open;
  const busyRef = useRef(false);
  const abortRef = useRef(null);
  const logRef = useRef(null);
  const inputRef = useRef(null);
  const fabRef = useRef(null);
  const refocusFab = useRef(false);

  // Keep the chat on this device (per account) once an answer is complete.
  useEffect(() => {
    if (!busy) setLocalJSON(CHAT_KEY, storable(messages));
  }, [messages, busy]);

  useEffect(() => {
    const el = logRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages, open, status]);

  useEffect(() => {
    if (open) inputRef.current?.focus();
    else if (refocusFab.current) {
      refocusFab.current = false;
      fabRef.current?.focus();
    }
  }, [open]);

  useEffect(() => () => abortRef.current?.abort(), []);

  const send = useCallback(async (raw, { base, extra } = {}) => {
    const text = String(raw ?? "").trim();
    if (!text || busyRef.current) return;
    busyRef.current = true;

    const history = base ?? messagesRef.current;
    const userMsg = { id: newId(), role: "user", content: text };
    const botId = newId();
    setMessages([...history, userMsg, { id: botId, role: "assistant", content: "", pending: true }]);
    setInput("");
    if (inputRef.current) inputRef.current.style.height = "auto";
    setBusy(true);
    setStatus("thinking");

    const ac = new AbortController();
    abortRef.current = ac;
    const patch = (fn) => setMessages((list) => list.map((m) => (m.id === botId ? fn(m) : m)));

    try {
      const facts = await import("./coachFacts");
      const context = await facts.buildContext({ page: pageRef.current, pageCtx: pageCtxRef.current, extra, onStatus: setStatus });
      if (ac.signal.aborted) throw Object.assign(new Error("aborted"), { name: "AbortError" });
      setStatus("thinking");
      await streamCoach({
        messages: trimHistory([...history, userMsg]),
        context,
        lang: getLang(),
        signal: ac.signal,
        onDelta: (d) => patch((m) => ({ ...m, content: m.content + d })),
      });
      patch((m) => ({ ...m, pending: false }));
      track("coach_msg", { page: pageRef.current });
    } catch (e) {
      if (e?.name === "AbortError") {
        setMessages((list) => list.filter((m) => !(m.id === botId && !m.content)).map((m) => (m.id === botId ? { ...m, pending: false } : m)));
      } else {
        console.error("Coach failed:", e);
        track("coach_error", { code: String(e?.code || "unknown").slice(0, 40) });
        const message = ct(errorKey(e?.code, e?.status));
        patch((m) => ({ ...m, pending: false, error: true, content: m.content ? `${m.content}\n\n${message}` : message }));
      }
    } finally {
      busyRef.current = false;
      abortRef.current = null;
      setBusy(false);
      setStatus("");
    }
  }, []);

  // Other parts of the app open the coach with a question: window.dispatchEvent(new CustomEvent("qv-coach-ask", { detail }))
  // detail: { leakId, nudge? }  or  { lesson }  or  {} (just open)
  useEffect(() => {
    let alive = true;
    async function onOpen(event) {
      const d = event.detail || {};
      setOpen(true);
      setNudge(null);
      let ask = "";
      let extra;
      try {
        if (d.leakId) {
          const facts = await import("./coachFacts");
          const leak = await facts.leakFacts(d.leakId);
          extra = leak ? { leak } : undefined;
          ask = ct(d.nudge ? "ask_nudge" : "ask_leak", { title: leak?.title || d.leakId });
        } else if (d.lesson) {
          ask = ct("ask_lesson", { lesson: lessonLabel(d.lesson) });
        }
      } catch {
        /* fall back to just opening the panel */
      }
      if (!alive || !ask) return;
      if (busyRef.current) setInput(ask);
      else send(ask, { extra });
    }
    window.addEventListener("qv-coach-ask", onOpen);
    return () => {
      alive = false;
      window.removeEventListener("qv-coach-ask", onOpen);
    };
  }, [send]);

  // One small, free (no model call) nudge per day so the site feels alive. Never during a game.
  useEffect(() => {
    const timer = setTimeout(async () => {
      try {
        const key = todayKey();
        const lastKey = getLocalJSON(NUDGE_KEY, "");
        if (lastKey === key || pageRef.current === "Play" || openRef.current) return;
        const facts = await import("./coachFacts");
        const top = await facts.topLeakTitle();
        if (!top || !shouldNudge({ page: pageRef.current, open: openRef.current, lastKey, key, hasLeak: true })) return;
        setLocalJSON(NUDGE_KEY, key);
        setNudge(top);
        track("coach_nudge", { leak: top.id });
      } catch {
        /* no nudge today */
      }
    }, NUDGE_DELAY_MS);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!nudge) return undefined;
    const timer = setTimeout(() => setNudge(null), NUDGE_SHOW_MS);
    return () => clearTimeout(timer);
  }, [nudge]);

  function openPanel() {
    setOpen(true);
    setNudge(null);
    track("coach_open", { page });
  }

  function closePanel() {
    refocusFab.current = true;
    setOpen(false);
  }

  function stop() {
    abortRef.current?.abort();
  }

  function clearChat() {
    abortRef.current?.abort();
    setMessages([]);
    setLocalJSON(CHAT_KEY, []);
  }

  function retry(index) {
    const asked = messages[index - 1];
    if (!asked || asked.role !== "user") return;
    send(asked.content, { base: messages.slice(0, index - 1) });
  }

  const live = page === "Play" || Boolean(pageCtx.live);
  const chips = chipsFor({ ...pageCtx, live });
  const chip = live
    ? ct("chipLive")
    : pageCtx.hideAnswer
      ? ct("chipGuess")
      : pageCtx.fen
        ? ct("chipPosition")
        : ct("chipPage", { page: tx(page) });

  if (!open) {
    return (
      <>
        {nudge && page !== "Play" && (
          <div className="qco-nudge" role="status">
            <button
              type="button"
              className="qco-nudge__text"
              onClick={() => window.dispatchEvent(new CustomEvent("qv-coach-ask", { detail: { leakId: nudge.id, nudge: true } }))}
            >
              {ct("nudge", { title: nudge.title })}
            </button>
            <button type="button" className="qco-nudge__x" aria-label={ct("close")} onClick={() => setNudge(null)}>
              ×
            </button>
          </div>
        )}
        <button ref={fabRef} type="button" className="qco-fab" onClick={openPanel} aria-label={ct("open")} title={ct("open")}>
          <span aria-hidden="true">♞</span>
          {nudge && <span className="qco-fab__dot" aria-hidden="true" />}
        </button>
      </>
    );
  }

  return (
    <section
      className="qco-panel"
      role="dialog"
      aria-label={ct("title")}
      onKeyDown={(e) => {
        if (e.key === "Escape") closePanel();
      }}
    >
      <header className="qco-head">
        <span className="qco-avatar" aria-hidden="true">♞</span>
        <div className="qco-head__text">
          <b>{ct("title")}</b>
          <span className="qco-chip">{chip}</span>
        </div>
        <button type="button" className="qco-iconbtn" onClick={clearChat} title={ct("clear")} aria-label={ct("clear")} disabled={!messages.length}>
          ↺
        </button>
        <button type="button" className="qco-iconbtn" onClick={closePanel} title={ct("close")} aria-label={ct("close")}>
          ×
        </button>
      </header>

      <div className="qco-log" ref={logRef} role="log" aria-live="polite" aria-busy={busy}>
        {messages.length === 0 && <div className="qco-msg qco-msg--bot">{live ? ct("helloLive") : ct("hello")}</div>}
        {messages.map((m, i) => (
          <div key={m.id} className={`qco-msg qco-msg--${m.role === "user" ? "me" : "bot"}${m.error ? " is-error" : ""}`}>
            {m.pending && !m.content ? (
              <span className="qco-wait">
                <span className="qco-dots" aria-hidden="true"><i /><i /><i /></span>
                <span>{status === "analysing" ? ct("analysing") : ct("thinking")}</span>
              </span>
            ) : (
              m.content
            )}
            {m.error && i === messages.length - 1 && !busy && (
              <button type="button" className="qco-retry" onClick={() => retry(i)}>
                {ct("retry")}
              </button>
            )}
          </div>
        ))}
      </div>

      <div className="qco-foot">
        {!busy && (
          <div className="qco-chips">
            {chips.map((k) => (
              <button key={k} type="button" className="qco-pill" onClick={() => send(ct(k))}>
                {ct(k)}
              </button>
            ))}
          </div>
        )}
        <form
          className="qco-form"
          onSubmit={(e) => {
            e.preventDefault();
            send(input);
          }}
        >
          <textarea
            ref={inputRef}
            className="qco-input"
            rows={1}
            value={input}
            maxLength={1000}
            placeholder={ct("placeholder")}
            aria-label={ct("placeholder")}
            onChange={(e) => {
              setInput(e.target.value);
              autoGrow(e.target);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                send(input);
              }
            }}
          />
          {busy ? (
            <button type="button" className="qco-send is-stop" onClick={stop} aria-label={ct("stop")} title={ct("stop")}>
              ■
            </button>
          ) : (
            <button type="submit" className="qco-send" disabled={!input.trim()} aria-label={ct("send")} title={ct("send")}>
              ↑
            </button>
          )}
        </form>
        <p className="qco-note">{ct("note")}</p>
      </div>
    </section>
  );
}
