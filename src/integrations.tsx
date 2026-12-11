import { useState } from "react";
import { fmtTime } from "./data";
import { HOOK_LOG, INBOUND, INTEGRATIONS, SYNC_FAILS, crmRef } from "./more-data";
import { Titlebar } from "./parts";
import type { Store } from "./store";
import { Icon, Pill } from "./ui";

type Tab = "Connected systems" | "Sync failures" | "Webhook deliveries" | "Changes from the bank";
const TABS: Tab[] = ["Connected systems", "Sync failures", "Webhook deliveries", "Changes from the bank"];

/** Where PineDesk meets the bank's own systems. The numbers are sample data. */
export function Integrations({ s }: { s: Store }) {
  const [tab, setTab] = useState<Tab>("Connected systems");
  const [tested, setTested] = useState<Record<string, boolean>>({});
  const [fixed, setFixed] = useState<Record<string, boolean>>({});
  const [redelivered, setRedelivered] = useState<Record<string, boolean>>({});
  const [onlyFailed, setOnlyFailed] = useState(false);
  const [applied, setApplied] = useState<Record<string, boolean>>({});
  const fails = SYNC_FAILS.filter((f) => !fixed[f.caseId]);
  const hooks = HOOK_LOG.filter((h) => !onlyFailed || (h.code >= 400 && !redelivered[h.id]));
  const hookFails = HOOK_LOG.filter((h) => h.code >= 400 && !redelivered[h.id]).length;
  const review = INBOUND.filter((i) => i.state === "Needs a look" && !applied[i.id]).length;

  return (
    <div className="view"><div className="page">
      <Titlebar title="Integrations" sub="The bank's CRM and ticketing, core banking, identity, messages and calls. What PineDesk reads, what it writes and whether it is working." />
      <div className="kpis">
        <div className="kpi"><div className="l">Systems connected</div><div className="v">{INTEGRATIONS.length}</div><div className="d">{INTEGRATIONS.filter((i) => i.state === "Slow").length} running slow</div></div>
        <div className="kpi"><div className="l">Syncs to the bank's CRM today</div><div className="v">1,284</div><div className="d">every case becomes a ticket</div></div>
        <div className="kpi"><div className="l">Waiting for a retry</div><div className="v" style={{ color: fails.length ? "var(--neg)" : undefined }}>{fails.length}</div><div className={`d ${fails.length ? "neg" : ""}`}>{fails.length ? "Cases not yet in the CRM" : "All cases are in the CRM"}</div></div>
        <div className="kpi"><div className="l">Webhooks that failed</div><div className="v" style={{ color: hookFails ? "var(--neg)" : undefined }}>{hookFails}</div><div className="d">to AgenticOrg, last 24 hours</div></div>
      </div>

      <div className="tabs" role="tablist" style={{ marginTop: 0 }}>
        {TABS.map((t) => (
          <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)}>
            {t}{t === "Sync failures" && fails.length > 0 && <span className="n">{fails.length}</span>}{t === "Changes from the bank" && review > 0 && <span className="n">{review}</span>}
          </button>
        ))}
      </div>

      {tab === "Connected systems" && (
        <div className="sys-grid">
          {INTEGRATIONS.map((i) => (
            <section key={i.id} className="card sysc">
              <div className="sysh">
                <span className="sicon"><Icon n={i.icon} s={18} /></span>
                <div className="grow"><b>{i.name}</b><small>{i.mode}</small></div>
                <span className={`state ${i.state === "Healthy" ? "on" : "slow"}`}><i />{i.state}</span>
              </div>
              <p>{i.detail}</p>
              <dl className="kv" style={{ gridTemplateColumns: "92px 1fr" }}>
                <dt>Last activity</dt><dd>{tested[i.id] ? "Just now, connection tested" : i.last}</dd>
                <dt>Today</dt><dd>{i.today}</dd>
                <dt>Speed</dt><dd>{i.speed}</dd>
                {i.note && <><dt>Watch</dt><dd>{i.note}</dd></>}
              </dl>
              <div className="acts">
                <button className="btn sm" onClick={() => { setTested({ ...tested, [i.id]: true }); s.toast(`${i.name}: connection is working`); }}><Icon n="refresh" s={14} />Test connection</button>
                <button className="btn sm g" onClick={() => s.toast("Connection settings are not part of the prototype")}>Settings</button>
              </div>
            </section>
          ))}
        </div>
      )}

      {tab === "Sync failures" && (
        <div className="card tbl-wrap">
          <header><h2>Cases that did not reach the bank's systems</h2><span className="muted">PineDesk retries three times on its own, then waits for a person</span>
            <span className="sp"><button className="btn sm" disabled={!fails.length} onClick={() => { setFixed(Object.fromEntries(SYNC_FAILS.map((f) => [f.caseId, true]))); s.toast(`${fails.length} cases retried and synced`); }}><Icon n="refresh" s={14} />Retry all</button></span></header>
          {fails.length === 0 ? <div className="empty"><b>Everything is synced</b>Every case has a ticket in the bank's CRM.</div> : (
            <table className="tbl" style={{ marginTop: 8 }}>
              <thead><tr><th>Case</th><th>System</th><th>What went wrong</th><th className="num">Tries</th><th>Since</th><th /></tr></thead>
              <tbody>{fails.map((f) => (
                <tr key={f.caseId}>
                  <td><button className="rowlink mono" onClick={() => s.go(`/inbox/${f.caseId}`)}>{f.caseId}</button></td>
                  <td>{f.system}</td>
                  <td>{f.error}<div className="muted small">{f.fix}</div></td>
                  <td className="num">{f.attempts}</td><td>{fmtTime(f.since)}</td>
                  <td className="num"><button className="btn sm" onClick={() => { setFixed({ ...fixed, [f.caseId]: true }); s.toast(`${f.caseId} synced as ${crmRef(f.caseId)}`); }}>Retry</button></td>
                </tr>))}</tbody>
            </table>
          )}
        </div>
      )}

      {tab === "Webhook deliveries" && (
        <div className="card tbl-wrap">
          <header><h2>Events sent to AgenticOrg</h2><span className="muted">Signed, and retried with growing gaps if the receiver is down</span>
            <span className="sp seg-ctl" role="group" aria-label="Filter"><button aria-pressed={!onlyFailed} onClick={() => setOnlyFailed(false)}>All</button><button aria-pressed={onlyFailed} onClick={() => setOnlyFailed(true)}>Failed ({hookFails})</button></span></header>
          <table className="tbl" style={{ marginTop: 8 }}>
            <thead><tr><th>Event</th><th>Case</th><th>Sent to</th><th>Answer</th><th className="num">Tries</th><th>When</th><th /></tr></thead>
            <tbody>{hooks.map((h) => {
              const ok = h.code < 400 || redelivered[h.id];
              return (
                <tr key={h.id}>
                  <td className="mono">{h.event}</td>
                  <td><button className="rowlink mono" onClick={() => s.go(`/inbox/${h.caseId}`)}>{h.caseId}</button></td>
                  <td className="mono small">{h.endpoint}</td>
                  <td>{ok ? <Pill tone="pos">{redelivered[h.id] ? "200 after redelivery" : h.code}</Pill> : <Pill tone="neg">{h.code}</Pill>}</td>
                  <td className="num">{h.attempts}</td><td>{fmtTime(h.at)}</td>
                  <td className="num">{!ok && <button className="btn sm" onClick={() => { setRedelivered({ ...redelivered, [h.id]: true }); s.toast("Event delivered again"); }}>Redeliver</button>}</td>
                </tr>);
            })}</tbody>
          </table>
        </div>
      )}

      {tab === "Changes from the bank" && (
        <div className="card">
          <header><h2>Changes that came back from the bank's systems</h2><span className="muted">PineDesk applies safe ones and asks a person about the rest</span></header>
          <ul className="qlist" style={{ marginTop: 6 }}>
            {INBOUND.map((i) => {
              const ok = i.state === "Applied" || applied[i.id];
              return (
                <li key={i.id}>
                  <div className="qrow static">
                    <Icon n={i.system === "Core banking" ? "layers" : "refresh"} s={18} />
                    <span className="grow"><b>{i.text}</b><small>{i.system}, {fmtTime(i.at)}{i.caseId ? `, ` : ""}{i.caseId && <button className="link" style={{ fontSize: 12 }} onClick={() => s.go(`/inbox/${i.caseId}`)}>{i.caseId}</button>}</small></span>
                    {ok ? <Pill tone="pos">Applied</Pill> : <><Pill tone="warn">Needs a look</Pill><button className="btn sm p" onClick={() => { setApplied({ ...applied, [i.id]: true }); s.toast("Change applied to PineDesk"); }}>Apply</button></>}
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div></div>
  );
}
