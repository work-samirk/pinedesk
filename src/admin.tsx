import { Fragment, useMemo, useState } from "react";
import { fmtTime } from "./data";
import { AUDIT_BASE, CATEGORIES, DSR, PERMISSIONS, REQUIRED_FIELDS, RETENTION, ROLES, TEMPLATES, USERS, type CategoryRow, type RoleName, type TemplateRow } from "./more-data";
import type { Store } from "./store";
import { Avatar, Icon, Pill, Switch } from "./ui";

const UNITS = ["Cards", "Loans", "Deposits", "Digital Banking", "Fraud", "Remittance", "Customer care"];

// ---------------------------------------------------------------- users and roles
export function UsersRoles({ s }: { s: Store }) {
  const [users, setUsers] = useState(USERS);
  const [invite, setInvite] = useState("");
  const set = (id: string, patch: Partial<(typeof USERS)[number]>) => setUsers(users.map((u) => (u.id === id ? { ...u, ...patch } : u)));
  return (
    <div>
      <div className="srow"><div><h2>People</h2><p>Who can sign in to PineDesk and what they are allowed to do. The bank admin manages this list without an engineer.</p></div>
        <div className="card tbl-wrap">
          <table className="tbl">
            <thead><tr><th>Person</th><th>Role</th><th>Unit</th><th>Last seen</th><th className="num">Active</th></tr></thead>
            <tbody>{users.map((u) => (
              <tr key={u.id} style={{ opacity: u.active ? 1 : 0.55 }}>
                <td><span className="item-top"><Avatar name={u.name} size={30} /><span><b style={{ fontWeight: 600 }}>{u.name}</b><div className="muted small">{u.email}</div></span></span></td>
                <td><select className="select" style={{ width: 200 }} aria-label={`Role for ${u.name}`} value={u.role} onChange={(e) => { set(u.id, { role: e.target.value as RoleName }); s.toast(`${u.name} is now ${e.target.value}`); }}>{ROLES.map((r) => <option key={r}>{r}</option>)}</select></td>
                <td>{u.unit}</td><td className="muted">{u.last}</td>
                <td className="num"><Switch label={`${u.name} active`} checked={u.active} onChange={(v) => { set(u.id, { active: v }); s.toast(v ? `${u.name} can sign in again` : `${u.name} can no longer sign in`); }} /></td>
              </tr>))}</tbody>
          </table>
          <div className="filters" style={{ padding: "12px 16px", borderTop: "1px solid var(--line)" }}>
            <input className="input" style={{ minWidth: 260 }} type="email" aria-label="Email to invite" placeholder="name@landbank.example" value={invite} onChange={(e) => setInvite(e.target.value)} />
            <button className="btn p" disabled={!invite.includes("@")} onClick={() => { s.toast(`Invitation sent to ${invite}`); setInvite(""); }}><Icon n="plus" s={14} />Invite a person</button>
          </div>
        </div></div>
      <div className="srow"><div><h2>What each role can do</h2><p>A role is a fixed set of permissions. Leaders can open Insights but cannot change a case.</p></div>
        <div className="card tbl-wrap">
          <table className="tbl perm">
            <thead><tr><th>Permission</th>{ROLES.map((r) => <th key={r} className="num">{r}</th>)}</tr></thead>
            <tbody>{PERMISSIONS.map((p) => (
              <tr key={p.label}><td>{p.label}</td>{ROLES.map((r) => <td key={r} className="num">{p.roles.includes(r) ? <Icon n="check" s={16} className="yes" /> : <span className="muted">-</span>}</td>)}</tr>))}</tbody>
          </table>
        </div></div>
    </div>
  );
}

// ---------------------------------------------------------------- categories, routing and required fields
export function CategoriesEditor({ s }: { s: Store }) {
  const [rows, setRows] = useState<CategoryRow[]>(CATEGORIES.map((c) => ({ ...c, required: [...c.required] })));
  const [open, setOpen] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [dirty, setDirty] = useState(false);
  const upd = (n: string, patch: Partial<CategoryRow>) => { setRows(rows.map((r) => (r.name === n ? { ...r, ...patch } : r))); setDirty(true); };
  const days = (h: number) => (h >= 24 && h % 24 === 0 ? `${h / 24} day${h === 24 ? "" : "s"}` : `${h} hours`);
  return (
    <div className="srow"><div><h2>Categories and routing</h2><p>Where a new case goes, how long the bank has, and what the executive must fill in before a case can move on. Fraud goes to the priority lane.</p></div>
      <div className="card tbl-wrap">
        <table className="tbl">
          <thead><tr><th>Category</th><th>Unit</th><th className="num">Deadline (hours)</th><th>Lane</th><th>Must be filled in</th></tr></thead>
          <tbody>{rows.map((r) => (
            <Fragment key={r.name}>
              <tr>
                <td><b style={{ fontWeight: 600 }}>{r.name}</b></td>
                <td><select className="select" style={{ width: 150 }} aria-label={`Unit for ${r.name}`} value={r.unit} onChange={(e) => upd(r.name, { unit: e.target.value })}>{UNITS.map((u) => <option key={u}>{u}</option>)}</select></td>
                <td className="num"><input className="input" style={{ width: 72, textAlign: "right" }} type="number" min={1} aria-label={`Deadline in hours for ${r.name}`} value={r.hours} onChange={(e) => upd(r.name, { hours: Math.max(1, Number(e.target.value) || 1) })} /><div className="muted small">{days(r.hours)}</div></td>
                <td><select className="select" style={{ width: 110 }} aria-label={`Lane for ${r.name}`} value={r.lane} onChange={(e) => upd(r.name, { lane: e.target.value as CategoryRow["lane"] })}><option>Standard</option><option>Priority</option></select></td>
                <td><button className="btn sm" aria-expanded={open === r.name} onClick={() => setOpen(open === r.name ? null : r.name)}>{r.required.length} field{r.required.length === 1 ? "" : "s"}<Icon n={open === r.name ? "up" : "down"} s={12} /></button></td>
              </tr>
              {open === r.name && (
                <tr className="exp"><td colSpan={5}>
                  <div className="chips" role="group" aria-label={`Required fields for ${r.name}`}>
                    {REQUIRED_FIELDS.map((f) => (
                      <button key={f} className="chip-f" aria-pressed={r.required.includes(f)} onClick={() => upd(r.name, { required: r.required.includes(f) ? r.required.filter((x) => x !== f) : [...r.required, f] })}>{f}</button>
                    ))}
                  </div>
                  <div className="muted small" style={{ marginTop: 8 }}>The case cannot be resolved until these are filled in. The AI agents collect them first.</div>
                </td></tr>
              )}
            </Fragment>))}</tbody>
        </table>
        <div className="filters" style={{ padding: "12px 16px", borderTop: "1px solid var(--line)" }}>
          <input className="input" style={{ minWidth: 220 }} aria-label="New category" placeholder="New category name" value={name} onChange={(e) => setName(e.target.value)} />
          <button className="btn" disabled={!name.trim() || rows.some((r) => r.name.toLowerCase() === name.trim().toLowerCase())} onClick={() => { setRows([...rows, { name: name.trim(), unit: "Customer care", hours: 72, lane: "Standard", required: [] }]); setName(""); setDirty(true); }}><Icon n="plus" s={14} />Add category</button>
          <span className="sp" style={{ marginLeft: "auto", display: "flex", gap: 8, alignItems: "center" }}>
            {dirty && <span className="muted small">Not saved yet</span>}
            <button className="btn p" disabled={!dirty} onClick={() => { setDirty(false); s.toast("Saved. New cases follow these rules. The change is in the audit trail."); }}>Save changes</button>
          </span>
        </div>
      </div></div>
  );
}

// ---------------------------------------------------------------- reply templates
export function TemplatesEditor({ s }: { s: Store }) {
  const [rows, setRows] = useState<TemplateRow[]>(TEMPLATES);
  const [editing, setEditing] = useState<string | null>(null);
  const [text, setText] = useState("");
  return (
    <div className="srow"><div><h2>Approved reply templates</h2><p>Staff and AI agents may only use approved wording for set notices. A change creates a new version, and the old version stays in the audit trail.</p></div>
      <div className="card"><div className="body" style={{ paddingTop: 4 }}>
        {rows.map((r) => (
          <div key={r.id} className="tpl">
            <div className="th"><b>{r.name}</b><Pill tone={r.status === "Approved" ? "pos" : "warn"}>{r.status}</Pill><span className="muted small">Version {r.version}, {r.lang}, updated {r.updated}</span>
              <span className="sp">{editing !== r.id && <button className="btn sm" onClick={() => { setEditing(r.id); setText(r.text); }}><Icon n="edit" s={14} />Edit</button>}
                {r.status === "Draft" && editing !== r.id && <button className="btn sm p" onClick={() => { setRows(rows.map((x) => (x.id === r.id ? { ...x, status: "Approved" } : x))); s.toast(`${r.name} approved`); }}>Approve</button>}</span></div>
            {editing === r.id ? (
              <>
                <textarea className="textarea" rows={3} aria-label={`Wording for ${r.name}`} value={text} onChange={(e) => setText(e.target.value)} />
                <div className="acts"><button className="btn sm p" disabled={!text.trim() || text === r.text} onClick={() => { setRows(rows.map((x) => (x.id === r.id ? { ...x, text: text.trim(), version: x.version + 1, status: "Draft", updated: "23 Nov 2026" } : x))); setEditing(null); s.toast(`Saved as version ${r.version + 1}. It goes live when approved.`); }}>Save as version {r.version + 1}</button><button className="btn sm" onClick={() => setEditing(null)}>Cancel</button></div>
              </>
            ) : <p className="quote">{r.text}</p>}
          </div>
        ))}
      </div></div></div>
  );
}

// ---------------------------------------------------------------- audit trail
export function AuditTrail({ s }: { s: Store }) {
  const [who, setWho] = useState<"All" | "Person" | "AI agent" | "System">("All");
  const [q, setQ] = useState("");
  const rows = useMemo(() => {
    const live = Object.entries(s.activity).flatMap(([key, list]) => list.map((a) => ({ at: a.at, type: "Person" as const, actor: "Ana Villanueva", action: a.text, target: key.startsWith("cust:") ? `Customer ${key.slice(5)}` : key })));
    return [...live, ...AUDIT_BASE].sort((a, b) => b.at - a.at);
  }, [s.activity]);
  const shown = rows.filter((r) => (who === "All" || r.type === who) && (!q || (r.actor + r.action + r.target).toLowerCase().includes(q.toLowerCase())));
  return (
    <div className="srow"><div><h2>Audit trail</h2><p>Every action by a person, an AI agent or the system, across all cases and settings. Anything you do in this prototype appears here too.</p></div>
      <div className="card tbl-wrap">
        <div className="filters" style={{ padding: "12px 16px" }}>
          <span className="seg-ctl" role="group" aria-label="Who">{(["All", "Person", "AI agent", "System"] as const).map((x) => <button key={x} aria-pressed={who === x} onClick={() => setWho(x)}>{x}</button>)}</span>
          <input className="input" style={{ minWidth: 220 }} type="search" aria-label="Search the audit trail" placeholder="Search by person, action or case" value={q} onChange={(e) => setQ(e.target.value)} />
          <button className="btn" style={{ marginLeft: "auto" }} onClick={() => s.toast("Export is not part of the prototype")}>Export CSV</button>
        </div>
        <table className="tbl"><thead><tr><th>When</th><th>Who</th><th>What happened</th><th>Where</th></tr></thead>
          <tbody>{shown.slice(0, 40).map((r, i) => (
            <tr key={i}><td className="nowrap">{fmtTime(r.at)}</td>
              <td><Pill tone={r.type === "AI agent" ? "ai" : r.type === "System" ? "" : "pri"}>{r.type}</Pill> <span style={{ marginLeft: 4 }}>{r.actor}</span></td>
              <td>{r.action}</td>
              <td>{/^LB-/.test(r.target) ? <button className="rowlink mono" onClick={() => s.go(`/inbox/${r.target}`)}>{r.target}</button> : <span className="muted">{r.target}</span>}</td></tr>))}
            {shown.length === 0 && <tr><td colSpan={4} className="muted">Nothing matches.</td></tr>}</tbody></table>
      </div></div>
  );
}

// ---------------------------------------------------------------- data protection and retention
export function DataProtection({ s }: { s: Store }) {
  const [years, setYears] = useState<Record<string, number>>(Object.fromEntries(RETENTION.map((r) => [r.label, r.years])));
  const [flags, setFlags] = useState({ mask: true, redact: true, record: true, export: false });
  return (
    <div>
      <div className="srow"><div><h2>How long data is kept</h2><p>After this time a job deletes the data and writes the deletion to the audit trail.</p></div>
        <div className="card"><div className="body">
          {RETENTION.map((r) => (
            <div key={r.label} className="line-item"><div className="grow"><b style={{ fontWeight: 600 }}>{r.label}</b><div className="muted small">{r.note}</div></div>
              <select className="select" style={{ width: 120 }} aria-label={`Retention for ${r.label}`} value={years[r.label]} onChange={(e) => { setYears({ ...years, [r.label]: Number(e.target.value) }); s.toast("Retention updated. It applies at the next nightly job."); }}>{[1, 2, 3, 5, 7, 10].map((y) => <option key={y} value={y}>{y} year{y === 1 ? "" : "s"}</option>)}</select></div>))}
        </div></div></div>
      <div className="srow"><div><h2>What staff and AI can see</h2><p>Protection rules that apply everywhere in PineDesk.</p></div>
        <div className="card"><div className="body">
          {([["mask", "Hide most of every account and card number", "Staff see the last four digits only"], ["redact", "Remove personal details before text reaches an AI model", "Names, numbers and addresses are replaced with labels"], ["record", "Play a recording notice at the start of every call", "Required for call recording"], ["export", "Allow staff to export customer lists", "Off keeps bulk exports with the bank admin"]] as const).map(([k, t, d]) => (
            <div key={k} className="line-item"><div className="grow"><b style={{ fontWeight: 600 }}>{t}</b><div className="muted small">{d}</div></div><Switch label={t} checked={flags[k]} onChange={(v) => { setFlags({ ...flags, [k]: v }); s.toast("Saved and written to the audit trail"); }} /></div>))}
        </div></div></div>
      <div className="srow"><div><h2>Customer data requests</h2><p>Requests to see, correct or delete a customer's data, with the date the bank must answer.</p></div>
        <div className="card tbl-wrap"><table className="tbl"><thead><tr><th>Request</th><th>Who</th><th>What</th><th>Answer by</th><th>State</th></tr></thead>
          <tbody>{DSR.map((d) => <tr key={d.id}><td className="mono">{d.id}</td><td>{d.who}</td><td>{d.type}</td><td>{d.due}</td><td><Pill tone={d.state === "Done" ? "pos" : d.state === "In progress" ? "pri" : "warn"}>{d.state}</Pill></td></tr>)}</tbody></table></div></div>
    </div>
  );
}
