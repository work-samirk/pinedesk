import { useState } from "react";
import {
  AGENTS, HEALTH, NOW, PIPE, OUTER, STAFF, STEP_LATENCY,
  customer, dueLabel, fmtTime, staffName, type AgentKind,
} from "./data";
import { Titlebar } from "./parts";
import { ConnectSheet } from "./connect";
import { AuditTrail, CategoriesEditor, DataProtection, TemplatesEditor, UsersRoles } from "./admin";
import { isOpen, type Store } from "./store";
import { Avatar, BarList, Chan, Empty, Icon, MenuItem, Pill, Popover, Switch } from "./ui";

const KIND_CH: Record<AgentKind, "email" | "chat" | "facebook" | "voice"> = { email: "email", chat: "chat", social: "facebook", voice: "voice" };

// ---------------------------------------------------------------- approvals
export function Approvals({ s }: { s: Store }) {
  const [tab, setTab] = useState<"AI replies" | "Deadline extensions">("AI replies");
  const drafts = s.cases.filter((c) => c.draft && isOpen(c));
  const high = drafts.filter((c) => c.draft!.confidence >= 0.9);
  return (
    <div className="view"><div className="page" style={{ maxWidth: 920 }}>
      <Titlebar title="Approvals" sub="What the AI proposes and what people ask for, waiting for a decision">
        {tab === "AI replies" && high.length > 0 && <button className="btn p" onClick={() => high.forEach((c) => s.send(c.id, c.draft!.text, true))}><Icon n="check" s={16} />Approve {high.length} above 90%</button>}
      </Titlebar>
      <div className="tabs" role="tablist" style={{ marginTop: 0 }}>
        {(["AI replies", "Deadline extensions"] as const).map((t) => (
          <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)}>{t}<span className="n">{t === "AI replies" ? drafts.length : s.extensions.length}</span></button>
        ))}
      </div>
      {tab === "AI replies" ? (
        drafts.length === 0 ? <div className="card"><Empty title="All caught up">No AI replies are waiting.</Empty></div> :
        <ul className="list-rows card">
          {drafts.map((c) => (
            <li key={c.id}>
              <div className="item-top">
                <Chan c={c.channel} s={22} />
                <div className="grow"><button className="rowlink" onClick={() => s.go(`/inbox/${c.id}`)}>{c.subject}</button>
                  <div className="muted" style={{ fontSize: 12 }}><button className="link" style={{ fontSize: 12 }} onClick={() => s.go(`/customers/${c.customerId}`)}>{customer(c.customerId).name}</button>, {c.draft!.agent}, {Math.round(c.draft!.confidence * 100)}% confident</div></div>
                {c.draft!.confidence < 0.85 && <Pill tone="warn">Needs a careful read</Pill>}
              </div>
              <p className="quote">{c.draft!.text}</p>
              <div className="acts">
                <button className="btn sm p" onClick={() => s.send(c.id, c.draft!.text, true)}><Icon n="check" s={16} />Approve and send</button>
                <button className="btn sm" onClick={() => s.go(`/inbox/${c.id}`)}>Edit in case</button>
                <button className="btn sm d" onClick={() => s.discard(c.id)}>Reject</button>
              </div>
            </li>
          ))}
        </ul>
      ) : s.extensions.length === 0 ? <div className="card"><Empty title="All caught up">No extension requests are waiting.</Empty></div> : (
        <ul className="list-rows card">
          {s.extensions.map((x) => {
            const c = s.cases.find((k) => k.id === x.caseId)!;
            return (
              <li key={x.id}>
                <div><button className="rowlink" onClick={() => s.go(`/inbox/${c.id}`)}>{c.subject}</button><div className="muted" style={{ fontSize: 12 }}>{c.id}, asked by {staffName(x.by)} at {fmtTime(x.asked)}</div></div>
                <p className="quote">{x.reason}</p>
                <div className="muted" style={{ fontSize: 13 }}>Deadline moves from <b>{fmtTime(x.oldDue)}</b> to <b>{fmtTime(x.newDue)}</b></div>
                <div className="acts"><button className="btn sm p" onClick={() => s.decide(x.id, true)}>Approve extension</button><button className="btn sm d" onClick={() => s.decide(x.id, false)}>Reject</button></div>
              </li>
            );
          })}
        </ul>
      )}
    </div></div>
  );
}

// ---------------------------------------------------------------- team and deadlines
export function Team({ s }: { s: Store }) {
  const [status, setStatus] = useState<Record<string, "Online" | "Away" | "Offline">>(() => Object.fromEntries(STAFF.map((p) => [p.id, p.status])));
  const openCases = s.cases.filter(isOpen);
  const risk = openCases.filter((c) => dueLabel(c.due).tone !== "ok").sort((a, b) => a.due - b.due);
  const overdue = openCases.filter((c) => dueLabel(c.due).tone === "breach");
  const today = openCases.filter((c) => new Date(c.due).toDateString() === new Date(NOW).toDateString());
  const unassigned = openCases.filter((c) => !c.assignee).length;
  const reshuffle = (id: string) => {
    const online = STAFF.filter((p) => status[p.id] === "Online" && p.id !== id);
    const mine = openCases.filter((c) => c.assignee === id);
    mine.forEach((c, i) => s.assign(c.id, online[i % online.length].id));
    s.toast(`${mine.length} case${mine.length === 1 ? "" : "s"} reshuffled to people who are online`);
  };
  return (
    <div className="view"><div className="page">
      <Titlebar title="Team and deadlines" sub="Who has what, who is available and which cases are close to a deadline" />
      <div className="health" aria-label="System health">
        {HEALTH.map((h) => (
          <div key={h.name}><b><i className={`dot ${h.state === "Healthy" ? "" : "away"}`} />{h.name}</b><span className="muted">{h.state}, {h.note}</span></div>
        ))}
      </div>
      <div className="kpis">
        <div className="kpi"><div className="l">Open cases</div><div className="v">{openCases.length}</div><div className="d">{unassigned} not assigned</div></div>
        <div className="kpi"><div className="l">Due today</div><div className="v">{today.length}</div><div className="d">{today.length ? `last one at ${new Date(Math.max(...today.map((c) => c.due))).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Manila" })}` : "Nothing due"}</div></div>
        <div className="kpi"><div className="l">At risk</div><div className="v">{risk.length - overdue.length}</div><div className="d">under 4 hours left</div></div>
        <div className="kpi"><div className="l">Overdue</div><div className="v" style={{ color: overdue.length ? "var(--neg)" : undefined }}>{overdue.length}</div><div className={`d ${overdue.length ? "neg" : ""}`}>{overdue.length ? (overdue.every((c) => s.extensions.some((x) => x.caseId === c.id)) ? "Extension asked, not decided" : "Needs action now") : "None"}</div></div>
      </div>
      <div className="card tbl-wrap">
        <header><h2>Team status</h2><span className="muted">Open cases against capacity, and who can take more</span></header>
        <table className="tbl" style={{ marginTop: 8 }}>
          <thead><tr><th>Person</th><th>Status</th><th className="num">Open cases</th><th className="num">Done today</th><th className="num">Average handling</th><th /></tr></thead>
          <tbody>
            {STAFF.map((p) => {
              const n = openCases.filter((c) => c.assignee === p.id).length;
              const st = status[p.id];
              return (
                <tr key={p.id}>
                  <td><span className="item-top"><Avatar name={p.name} size={32} /><span><b style={{ fontWeight: 600 }}>{p.name}</b><div className="muted" style={{ fontSize: 12 }}>{p.role}, {p.unit}</div></span></span></td>
                  <td><span className="item-top"><i className={`dot ${st === "Away" ? "away" : st === "Offline" ? "off" : ""}`} />{st}</span></td>
                  <td className="num" style={{ color: n > p.capacity * 0.8 ? "var(--neg)" : undefined }}>{n} of {p.capacity}</td>
                  <td className="num">{p.doneToday}</td><td className="num">{p.handleMin} min</td>
                  <td className="num">
                    <span className="acts" style={{ justifyContent: "flex-end", flexWrap: "nowrap" }}>
                      {st !== "Online" && n > 0 && <button className="btn sm" onClick={() => reshuffle(p.id)}><Icon n="refresh" s={14} />Reshuffle</button>}
                      <Popover width={180} align="end" button={({ toggle, ref }) => <button ref={ref} className="btn sm" onClick={toggle}>Set status<Icon n="down" s={14} /></button>}>
                        {(close) => <>{(["Online", "Away", "Offline"] as const).map((x) => <MenuItem key={x} active={st === x} onClick={() => { setStatus({ ...status, [p.id]: x }); close(); }}>{x}</MenuItem>)}</>}
                      </Popover>
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="card">
        <header><h2>Cases that need action</h2><span className="muted">Closest deadline first</span></header>
        <div className="body" style={{ paddingTop: 4 }}>
          {risk.length === 0 && <div className="muted">No case is close to a deadline.</div>}
          {risk.map((c) => {
            const d = dueLabel(c.due);
            return (
              <div key={c.id} className="line-item" style={{ flexWrap: "wrap" }}>
                <Chan c={c.channel} s={20} />
                <div className="grow" style={{ minWidth: 200 }}>
                  <button className="rowlink" onClick={() => s.go(`/inbox/${c.id}`)}>{c.subject}</button>
                  <div style={{ fontSize: 12, color: d.tone === "breach" ? "var(--neg)" : "var(--warn)", fontWeight: 500 }}>{d.text} <span className="muted" style={{ fontWeight: 400 }}>{c.id}, {c.unit}</span></div>
                </div>
                <Popover width={230} align="end" button={({ toggle, ref }) => <button ref={ref} className="menu" onClick={toggle}>{staffName(c.assignee)}<Icon n="down" s={14} /></button>}>
                  {(close) => <><MenuItem active={!c.assignee} onClick={() => { s.assign(c.id, null); close(); }}>Unassigned</MenuItem>{STAFF.map((p) => <MenuItem key={p.id} active={c.assignee === p.id} onClick={() => { s.assign(c.id, p.id); s.toast(`Reassigned to ${p.name}`); close(); }}>{p.name}</MenuItem>)}</>}
                </Popover>
              </div>
            );
          })}
        </div>
      </div>
    </div></div>
  );
}

// ---------------------------------------------------------------- AI agents
export function Agents({ s }: { s: Store }) {
  const [paused, setPaused] = useState<Record<string, boolean>>({});
  const [kind, setKind] = useState<AgentKind>("email");
  const [connect, setConnect] = useState(false);
  const money = (n: number) => `₱${n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  const total = AGENTS.reduce((a, g) => a + g.runs * g.costPerRun, 0);
  const steps = PIPE[kind];
  return (
    <div className="view"><div className="page">
      <Titlebar title="AI agents" sub="Which agents work for the bank, the channels they listen to, what they did and what they cost. Last 30 days.">
        <button className="btn p" onClick={() => setConnect(true)}><Icon n="plug" s={16} />Connect a channel</button>
      </Titlebar>
      <div className="card"><header><h2>Connected channels</h2><span className="muted">Each agent reads and replies only on the channels connected here</span></header>
        <div className="body"><div className="conn-grid">
          {CONNECTED.map((c0) => { const c = c0.id && s.connected[c0.id] ? { ...c0, state: "on" as const, detail: c0.detail.replace(/(Developer|Page admin) access requested/, "Connected today · Social media agent") } : c0; return <div key={c.name} className={`conn ${c.state}`}><Chan c={c.ch} s={26} /><div className="grow"><b>{c.name}</b><small>{c.detail}</small></div><span className="state"><i />{c.state === "on" ? "Connected" : c.state === "wait" ? "Waiting" : "Not connected"}</span></div>; })}
        </div></div></div>
      {connect && <ConnectSheet s={s} onClose={() => setConnect(false)} />}
      <div className="kpis three">
        <div className="kpi"><div className="l">Runs</div><div className="v">{AGENTS.reduce((a, g) => a + g.runs, 0).toLocaleString("en-US")}</div><div className="d">{AGENTS.length} agents</div></div>
        <div className="kpi"><div className="l">Cost</div><div className="v">{money(total)}</div><div className="d">supplied by AgenticOrg</div></div>
        <div className="kpi"><div className="l">Cost per run</div><div className="v">{money(total / AGENTS.reduce((a, g) => a + g.runs, 0))}</div><div className="d">average across agents</div></div>
      </div>
      <div className="card tbl-wrap">
        <table className="tbl">
          <thead><tr><th>Agent</th><th>Status</th><th className="num">Runs</th><th className="num">Solved</th><th className="num">Handed over</th><th className="num">Failed</th><th className="num">Cost per run</th><th className="num">Approved / edited / rejected</th><th /></tr></thead>
          <tbody>
            {AGENTS.map((a) => (
              <tr key={a.id}>
                <td><span className="item-top"><Chan c={KIND_CH[a.kind]} s={20} /><b style={{ fontWeight: 600 }}>{a.name}</b></span></td>
                <td>{paused[a.id] ? <Pill>Paused</Pill> : <Pill tone="pos">Active</Pill>}</td>
                <td className="num">{a.runs}</td><td className="num">{a.solved}</td><td className="num">{a.handed}</td><td className="num">{a.failed}</td><td className="num">{money(a.costPerRun)}</td>
                <td className="num">{a.approved + a.edited + a.rejected === 0 ? "None" : `${a.approved} / ${a.edited} / ${a.rejected}`}</td>
                <td className="num"><button className="btn sm" onClick={() => { setPaused({ ...paused, [a.id]: !paused[a.id] }); s.toast(`${a.name} ${paused[a.id] ? "resumed" : "paused"}`); }}>{paused[a.id] ? "Resume" : "Pause"}</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="card">
        <header><h2>Pipeline each agent supplies</h2><span className="muted">Every case shows these stages. Only the first ones differ by channel.</span>
          <span className="seg-ctl sp" role="group" aria-label="Agent">{AGENTS.map((a) => <button key={a.id} aria-pressed={kind === a.kind} onClick={() => setKind(a.kind)}>{a.name.replace(" agent", "")}</button>)}</span></header>
        <div className="body">
          <div className="cols" style={{ alignItems: "start" }}>
            <div>
              {OUTER.map((o, i) => {
                const st = steps.filter((x) => x.outer === i);
                return (
                  <div key={o} className="line-item" style={{ alignItems: "flex-start" }}>
                    <Pill tone={st.length ? "pri" : ""}>{o}</Pill>
                    <div className="grow" style={{ fontSize: 13 }}>{st.length ? st.map((x) => x.name).join(", ") : <span className="muted">Handled by people in PineDesk</span>}</div>
                  </div>
                );
              })}
            </div>
            <div><div className="lbl" style={{ marginBottom: 10 }}>Average time per step, seconds</div>
              <BarList max={Math.max(...STEP_LATENCY[kind].map((x) => x.p95))} rows={STEP_LATENCY[kind].map((x) => ({ label: x.name, value: x.avg }))} fmt={(v) => `${v.toFixed(1)} s`} />
              <div className="muted" style={{ fontSize: 12, marginTop: 12 }}>Slowest 5% take up to {Math.max(...STEP_LATENCY[kind].map((x) => x.p95)).toFixed(1)} s on one step.</div></div>
          </div>
        </div>
      </div>
      <div className="muted" style={{ fontSize: 13 }}>Edited and rejected replies go to the subject matter experts, who use them to improve the knowledge base.</div>
    </div></div>
  );
}

const CONNECTED: { id?: string; name: string; detail: string; ch: "email" | "chat" | "facebook" | "messenger" | "x" | "linkedin" | "voice"; state: "on" | "wait" | "off" }[] = [
  { name: "Customer care mailbox", detail: "Microsoft Outlook shared mailbox · Email agent", ch: "email", state: "on" },
  { name: "Website chat", detail: "Website and online banking · Chat agent", ch: "chat", state: "on" },
  { name: "Facebook page", detail: "Comments on bank posts · Social media agent", ch: "facebook", state: "on" },
  { name: "Messenger", detail: "Private messages · Social media agent", ch: "messenger", state: "on" },
  { id: "x", name: "X", detail: "Developer access requested", ch: "x", state: "wait" },
  { id: "li", name: "LinkedIn", detail: "Page admin access requested", ch: "linkedin", state: "wait" },
  { name: "Hotline", detail: "Telephony provider · Voice agent", ch: "voice", state: "on" },
];

// ---------------------------------------------------------------- settings
export function Settings({ s }: { s: Store }) {
  const [tab, setTab] = useState("Brand");
  const [notify, setNotify] = useState({ Email: true, SMS: true, "In-app": true });
  const [hooks, setHooks] = useState({ "case.created": true, "deadline.near": true, "case.closed": true, "approval.decided": false });
  const [keys, setKeys] = useState([
    { id: "k1", name: "Email agent", scope: "cases:write, customers:read", last: "2 min ago", tail: "8f3a", revoked: false },
    { id: "k2", name: "Chat agent", scope: "cases:write, customers:read", last: "just now", tail: "c71e", revoked: false },
    { id: "k3", name: "Social media agent", scope: "cases:write", last: "14 min ago", tail: "2b90", revoked: false },
    { id: "k4", name: "Voice agent", scope: "cases:write, customers:read", last: "3 h ago", tail: "d04c", revoked: false },
  ]);
  const tabs = ["Brand", "Users and roles", "Categories and routing", "Templates", "Notifications", "Agent keys and webhooks", "Audit trail", "Data protection"];
  const sw = (hex: string, name: string) => <span className="swatch" key={name}><i style={{ background: hex }} />{name} {hex.toUpperCase()}</span>;
  const green = s.tenant === "landbank";
  return (
    <div className="view"><div className="page" style={{ maxWidth: 1040 }}>
      <Titlebar title="Settings" sub="Land Bank workspace. Set up by the bank admin, without an engineer." />
      <div className="tabs" role="tablist" style={{ marginTop: 0 }}>{tabs.map((t) => <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)}>{t}</button>)}</div>
      {tab === "Brand" && (
        <div>
          <div className="srow"><div><h2>Workspace colours</h2><p>Four values re-colour the whole product. Customers and staff see the bank's brand.</p></div>
            <div className="card"><div className="body" style={{ display: "flex", flexDirection: "column", gap: 14 }}>
              <div className="seg-ctl" role="group" aria-label="Colour set" style={{ alignSelf: "flex-start" }}>
                <button aria-pressed={!green} onClick={() => s.setTenant("default")}>Blue (default)</button><button aria-pressed={green} onClick={() => s.setTenant("landbank")}>Land Bank green</button>
              </div>
              <div className="swatches">{green ? [sw("#103a28", "Sidebar"), sw("#1b7a45", "Primary"), sw("#12602f", "Hover"), sw("#e4f3ea", "Selected tint")] : [sw("#0b1f4b", "Sidebar"), sw("#2b5ff2", "Primary"), sw("#1e48c8", "Hover"), sw("#eaf0fe", "Selected tint")]}</div>
              <div className="muted" style={{ fontSize: 12.5 }}>The system checks that the primary colour has 4.5:1 contrast with white text.</div>
            </div></div></div>
          <div className="srow"><div><h2>Logo and name</h2><p>Shown in the sidebar, the sign-in page and customer emails.</p></div>
            <div className="card"><div className="body item-top" style={{ gap: 16 }}><div className="mark" style={{ width: 48, height: 48, fontSize: 20, borderRadius: 12 }} aria-hidden="true">LB</div><div className="grow"><b style={{ fontWeight: 600 }}>Land Bank</b><div className="muted" style={{ fontSize: 12.5 }}>Square logo, at least 256 pixels</div></div><button className="btn sm" onClick={() => s.toast("Uploading a logo is not part of the prototype")}>Upload logo</button></div></div></div>
          <div className="srow"><div><h2>Replies and approval</h2><p>How the AI drafts sound and who approves them.</p></div>
            <div className="card"><div className="body"><dl className="kv" style={{ gridTemplateColumns: "160px 1fr" }}><dt>Tone</dt><dd>Formal</dd><dt>Reply languages</dt><dd>English, Filipino</dd><dt>Human review</dt><dd>Always, for every AI reply</dd><dt>Approver</dt><dd>Team manager, reminder after 24 hours</dd></dl></div></div></div>
          <div className="srow"><div><h2>Email signature</h2><p>Added to every email reply that PineDesk sends.</p></div>
            <div className="card"><div className="body quote" style={{ margin: 16, whiteSpace: "pre-line" }}>{"Best regards,\nLand Bank Customer Care\nOpen Monday to Friday, 08:00 to 17:00"}</div></div></div>
          <div className="srow"><div><h2>Domain and sender</h2><p>Where the desk lives and who customers hear from.</p></div>
            <div className="card"><div className="body"><dl className="kv" style={{ gridTemplateColumns: "140px 1fr" }}><dt>Desk address</dt><dd className="mono">support.landbank.example</dd><dt>Sender address</dt><dd className="mono">care@landbank.example</dd><dt>Reply-to name</dt><dd>Land Bank Customer Care</dd></dl></div></div></div>
        </div>
      )}
      {tab === "Users and roles" && <UsersRoles s={s} />}
      {tab === "Templates" && <TemplatesEditor s={s} />}
      {tab === "Audit trail" && <AuditTrail s={s} />}
      {tab === "Data protection" && <DataProtection s={s} />}
      {tab === "Categories and routing" && (
        <div>
          <CategoriesEditor s={s} />
          <div className="srow"><div><h2>Working calendar</h2><p>Deadlines count working days only.</p></div>
            <div className="card"><div className="body"><dl className="kv" style={{ gridTemplateColumns: "140px 1fr" }}><dt>Working days</dt><dd>Monday to Friday</dd><dt>Working hours</dt><dd>08:00 to 17:00, Asia/Manila</dd><dt>Holidays</dt><dd>2026 national holiday list, 18 days</dd></dl></div></div></div>
          <div className="srow"><div><h2>Calls</h2><p>Calls from the desk run on the telephony provider.</p></div>
            <div className="card"><div className="body"><dl className="kv" style={{ gridTemplateColumns: "180px 1fr" }}><dt>Provider</dt><dd>Exotel</dd><dt>Recording</dt><dd>On by default, with a notice at the start</dd><dt>Who can be called</dt><dd>Numbers on file in the bank's CRM</dd></dl></div></div></div>
        </div>
      )}
      {tab === "Notifications" && (
        <div className="srow"><div><h2>Channels for notices</h2><p>Customer and internal notices use approved, versioned templates.</p></div>
          <div className="card"><div className="body">
            {Object.entries(notify).map(([k, v]) => <div key={k} className="line-item"><div className="grow">{k}</div><Switch label={k} checked={v} onChange={(x) => setNotify({ ...notify, [k]: x })} /></div>)}
          </div></div></div>
      )}
      {tab === "Agent keys and webhooks" && (
        <div>
          <div className="srow"><div><h2>Agent keys</h2><p>Each AgenticOrg agent has its own key with limited scope, so the audit log shows which agent did what.</p></div>
            <div className="card"><div className="body">
              {keys.map((k) => (
                <div key={k.id} className="line-item" style={{ flexWrap: "wrap" }}>
                  <div className="grow" style={{ minWidth: 180 }}><b style={{ fontWeight: 600 }}>{k.name}</b><div className="muted" style={{ fontSize: 12 }}>{k.scope}, used {k.last}</div></div>
                  <span className="mono">pd_live_••••{k.tail}</span>
                  {k.revoked ? <Pill tone="neg">Revoked</Pill> : <>
                    <button className="btn sm" onClick={() => s.toast(`New secret created for ${k.name}`)}>Rotate</button>
                    <button className="btn sm d" onClick={() => setKeys(keys.map((x) => (x.id === k.id ? { ...x, revoked: true } : x)))}>Revoke</button></>}
                </div>))}
            </div></div></div>
          <div className="srow"><div><h2>Webhooks</h2><p>Signed events that tell AgenticOrg what happens next.</p></div>
            <div className="card"><div className="body">
              {Object.entries(hooks).map(([k, v]) => <div key={k} className="line-item"><div className="grow mono">{k}</div><Switch label={k} checked={v} onChange={(x) => setHooks({ ...hooks, [k]: x })} /></div>)}
            </div></div></div>
        </div>
      )}
    </div></div>
  );
}
