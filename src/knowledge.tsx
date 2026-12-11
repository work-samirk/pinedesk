import { useState } from "react";
import type { CaseT } from "./data";
import { assistantAnswer, kbFor } from "./more-data";
import type { Store } from "./store";
import { Icon } from "./ui";

/** Approved articles for this case, and a small assistant that answers from them only. */
export function KnowledgePanel({ s, c }: { s: Store; c: CaseT }) {
  const articles = kbFor(c.category);
  const [q, setQ] = useState("");
  const [log, setLog] = useState<{ q: string; text: string; source: string; found: boolean }[]>([]);
  const [seen, setSeen] = useState(c.id);
  if (seen !== c.id) { setSeen(c.id); setLog([]); setQ(""); }
  const ask = () => {
    const text = q.trim();
    if (!text) return;
    const a = assistantAnswer(text, c.category);
    setLog([{ q: text, ...a }, ...log]);
    setQ("");
    if (!a.found) s.toast("Logged as a knowledge gap");
  };
  return (
    <div className="sec kb">
      <h3>Knowledge<span className="muted small">For {c.category}</span></h3>
      <ul className="kblist">
        {articles.map((a) => (
          <li key={a.title}>
            <button onClick={() => s.toast("The full article opens in the knowledge base")}>
              <Icon n="note" s={15} /><span><b>{a.title}</b><small>{a.version}, updated {a.updated}</small></span>
            </button>
          </li>
        ))}
      </ul>
      <div className="assist">
        <label htmlFor={`as-${c.id}`}><Icon n="spark" s={14} />Ask the assistant</label>
        <div className="askrow">
          <input id={`as-${c.id}`} className="input" placeholder="For example: how do I block a card" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") ask(); }} />
          <button className="btn sm p" disabled={!q.trim()} onClick={ask}>Ask</button>
        </div>
        {log.slice(0, 2).map((a, i) => (
          <div key={i} className={`ans ${a.found ? "" : "gap"}`}>
            <span className="aq">{a.q}</span>
            <p>{a.text}</p>
            {a.found ? <small>From the approved article: {a.source}</small> : <small>No approved article matched.</small>}
          </div>
        ))}
        <p className="muted small">Answers come only from approved articles. Staff still decide what to send.</p>
      </div>
    </div>
  );
}
