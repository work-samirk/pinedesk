import { ME, NOW, STAFF, VOLUME, agoLong, customer, dueLabel, firstName, fmtTime, turnOf, type CaseT } from "./data";
import { CHANNEL_DAILY, INCIDENTS } from "./more-data";
import { SplitBar } from "./charts";
import { PLATFORMS, SPIKE } from "./social-data";
import { isOpen, type Store } from "./store";
import { Chan, Icon, Pill } from "./ui";

export const CH_COLORS = { Email: "var(--c-email)", Chat: "var(--c-chat)", "Social media": "var(--c-social)", Voice: "var(--c-voice)", Hotline: "var(--c-hotline)" } as Record<string, string>;

/** Last n days of volume by channel. Built from one dataset, so every page adds up to the same totals. */
export function dailyByChannel(n: number) {
  const labels = Array.from({ length: n }, (_, i) => new Date(NOW - (n - 1 - i) * 86400000).toLocaleDateString("en-GB", { weekday: n <= 7 ? "short" : undefined, day: "numeric", month: n <= 7 ? undefined : "short", timeZone: "Asia/Manila" }));
  const series = VOLUME.map((v, ci) => ({ key: v.label, label: v.label, color: CH_COLORS[v.label], values: CHANNEL_DAILY[ci].slice(-n) }));
  return { labels, series };
}

const waitingKinds = ["Waiting on customer", "Waiting on unit", "Waiting on outside party"];

/** Home is one person's day: what needs them, what is waiting on others, and what changed. Team numbers live in Insights. */
export function Overview({ s }: { s: Store }) {
  const open = s.cases.filter(isOpen);
  const mine = open.filter((c) => c.assignee === ME.id);
  const drafts = mine.filter((c) => c.draft);
  const risk = mine.filter((c) => dueLabel(c.due).tone !== "ok");
  const overdue = mine.filter((c) => dueLabel(c.due).tone === "breach").length;
  const unassigned = open.filter((c) => !c.assignee).length;
  const waiting = mine.filter((c) => waitingKinds.includes(c.status));
  const act = mine.filter((c) => !waitingKinds.includes(c.status)).sort((a, b) => a.due - b.due);
  const callbacks = mine.filter((c) => c.callbackAt);
  const incidents = INCIDENTS.filter((i) => i.state !== "Resolved");
  const fb = PLATFORMS[0];
  const hour = Number(new Date(NOW).toLocaleString("en-GB", { hour: "2-digit", hour12: false, timeZone: "Asia/Manila" }));
  const today = new Date(NOW).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Manila" });
  const cap = STAFF.find((p) => p.id === ME.id)!.capacity;

  const tiles: { label: string; value: number; note: string; to: string; tone?: string }[] = [
    { label: "Drafts to approve", value: drafts.length, note: "AI replies waiting for you", to: "/inbox/~approve" },
    { label: "Close to the deadline", value: risk.length, note: overdue ? `${overdue} already overdue` : "None overdue", to: "/inbox/~risk", tone: overdue ? "neg" : "warn" },
    { label: "My open cases", value: mine.length, note: `Of ${cap} you can take`, to: "/inbox/~mine" },
    { label: "Nobody has these yet", value: unassigned, note: "Pick one up if you can", to: "/inbox/~unassigned" },
  ];

  const row = (c: CaseT) => {
    const tn = turnOf(c);
    const d = dueLabel(c.due);
    return (
      <li key={c.id}>
        <button className="qrow" onClick={() => s.go(`/inbox/${c.id}`)}>
          <Chan c={c.channel} s={22} />
          <span className="grow"><b>{c.subject}</b><small>{customer(c.customerId).name}, {c.id}, opened {agoLong(c.opened)}</small></span>
          <Pill tone={tn.tone}>{tn.label}</Pill>
          <span className={`qdue ${d.tone}`}>{d.text}</span>
        </button>
      </li>
    );
  };

  return (
    <div className="view"><div className="page dash">
      <div className="hello" data-enter>
        <div>
          <h1 className="display">{hour < 12 ? "Good morning" : "Good afternoon"}, {firstName(ME.name)}</h1>
          <p className="muted">{today} · Customer care · Land Bank of the Philippines</p>
        </div>
      </div>

      {incidents.length > 0 && (
        <div className="bannr warn incbar" data-enter>
          <Icon n="alert" s={16} />
          <span><b>{incidents.length} bank-wide incidents are open.</b> {incidents.map((i) => i.title).join(". ")}. Customers may be writing about these.</span>
          <span className="sp"><button className="btn sm" onClick={() => s.go("/insights/risk")}>See the incident board</button></span>
        </div>
      )}

      <section className="now" aria-label="Needs you now" data-enter>
        {tiles.map((t) => (
          <button key={t.label} className={`nowt ${t.tone ?? ""}`} onClick={() => s.go(t.to)}>
            <span className="v">{t.value}</span><span className="l">{t.label}</span><span className="n">{t.note}</span><Icon n="right" s={16} className="go" />
          </button>
        ))}
      </section>

      <div className="grid-2-1">
        <section className="card" data-enter>
          <header><h2>Your queue</h2><span className="muted">Closest deadline first</span><button className="link sp" onClick={() => s.go("/inbox/~mine")}>Open all</button></header>
          <ul className="qlist">{act.length ? act.slice(0, 7).map(row) : <li className="muted" style={{ padding: "14px 16px" }}>Nothing is waiting on you.</li>}</ul>
        </section>
        <div className="stackcol">
          <section className="card" data-enter>
            <header><h2>Your day</h2><span className="muted">Sample figures</span></header>
            <div className="body">
              <dl className="kv" style={{ gridTemplateColumns: "150px 1fr" }}>
                <dt>Closed today</dt><dd>{ME.doneToday}</dd>
                <dt>Average handling</dt><dd>{ME.handleMin} min</dd>
                <dt>Open against capacity</dt><dd>{mine.length} of {cap}</dd>
                <dt>Call-backs due</dt><dd>{callbacks.length ? callbacks.map((c) => `${customer(c.customerId).name} at ${c.callbackAt}`).join(", ") : "None"}</dd>
              </dl>
            </div>
          </section>
          <section className="card social-pulse" data-enter>
            <header><h2>Social pulse</h2><button className="link" onClick={() => s.go("/social")}>Open</button></header>
            <div className="body">
              <div className="spike"><Icon n="zap" s={16} /><span><b>{SPIKE.theme}</b> comments are 3× the usual level today.</span></div>
              <SplitBar label="Facebook page sentiment" parts={[{ label: "Negative", value: fb.neg, color: "var(--neg)" }, { label: "Neutral", value: fb.neu, color: "var(--neu)" }, { label: "Positive", value: fb.pos, color: "var(--pos)" }]} />
            </div>
          </section>
        </div>
      </div>

      <div className="grid-1-1">
        <section className="card" data-enter>
          <header><h2>AI drafts for you</h2><span className="muted">Read each one before it goes out</span><button className="link sp" onClick={() => s.go("/approvals")}>Approvals</button></header>
          <ul className="qlist">
            {drafts.length === 0 && <li className="muted" style={{ padding: "14px 16px" }}>No drafts are waiting.</li>}
            {drafts.map((c) => (
              <li key={c.id}>
                <div className="qrow static">
                  <Chan c={c.channel} s={22} />
                  <span className="grow"><button className="rowlink" onClick={() => s.go(`/inbox/${c.id}`)}>{c.subject}</button><small>{c.draft!.agent}, {Math.round(c.draft!.confidence * 100)}% confident</small></span>
                  <button className="btn sm p" onClick={() => s.send(c.id, c.draft!.text, true)}><Icon n="check" s={14} />Approve</button>
                </div>
              </li>
            ))}
          </ul>
        </section>
        <section className="card" data-enter>
          <header><h2>Waiting on others</h2><span className="muted">Nothing for you to do until they answer</span></header>
          <ul className="qlist">
            {waiting.length === 0 && <li className="muted" style={{ padding: "14px 16px" }}>Nothing is waiting on others.</li>}
            {waiting.map((c) => (
              <li key={c.id}>
                <button className="qrow" onClick={() => s.go(`/inbox/${c.id}`)}>
                  <Chan c={c.channel} s={22} />
                  <span className="grow"><b>{c.subject}</b><small>{turnOf(c).label}{c.referral ? `, answer expected ${fmtTime(c.referral.expected)}` : `, deadline ${fmtTime(c.due)}`}</small></span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div></div>
  );
}
