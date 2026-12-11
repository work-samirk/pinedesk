import { useEffect, useMemo, useState } from "react";
import {
  AGENTS, CHANNEL_LABEL, DAILY, EXCEPTIONS, EXC_REASONS, FIELD_EDITS, NOW, STAFF, STEP_LATENCY, TOTAL_VOLUME, UNIT_SLA, VOLUME,
  dueLabel, fmtTime, type AgentKind,
} from "./data";
import { Columns, HBars, Legend, Lines, SplitBar, StackedBars } from "./charts";
import { CH_COLORS, dailyByChannel } from "./overview";
import {
  ACCURACY_TREND, AI_BUDGET, AI_RATE_TREND, BLOCK_MIN, CAT_STATS, COMPLIANCE, CONF_BUCKETS, COST_BEFORE, CSAT_DIST, CSAT_FOLLOWUP, CSAT_HANDLER, DELTA, DRAFT_TREND, ESCALATED, EXT_STATS,
  FIRST_REPLY, FRAUD_FUNNEL, FRAUD_TYPES, FUNNEL_RESOLVED, HANDOVER_REASONS, HOURS, OVERALL, PAST_INCIDENTS, PLAN, PREV_DAILY, QA_TREND, REOPENED, ROOT_CAUSES, SOCIAL_GLANCE,
  STAFFED, TONE_MIX, TOP_ISSUES, UNITS_ALL, UNIT_EXTRA, WAIT_STAGES, WEEK_HEAT, WEEK_LABELS, WITHIN_TREND, fmtMin, unitStat, type Period,
} from "./insights-data";
import { BASELINES, CHANNEL_DAILY, CSAT, HOOK_LOG, INCIDENTS, KB_GAPS, QA_CHECKS, SYNC_FAILS, channelTotal, periodTotal } from "./more-data";
import { Detail, BankTag, Funnel, Kpi, Section, WeekHeat } from "./insights-parts";
import { PLATFORMS, SPIKE, THEME_WEEK, DAILY_BY_TYPE, DAYS, split } from "./social-data";
import { Titlebar } from "./parts";
import { isOpen, type Store } from "./store";
import { BarList, Chan, Icon, Pill, Switch } from "./ui";

const KIND_CH: Record<AgentKind, "email" | "chat" | "facebook" | "voice"> = { email: "email", chat: "chat", social: "facebook", voice: "voice" };
const KIND_IDX: Record<AgentKind, number> = { email: 0, chat: 1, social: 2, voice: 3 };
const SECTIONS = [
  ["summary", "Summary"], ["demand", "Demand"], ["speed", "Speed"], ["quality", "Quality"], ["ai", "AI"],
  ["cost", "Cost"], ["experience", "Customers"], ["risk", "Risk"], ["units", "Units"],
] as const;
/** Links from other pages, including the old tab names. */
const SLUG: Record<string, string> = { overview: "summary", brief: "summary", volume: "demand", deadlines: "speed", operations: "risk", voice: "experience" };

const money = (n: number, d = 2) => `₱${n.toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d })}`;
const tot = (a: number[]) => a.reduce((x, y) => x + y, 0);
const pct = (a: number, b: number) => (b ? Math.round(((a - b) / b) * 1000) / 10 : 0);
const rag = (v: number, ok: number, warn: number, lowerIsBetter = false): "ok" | "warn" | "bad" => (lowerIsBetter ? (v <= ok ? "ok" : v <= warn ? "warn" : "bad") : v >= ok ? "ok" : v >= warn ? "warn" : "bad");
const cell = (tone: "ok" | "warn" | "bad") => `sc ${tone}`;

/** Insights is the leadership dashboard. One long page in sections, with a sticky bar to jump between them. */
export function Insights({ s, slug }: { s: Store; slug: string | null }) {
  const [period, setPeriod] = useState<Period>(30);
  const [chan, setChan] = useState<"all" | AgentKind>("all");
  const [unit, setUnit] = useState("all");
  const [compare, setCompare] = useState(true);
  const [sent, setSent] = useState<Record<string, string>>({});
  const [incState, setIncState] = useState<Record<string, string>>({});
  const [active, setActive] = useState("summary");

  const jump = (id: string) => document.getElementById(`ins-${id}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
  useEffect(() => {
    if (!slug) return;
    const id = SLUG[slug] ?? (SECTIONS.some(([k]) => k === slug) ? slug : null);
    if (id) window.setTimeout(() => jump(id), 120);
  }, [slug]);
  useEffect(() => {
    const root = document.querySelector(".view");
    const els = SECTIONS.map(([k]) => document.getElementById(`ins-${k}`)).filter(Boolean) as HTMLElement[];
    if (!root || !els.length) return;
    const io = new IntersectionObserver((es) => { const v = es.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0]; if (v) setActive(v.target.id.replace("ins-", "")); }, { root, rootMargin: "-90px 0px -65% 0px" });
    els.forEach((e) => io.observe(e));
    return () => io.disconnect();
  }, []);

  // ---------------------------------------------------------------- live numbers from the cases
  const open = s.cases.filter(isOpen);
  const overdueNow = open.filter((c) => dueLabel(c.due).tone === "breach").length;
  const riskNow = open.filter((c) => dueLabel(c.due).tone === "risk").length;

  // ---------------------------------------------------------------- one set of figures for the period
  const ratio = period === 30 ? 1 : periodTotal(7) / TOTAL_VOLUME;
  const sc = (n: number) => Math.round(n * ratio);
  const vs = `vs previous ${period} days`;
  const idx = chan === "all" ? -1 : KIND_IDX[chan];
  const labels30 = useMemo(() => Array.from({ length: 30 }, (_, i) => new Date(NOW - (29 - i) * 86400000).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "Asia/Manila" })), []);
  const labels = labels30.slice(-period);
  const prevAll = period === 30 ? PREV_DAILY : DAILY.slice(-14, -7);
  const share = idx < 0 ? 1 : channelTotal(idx, 30) / TOTAL_VOLUME;
  const cur = idx < 0 ? DAILY.slice(-period) : CHANNEL_DAILY[idx].slice(-period);
  const prev = idx < 0 ? prevAll : prevAll.map((v) => Math.round(v * share));
  const volume = tot(cur), prevVolume = tot(prev), volDelta = pct(volume, prevVolume);
  const chLabel = chan === "all" ? "all channels" : CHANNEL_LABEL[KIND_CH[chan]];
  const unitLabel = unit === "all" ? "all units" : unit;

  const agents = AGENTS.filter((a) => chan === "all" || a.kind === chan);
  const runs = tot(agents.map((a) => a.runs)), solved = tot(agents.map((a) => a.solved)), handed = tot(agents.map((a) => a.handed)), failed = tot(agents.map((a) => a.failed));
  const approved = tot(agents.map((a) => a.approved)), edited = tot(agents.map((a) => a.edited)), rejected = tot(agents.map((a) => a.rejected));
  const acc = agents.reduce((a, g) => a + g.accuracy * g.runs, 0) / runs;
  const contain = Math.round((solved / runs) * 1000) / 10;
  const unedited = Math.round((approved / Math.max(1, approved + edited + rejected)) * 1000) / 10;
  const hoursSaved = Math.round((solved * 14 + approved * 6) / 60);
  const allRuns = tot(AGENTS.map((a) => a.runs)), allSolved = tot(AGENTS.map((a) => a.solved));
  const totalCost = AGENTS.reduce((a, g) => a + g.runs * g.costPerRun, 0);
  const containAll = Math.round((allSolved / allRuns) * 1000) / 10;
  const costPerSolved = totalCost / allSolved;

  const within = Math.round(UNIT_SLA.reduce((a, u) => a + u.within * u.cases, 0) / TOTAL_VOLUME);
  const worst = [...UNIT_SLA].sort((a, b) => a.within - b.within)[0];
  const lateCount = Math.round(sc(TOTAL_VOLUME) * (1 - within / 100));
  const ageing = split(lateCount, [52, 30, 14, 4]);
  const resolved = sc(FUNNEL_RESOLVED), confirmed = sc(CSAT.sent), answered = sc(CSAT.answered);
  const reopenRate = Math.round((REOPENED / FUNNEL_RESOLVED) * 1000) / 10;
  const escRate = Math.round((ESCALATED / TOTAL_VOLUME) * 1000) / 10;
  const confirmRate = Math.round((CSAT.sent / FUNNEL_RESOLVED) * 100);
  const lowShare = Math.round((CSAT_DIST.values.slice(0, 3).reduce((a, b) => a + b, 0) / CSAT.answered) * 100);
  const followRate = Math.round((CSAT_FOLLOWUP.followed / CSAT_FOLLOWUP.low) * 100);
  const activeInc = INCIDENTS.filter((i) => (incState[i.id] ?? i.state) !== "Resolved");
  const allHours = [...PAST_INCIDENTS.map((i) => i.hours)].sort((a, b) => a - b);
  const medRestore = (allHours[Math.floor((allHours.length - 1) / 2)] + allHours[Math.ceil((allHours.length - 1) / 2)]) / 2;
  const fraudCases = CAT_STATS.filter((c) => c.name.startsWith("Fraud")).reduce((a, c) => a + c.cases, 0);
  const weekdayHours = 21.4;
  const perPerson = HOURS.map((_, h) => (tot([0, 1, 2, 3, 4].map((d) => WEEK_HEAT[d][h])) / weekdayHours) / STAFFED[h]);
  const crowded = HOURS.filter((_, h) => perPerson[h] >= 1.5);
  const eveCrowded = crowded.filter((h) => h >= 16);
  const hourTotals = HOURS.map((_, h) => tot(WEEK_HEAT.map((r) => r[h])));
  const dayTotals = WEEK_HEAT.map((r) => tot(r));
  const peakHour = HOURS[hourTotals.indexOf(Math.max(...hourTotals))];
  const peakDay = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"][dayTotals.indexOf(Math.max(...dayTotals))];
  const cats = CAT_STATS.filter((c) => unit === "all" || c.unit === unit).sort((a, b) => b.cases - a.cases);
  const risers = [...CAT_STATS].sort((a, b) => (b.cases - b.prev) - (a.cases - a.prev));
  const utilUnits = ["Customer care", "Deposits", "Loans"].map((u) => {
    const people = STAFF.filter((p) => p.unit === u);
    const openN = open.filter((c) => people.some((p) => p.id === c.assignee)).length;
    const cap = tot(people.map((p) => p.capacity));
    return { unit: u, openN, cap, pct: Math.round((openN / cap) * 100) };
  });
  const util = Math.round((tot(utilUnits.map((u) => u.openN)) / tot(utilUnits.map((u) => u.cap))) * 100);
  const costPerCase = UNIT_SLA.reduce((a, u) => a + UNIT_EXTRA[u.unit].cost * u.cases, 0) / TOTAL_VOLUME;
  const cum = (() => { let a = 0; return DAILY.map((v) => { a += v; return (totalCost * a) / TOTAL_VOLUME / 1000; }); })();
  const budgetLine = DAILY.map((_, i) => (AI_BUDGET * (i + 1)) / 30 / 1000);
  const opened14 = DAILY.slice(-14);
  const closed14 = opened14.map((v, i) => Math.round(v * [0.98, 1.03, 0.96, 1.01, 1.05, 0.92, 1.04][i % 7]));
  const dayTot = (i: number) => (Object.values(DAILY_BY_TYPE) as number[][]).reduce((a, v) => a + v[i], 0);
  const neg14 = DAYS.map((_, i) => Math.round(((DAILY_BY_TYPE.Grievance[i] + DAILY_BY_TYPE.Distress[i] + DAILY_BY_TYPE.Scam[i]) / dayTot(i)) * 100));
  const praise14 = DAYS.map((_, i) => Math.round((DAILY_BY_TYPE.Praise[i] / dayTot(i)) * 100));
  const hooksFailed = HOOK_LOG.filter((h) => h.code >= 400).length;
  const d = (k: keyof typeof DELTA) => DELTA[k][period];

  const kp = { compare, vs };
  const ok = [rag(within, 90, 85), rag(containAll, 55, 45), "ok", rag(OVERALL.fcr, 65, 55), rag(CSAT.score, 4.5, 4.2), rag(reopenRate, 5, 7, true), rag(costPerSolved, 6, 7, true)].filter((x) => x === "ok").length;

  const brief = [
    { h: "Volume", t: `${volume.toLocaleString("en-US")} cases in the last ${period} days, ${volDelta >= 0 ? "up" : "down"} ${Math.abs(volDelta)}% on the period before. ${risers[0].name} grew the most, from ${sc(risers[0].prev)} to ${sc(risers[0].cases)} cases.` },
    { h: "Deadlines", t: `${within}% of cases were within deadline against the 90% target. ${worst.unit} is the weakest unit at ${worst.within}%. ${overdueNow} cases are overdue right now.` },
    { h: "AI agents", t: `${containAll}% of contacts were solved without a person and ${unedited}% of drafts went out unedited. AI cost is ${money(totalCost, 0)}, which is ${Math.round((totalCost / AI_BUDGET) * 100)}% of the budget.` },
    { h: "Customers", t: `Satisfaction is ${CSAT.score} out of 5, up from ${CSAT.trend[0]} six weeks ago. ${lowShare}% of answers were 3 or less, and ${followRate}% of those were followed up within 2 days.` },
    { h: "Incidents", t: activeInc.length ? `${activeInc.length} bank-wide incidents are open: ${activeInc.map((i) => i.title.toLowerCase()).join(" and ")}.` : "No incident is open." },
    { h: "Needs a decision", t: `${s.extensions.length} deadline extension requests wait for approval. ${SYNC_FAILS.length} cases have not reached the bank's CRM. Evenings from ${eveCrowded[0] ?? 17}:00 have too few people online.` },
  ];

  return (
    <div className="view"><div className="page insights">
      <Titlebar title="Insights" sub={`${period === 30 ? "Last 30 days, 24 Oct to 23 Nov 2026" : "Last 7 days, 17 to 23 Nov 2026"}`}>
        <div className="seg-ctl" role="group" aria-label="Period"><button aria-pressed={period === 7} onClick={() => setPeriod(7)}>7 days</button><button aria-pressed={period === 30} onClick={() => setPeriod(30)}>30 days</button></div>
        <select className="select" style={{ width: 150 }} aria-label="Channel" value={chan} onChange={(e) => setChan(e.target.value as "all" | AgentKind)}>
          <option value="all">All channels</option><option value="email">Email</option><option value="chat">Chat</option><option value="social">Social media</option><option value="voice">Voice</option>
        </select>
        <select className="select" style={{ width: 160 }} aria-label="Unit" value={unit} onChange={(e) => setUnit(e.target.value)}>
          <option value="all">All units</option>{UNITS_ALL.map((u) => <option key={u}>{u}</option>)}
        </select>
        <label className="cmp"><Switch label="Compare with the period before" checked={compare} onChange={setCompare} />Compare</label>
        <button className="btn" onClick={() => s.toast("Export is not part of the prototype")}>Export CSV</button>
      </Titlebar>
      <p className="filtnote muted small">Showing {chLabel} and {unitLabel}. The channel filter applies to volume, first reply and AI. The unit filter applies to categories and the scorecard.</p>

      <nav className="isnav" aria-label="Insights sections">
        {SECTIONS.map(([k, l]) => <button key={k} aria-current={active === k ? "true" : undefined} onClick={() => { setActive(k); jump(k); }}>{l}</button>)}
      </nav>

      {/* ============================================================ 1. SUMMARY */}
      <Section id="summary" title="Summary" headline={`${volume.toLocaleString("en-US")} cases in ${period} days, ${volDelta >= 0 ? "up" : "down"} ${Math.abs(volDelta)}% on the period before. ${ok} of 7 measures with a target are on target.`}>
        <div className="kpis">
          <Kpi {...kp} label="Cases opened" value={volume.toLocaleString("en-US")} sub={chLabel} delta={volDelta} dk="%" good="flat" spark={cur.slice(-14)} how="Every case opened in the period, on the channels chosen. Cases created by hand count too." />
          <Kpi {...kp} label="Within deadline" value={`${within}%`} sub="of cases closed in time" delta={d("within")} dk="pts" spark={WITHIN_TREND} status={rag(within, 90, 85)} target="Target 90%" how="Cases that got a first answer and a resolution before the deadline set for their category, divided by all cases that reached a deadline." />
          <Kpi {...kp} label="Solved by AI alone" value={`${contain}%`} sub="no person needed" delta={d("contain")} dk="pts" spark={[44.1, 45.2, 46.9, 48.4, 50.3, contain]} status={rag(contain, 55, 45)} target="Target 55%" how="Contacts the AI agents closed without a person touching the case, divided by all contacts the agents handled." />
          <Kpi {...kp} label="First reply, median" value="1 h 12 min" sub="from contact to a useful answer" delta={d("firstReply")} dk="%" good="down" spark={[8.9, 7.1, 5.0, 3.4, 2.1, 1.2]} status="ok" target="Target 2 h" how="Time from the customer's first message to the first answer that moves the case, from the AI or a person. Live calls count as zero and are left out." />
          <Kpi {...kp} label="First-contact resolution" value={`${OVERALL.fcr.toFixed(0)}%`} sub="solved in one go" delta={d("fcr")} dk="pts" spark={[54, 55, 56, 58, 59, OVERALL.fcr]} status={rag(OVERALL.fcr, 65, 55)} target="Target 65%" how="Cases resolved without the customer having to contact the bank again about the same issue within 7 days." />
          <Kpi {...kp} label="Customer satisfaction" value={`${CSAT.score}`} sub={`out of 5, ${CSAT.responseRate}% answered`} delta={d("csat")} dk="" spark={CSAT.trend} status={rag(CSAT.score, 4.5, 4.2)} target="Target 4.5" how="Average score on the survey sent after the customer confirms the case is closed. Only answered surveys count." />
          <Kpi {...kp} label="Reopen rate" value={`${reopenRate}%`} sub="closed, then reopened" delta={d("reopen")} dk="pts" good="down" spark={[6.1, 5.8, 5.5, 5.2, 5.0, reopenRate]} status={rag(reopenRate, 5, 7, true)} target="Target 5% or less" how="Cases reopened after being resolved, divided by cases resolved in the period." />
          <Kpi {...kp} label="Cost per solved contact" value={money(costPerSolved)} sub="AI cost only" delta={d("cost")} dk="%" good="down" spark={[6.9, 6.6, 6.3, 6.1, 6.0, costPerSolved]} status={rag(costPerSolved, 6, 7, true)} target="Target ₱6 or less" how="Total AI run cost from AgenticOrg divided by contacts the AI solved alone. Staff time is not included." />
        </div>
        <div className="card brief">
          <header><h2>Management brief</h2><span className="muted">Written from these numbers. Read it, change it, then send.</span>
            <span className="sp" style={{ display: "flex", gap: 8 }}>
              <button className="btn sm" onClick={() => { navigator.clipboard?.writeText(brief.map((b) => `${b.h}: ${b.t}`).join("\n\n")); s.toast("Brief copied"); }}>Copy</button>
              <button className="btn sm p" onClick={() => s.toast("Brief sent to 6 people on the leadership list (sample)")}><Icon n="reply" s={14} />Send to leadership</button>
            </span></header>
          <div className="body">{brief.map((b) => <div key={b.h} className="bp"><b>{b.h}</b><p>{b.t}</p></div>)}</div>
        </div>
      </Section>

      {/* ============================================================ 2. DEMAND */}
      <Section id="demand" title="Demand" headline={`${risers[0].name} grew the most (${sc(risers[0].prev)} to ${sc(risers[0].cases)} cases), then ${risers[1].name.replace(/^./, (c) => c.toLowerCase())} (${sc(risers[1].prev)} to ${sc(risers[1].cases)}). Contacts peak on ${peakDay}s around ${peakHour}:00.`}>
        <div className="kpis">
          <Kpi {...kp} label="Cases opened" value={volume.toLocaleString("en-US")} sub={chLabel} delta={volDelta} dk="%" good="flat" spark={cur.slice(-14)} how="Every case opened in the period on the channels chosen." />
          <Kpi {...kp} label="Daily average" value={String(Math.round(volume / period))} sub="cases a day" delta={volDelta} dk="%" good="flat" how="Cases opened divided by the days in the period." />
          <Kpi {...kp} label="Repeat contacts" value={`${OVERALL.repeat.toFixed(0)}%`} sub="same issue within 30 days" delta={d("repeat")} dk="pts" good="down" spark={[17.1, 16.4, 15.8, 15.0, 14.5, OVERALL.repeat]} how="Cases from a customer who contacted the bank about the same issue in the 30 days before, divided by all cases." />
          <Kpi {...kp} label="Not matched to a customer" value="7%" sub="no bank record found" delta={d("notMatched")} dk="pts" good="down" how="Cases where the agent could not match the contact to a customer in the bank's records, divided by all cases. Common on social media." />
        </div>
        <div className="cols">
          <div className="card"><header><h2>Cases per day</h2><span className="muted">{compare ? "Dashed line is the period before. " : ""}Red marks are incidents.</span></header><div className="body">
            <Lines series={[{ key: "cur", label: "This period", color: "var(--primary)", values: cur }, ...(compare ? [{ key: "prev", label: "Period before", color: "var(--ink-3)", values: prev, dash: true }] : [])]} labels={labels} label="Cases per day, this period and the one before" max={Math.max(...cur, ...(compare ? prev : [0])) + 10} marks={period === 30 ? [{ i: 17, label: "Maintenance" }, { i: 29, label: "Incidents" }] : [{ i: 6, label: "Incidents" }]} />
            <Legend items={[{ label: "This period", color: "var(--primary)", value: volume.toLocaleString("en-US") }, ...(compare ? [{ label: "Period before", color: "var(--ink-3)", value: prevVolume.toLocaleString("en-US") }] : [])]} />
          </div></div>
          <div className="card"><header><h2>Cases by channel</h2><span className="muted">Adds up to {tot(VOLUME.map((_, i) => channelTotal(i, period))).toLocaleString("en-US")}</span></header><div className="body">
            <HBars rows={VOLUME.map((v, i) => ({ label: v.label, value: channelTotal(i, period), color: idx >= 0 && idx !== i ? "var(--line-strong)" : CH_COLORS[v.label] }))} fmt={(v) => v.toLocaleString("en-US")} />
          </div></div>
        </div>
        <div className="cols">
          <div className="card"><header><h2>Cases opened per day, by channel</h2><span className="muted">Weekends are quieter</span></header><div className="body">
            {(() => { const dd = dailyByChannel(period); const ser = chan === "all" ? dd.series : dd.series.filter((x) => x.label.toLowerCase().startsWith(chan === "social" ? "social" : chan)); return <><StackedBars series={ser} labels={dd.labels} label={`Cases opened per day by channel, last ${period} days`} /><Legend items={ser.map((x) => ({ label: x.label, color: x.color, value: String(tot(x.values)) }))} /></>; })()}
          </div></div>
          <div className="card"><header><h2>Cases by unit</h2><span className="muted">With the change on the period before</span></header><div className="body">
            <HBars rows={[...UNITS_ALL].map((u) => ({ u, st: unitStat(u) })).sort((a, b) => b.st.cases - a.st.cases).map(({ u, st }) => ({ label: u, value: sc(st.cases), prev: compare ? sc(st.prev) : undefined, color: unit !== "all" && unit !== u ? "var(--line-strong)" : "var(--primary)" }))} fmt={(v) => v.toLocaleString("en-US")} />
          </div></div>
        </div>
        <div className="cols">
          <div className="card"><header><h2>Cases by category</h2><span className="muted">{unit === "all" ? "All units" : unit}, biggest movers show the change</span></header><div className="body">
            <HBars rows={cats.map((c) => ({ label: c.name, value: sc(c.cases), prev: compare ? sc(c.prev) : undefined, note: c.unit }))} fmt={(v) => v.toLocaleString("en-US")} color="var(--primary)" />
          </div></div>
          <div className="card"><header><h2>When cases arrive</h2><span className="muted">By weekday and hour, 07:00 to 22:00</span></header><div className="body">
            <WeekHeat matrix={WEEK_HEAT} />
            <dl className="kv" style={{ gridTemplateColumns: "130px 1fr", marginTop: 16 }}><dt>Busiest hour</dt><dd>{peakHour}:00, {Math.max(...hourTotals)} cases</dd><dt>Busiest day</dt><dd>{peakDay}, {Math.max(...dayTotals)} cases</dd><dt>Quietest day</dt><dd>Sunday, {Math.min(...dayTotals)} cases</dd></dl>
          </div></div>
        </div>
        <Detail label="Show detail: language, places and spikes">
          <div className="cols">
            <div className="card"><header><h2>Language of the contact</h2></header><div className="body"><HBars max={100} rows={[{ label: "English", value: 52 }, { label: "Taglish", value: 33 }, { label: "Filipino", value: 15 }]} fmt={(v) => `${v}%`} color="var(--c-chat)" /></div></div>
            <div className="card"><header><h2>Where customers are</h2><span className="muted">By home branch city</span></header><div className="body"><HBars max={30} rows={[{ label: "Metro Manila", value: 21 }, { label: "Tarlac", value: 14 }, { label: "Cabanatuan", value: 11 }, { label: "Angeles", value: 9 }, { label: "Cebu", value: 8 }, { label: "Davao", value: 7 }, { label: "Elsewhere", value: 30 }]} fmt={(v) => `${v}%`} color="var(--c-social)" /></div></div>
          </div>
          <div className="card tbl-wrap"><header><h2>Spike log</h2><span className="muted">Days a topic ran well above its usual level</span></header>
            <table className="tbl" style={{ marginTop: 8 }}><thead><tr><th>Day</th><th>Topic</th><th className="num">Times the usual</th><th>Linked incident</th></tr></thead>
              <tbody>{[["23 Nov", "App availability", "5.1", "INC-2611-07"], ["23 Nov", "OTP, login and device", "3.1", "INC-2611-06"], ["19 Nov", "Card payments", "2.2", "INC-2611-05"], ["14 Nov", "Transfers and payments", "2.6", "INC-2611-04"], ["5 Nov", "ATM and cards", "3.4", "INC-2611-02"]].map((r) => <tr key={r[0] + r[1]}><td>{r[0]}</td><td>{r[1]}</td><td className="num">{r[2]}</td><td className="mono">{r[3]}</td></tr>)}</tbody></table></div>
        </Detail>
      </Section>

      {/* ============================================================ 3. SPEED */}
      <Section id="speed" title="Speed and deadlines" headline={`${within}% within deadline against 90%. ${worst.unit} is lowest at ${worst.within}%. ${lateCount} cases finished late, and the longest waits are on outside parties.`}>
        <div className="kpis">
          <Kpi {...kp} label="First reply, median" value="1 h 12 min" sub="slowest 10%: 5 h 05 min" delta={d("firstReply")} dk="%" good="down" spark={[8.9, 7.1, 5.0, 3.4, 2.1, 1.2]} status="ok" target="Target 2 h" how="Time from the customer's first message to the first answer that moves the case. Slowest 10% is the 90th percentile." />
          <Kpi {...kp} label="Time to resolve, median" value={`${OVERALL.resolveH.toFixed(0)} h`} sub="from opened to resolved" delta={d("resolve")} dk="%" good="down" spark={[38, 36, 34, 33, 31, OVERALL.resolveH]} how="Median hours from the case opening to the executive marking it resolved. Waiting time on the customer is included." />
          <Kpi {...kp} label="Within deadline" value={`${within}%`} sub={`${lateCount} finished late`} delta={d("within")} dk="pts" spark={WITHIN_TREND} status={rag(within, 90, 85)} target="Target 90%" how="Cases that met the deadline for their category, divided by all cases that reached a deadline." />
          <Kpi {...kp} label="Open now" value={String(open.length)} sub={`${overdueNow} overdue, ${riskNow} under 4 hours left`} good="down" how="Live count of cases not yet resolved. Overdue and close-to-deadline counts come from the same cases." />
        </div>
        <div className="cols">
          <div className="card tbl-wrap"><header><h2>First reply by channel</h2><span className="muted">Median and slowest 10%</span></header>
            <table className="tbl" style={{ marginTop: 8 }}><thead><tr><th>Channel</th><th className="num">Median</th><th className="num">Slowest 10%</th><th className="num">Target</th><th /></tr></thead>
              <tbody>{FIRST_REPLY.filter((r) => idx < 0 || r.channel === VOLUME[idx].label).map((r) => (
                <tr key={r.channel}><td>{r.channel}</td>{r.live ? <td colSpan={3} className="muted">Answered live</td> : <><td className="num">{fmtMin(r.median)}</td><td className="num">{fmtMin(r.p90)}</td><td className="num">{fmtMin(r.target)}</td></>}
                  <td className="num">{r.live ? null : <Pill tone={r.median <= r.target ? "pos" : "warn"}>{r.median <= r.target ? "On target" : "Slow"}</Pill>}</td></tr>))}</tbody></table></div>
          <div className="card"><header><h2>Within deadline, by week</h2><span className="muted">Up {WITHIN_TREND[5] - WITHIN_TREND[0]} points in six weeks</span></header><div className="body">
            <Lines series={[{ key: "w", label: "Within deadline", color: "var(--primary)", values: WITHIN_TREND }, { key: "t", label: "Target", color: "var(--ink-3)", values: WITHIN_TREND.map(() => 90), dash: true }]} labels={WEEK_LABELS} label="Share of cases within deadline by week" min={70} max={100} suffix="%" />
          </div></div>
        </div>
        <div className="cols">
          <div className="card"><header><h2>Within deadline, by unit</h2><span className="muted">Dashed line is the 90% target</span></header><div className="body">
            <HBars max={100} target={90} rows={[...UNIT_SLA].sort((a, b) => b.within - a.within).map((u) => ({ label: u.unit, value: u.within, tone: u.within < 90 ? "risk" as const : undefined, note: `${sc(u.cases)} cases`, color: unit !== "all" && unit !== u.unit ? "var(--line-strong)" : "var(--primary)" }))} fmt={(v) => `${v}%`} />
          </div></div>
          <div className="card"><header><h2>How late the late cases were</h2><span className="muted">{lateCount} cases finished after the deadline</span></header><div className="body">
            <Columns values={ageing} labels={["Under 1 day", "1 to 3 days", "3 to 7 days", "Over 7 days"]} label="Late cases by days late" colors={["var(--warn-mid)", "var(--s-dist)", "var(--neg)", "var(--neg)"]} />
          </div></div>
        </div>
        <div className="cols">
          <div className="card"><header><h2>Time to resolve, by category</h2><span className="muted">Median hours. {unit === "all" ? "All units." : unit}</span></header><div className="body">
            <HBars rows={[...cats].sort((a, b) => b.resolveH - a.resolveH).map((c) => ({ label: c.name, value: c.resolveH, note: c.unit }))} fmt={(v) => `${v} h`} color="var(--ai)" />
          </div></div>
          <div className="card"><header><h2>Opened against closed</h2><span className="muted">Last 14 days. A gap means the backlog grew.</span></header><div className="body">
            <Lines series={[{ key: "o", label: "Opened", color: "var(--primary)", values: opened14 }, { key: "c", label: "Closed", color: "var(--c-voice)", values: closed14 }]} labels={labels30.slice(-14)} label="Cases opened and closed per day" max={Math.max(...opened14, ...closed14) + 5} />
            <Legend items={[{ label: "Opened", color: "var(--primary)", value: String(tot(opened14)) }, { label: "Closed", color: "var(--c-voice)", value: String(tot(closed14)) }]} />
          </div></div>
        </div>
        <div className="cols">
          <div className="card"><header><h2>Where cases wait</h2><span className="muted">Average hours in each state</span></header><div className="body">
            <HBars rows={WAIT_STAGES.map((w) => ({ label: w.label, value: w.hours }))} fmt={(v) => `${v} h`} color="var(--warn-mid)" />
            <p className="muted small" style={{ marginTop: 12 }}>Time waiting on an outside party is the biggest loss. The bank can only shorten it by chasing earlier.</p>
          </div></div>
          <div className="card"><header><h2>Extensions and ownership</h2></header><div className="body">
            <dl className="kv" style={{ gridTemplateColumns: "190px 1fr" }}>
              <dt>Extensions asked</dt><dd>{sc(EXT_STATS.asked)}</dd><dt>Approved</dt><dd>{sc(EXT_STATS.approved)} ({Math.round((EXT_STATS.approved / EXT_STATS.asked) * 100)}%)</dd>
              <dt>Rejected</dt><dd>{sc(EXT_STATS.rejected)}</dd><dt>Waiting for a decision now</dt><dd>{s.extensions.length}</dd>
              <dt>Time to give a case an owner</dt><dd>4 min, median</dd><dt>Cases with no owner now</dt><dd>{open.filter((c) => !c.assignee).length}</dd>
            </dl>
          </div></div>
        </div>
      </Section>

      {/* ============================================================ 4. RESOLUTION AND QUALITY */}
      <Section id="quality" title="Resolution and quality" headline={`${OVERALL.fcr.toFixed(0)}% are resolved at first contact. ${confirmRate}% of resolved cases are confirmed by the customer. ${ROOT_CAUSES[1][1]}% of root causes are system issues.`}>
        <div className="kpis">
          <Kpi {...kp} label="First-contact resolution" value={`${OVERALL.fcr.toFixed(0)}%`} sub="solved in one go" delta={d("fcr")} dk="pts" spark={[54, 55, 56, 58, 59, OVERALL.fcr]} status={rag(OVERALL.fcr, 65, 55)} target="Target 65%" how="Cases resolved without the customer contacting the bank again about the same issue within 7 days." />
          <Kpi {...kp} label="Reopen rate" value={`${reopenRate}%`} sub={`${sc(REOPENED)} cases reopened`} delta={d("reopen")} dk="pts" good="down" spark={[6.1, 5.8, 5.5, 5.2, 5.0, reopenRate]} status={rag(reopenRate, 5, 7, true)} target="Target 5% or less" how="Cases reopened after being resolved, divided by cases resolved." />
          <Kpi {...kp} label="Escalated to a manager" value={`${escRate}%`} sub={`${sc(ESCALATED)} cases`} delta={d("escalated")} dk="pts" good="down" how="Cases an executive handed to a team manager or head office, divided by all cases." />
          <Kpi {...kp} label="Confirmed by the customer" value={`${confirmRate}%`} sub="of resolved cases" delta={d("confirmed")} dk="pts" spark={[74, 75, 77, 78, 80, confirmRate]} how="Resolved cases where the customer confirmed the outcome, divided by all resolved cases. The rest close after the quiet period." />
        </div>
        <div className="cols">
          <div className="card"><header><h2>From contact to a confirmed, rated case</h2><span className="muted">Where cases drop out</span></header><div className="body">
            <Funnel label="Funnel from cases opened to survey answered" steps={[
              { label: "Cases opened", value: sc(TOTAL_VOLUME) }, { label: "Resolved", value: resolved, note: `${sc(TOTAL_VOLUME) - resolved} still open or parked` },
              { label: "Confirmed by the customer", value: confirmed, note: "Survey goes out now" }, { label: "Survey answered", value: answered, note: `${CSAT.responseRate}% response` }]} />
          </div></div>
          <div className="stackcol">
            <div className="card"><header><h2>How resolved cases closed</h2></header><div className="body">
              <SplitBar label="How resolved cases closed" parts={[{ label: "Customer confirmed", value: sc(CSAT.sent), color: "var(--pos)" }, { label: "Closed after the quiet period", value: sc(208), color: "var(--warn-mid)" }, { label: "Waiting to confirm", value: sc(FUNNEL_RESOLVED - CSAT.sent - 208), color: "var(--neu)" }]} />
            </div></div>
            <div className="card"><header><h2>Root causes</h2><span className="muted">Chosen by the executive when resolving</span></header><div className="body">
              <HBars compact max={50} rows={ROOT_CAUSES.map(([l, v]) => ({ label: l, value: v }))} fmt={(v) => `${v}%`} color="var(--ai)" />
            </div></div>
          </div>
        </div>
        <div className="cols">
          <div className="card tbl-wrap"><header><h2>Top recurring issues</h2><span className="muted">Wording from the case summaries</span></header>
            <table className="tbl" style={{ marginTop: 8 }}><thead><tr><th>Issue</th><th className="num">Cases</th><th className="num">Against before</th><th /></tr></thead>
              <tbody>{TOP_ISSUES.map((t) => <tr key={t.issue}><td>{t.issue}</td><td className="num">{sc(t.cases)}</td><td className="num"><span style={{ color: t.change > 20 ? "var(--neg)" : undefined }}>{t.change > 0 ? "+" : ""}{t.change}%</span></td><td className="num"><button className="btn sm" onClick={() => s.go("/inbox")}>Open cases</button></td></tr>)}</tbody></table></div>
          <div className="card"><header><h2>Quality checks</h2><span className="muted">A reviewer reads 120 cases a week</span></header><div className="body">
            <Lines series={[{ key: "q", label: "Average of the five checks", color: "var(--primary)", values: QA_TREND }]} labels={WEEK_LABELS} label="Quality check pass rate by week" min={90} max={100} suffix="%" height={150} />
            <div style={{ marginTop: 12 }}><HBars compact max={100} target={95} rows={QA_CHECKS.map((q) => ({ label: q.label, value: q.value, tone: q.value < 95 ? "risk" as const : undefined }))} fmt={(v) => `${v}%`} color="var(--primary)" /></div>
          </div></div>
        </div>
        <Detail label="Show detail: compliance checks">
          <div className="card tbl-wrap"><header><h2>Compliance checks</h2><span className="muted">Sampled by reviewers, last 4 weeks</span></header>
            <table className="tbl" style={{ marginTop: 8 }}><thead><tr><th>Check</th><th className="num">Checked</th><th className="num">Passed</th><th className="num">Failed</th><th className="num">Pass rate</th></tr></thead>
              <tbody>{COMPLIANCE.map((c) => { const r = Math.round((c.passed / c.checked) * 100); return <tr key={c.check}><td>{c.check}</td><td className="num">{c.checked}</td><td className="num">{c.passed}</td><td className="num">{c.checked - c.passed}</td><td className="num"><Pill tone={r >= 98 ? "pos" : r >= 94 ? "warn" : "neg"}>{r}%</Pill></td></tr>; })}</tbody></table></div>
        </Detail>
      </Section>

      {/* ============================================================ 5. AI PERFORMANCE */}
      <Section id="ai" title="AI performance" headline={`${contain}% of contacts on ${chLabel} were solved without a person, and ${unedited}% of drafts went out unedited. The agents saved about ${sc(hoursSaved)} working hours.`}>
        <div className="kpis">
          <Kpi {...kp} label="Solved by AI alone" value={`${contain}%`} sub={`${sc(solved)} of ${sc(runs)} contacts`} delta={d("contain")} dk="pts" spark={[44.1, 45.2, 46.9, 48.4, 50.3, contain]} status={rag(contain, 55, 45)} target="Target 55%" how="Contacts closed by the agents without a person, divided by all contacts the agents handled on the channels chosen." />
          <Kpi {...kp} label="Drafts sent unedited" value={`${unedited}%`} sub={`${sc(approved)} of ${sc(approved + edited + rejected)} reviewed`} delta={d("unedited")} dk="pts" spark={DRAFT_TREND.approved} how="AI drafts a person approved as written, divided by all drafts a person reviewed. Voice has no drafts." />
          <Kpi {...kp} label="Reply accuracy" value={`${acc.toFixed(1)}%`} sub="category and priority correct" delta={d("accuracy")} dk="pts" spark={ACCURACY_TREND} status={rag(acc, 90, 85)} target="Target 90%" how="Cases whose category and priority a reviewer confirmed, divided by cases reviewed. Weighted by runs." />
          <Kpi {...kp} label="Working hours saved" value={`${sc(hoursSaved).toLocaleString("en-US")} h`} sub="estimate" delta={d("hours")} dk="%" spark={[150, 168, 184, 199, 214, hoursSaved]} how="Contacts solved by AI times 14 minutes, plus drafts approved as written times 6 minutes. 14 and 6 are the sample handling times from the pilot." />
        </div>
        <div className="cols">
          <div className="card"><header><h2>What happened to each contact</h2><span className="muted">{chLabel}</span></header><div className="body">
            <Funnel label="AI funnel" steps={[
              { label: "Contacts handled by AI", value: sc(runs) }, { label: "Finished without a failure", value: sc(runs - failed), note: `${sc(failed)} failed` },
              { label: "Solved without a person", value: sc(solved), note: `${sc(handed)} handed to a person` }, { label: "Customer confirmed", value: sc(Math.round(solved * 0.93)) }, { label: "Not reopened within 7 days", value: sc(Math.round(solved * 0.915)) }]} />
          </div></div>
          <div className="card"><header><h2>Solved without a person, by week</h2><span className="muted">By channel</span></header><div className="body">
            <Lines series={(Object.entries(AI_RATE_TREND) as [string, number[]][]).filter(([k]) => chan === "all" || k.toLowerCase().startsWith(chan === "social" ? "social" : chan)).map(([k, v]) => ({ key: k, label: k, color: CH_COLORS[k], values: v }))} labels={WEEK_LABELS} label="Share solved without a person, by channel and week" min={20} max={70} suffix="%" />
            <Legend items={Object.keys(AI_RATE_TREND).filter((k) => chan === "all" || k.toLowerCase().startsWith(chan === "social" ? "social" : chan)).map((k) => ({ label: k, color: CH_COLORS[k] }))} />
          </div></div>
        </div>
        <div className="cols">
          <div className="card"><header><h2>What people did with drafts</h2><span className="muted">Share of drafts, by week</span></header><div className="body">
            <Lines series={[{ key: "a", label: "Approved as written", color: "var(--pos)", values: DRAFT_TREND.approved }, { key: "e", label: "Edited then sent", color: "var(--warn-mid)", values: DRAFT_TREND.edited }, { key: "r", label: "Rejected", color: "var(--neg)", values: DRAFT_TREND.rejected }]} labels={WEEK_LABELS} label="Draft outcomes by week" max={100} suffix="%" />
            <Legend items={[{ label: "Approved as written", color: "var(--pos)" }, { label: "Edited then sent", color: "var(--warn-mid)" }, { label: "Rejected", color: "var(--neg)" }]} />
          </div></div>
          <div className="card"><header><h2>How sure the AI was</h2><span className="muted">Drafts by confidence. Under 85% shows "Needs a careful read".</span></header><div className="body">
            <Columns values={CONF_BUCKETS.values.map(sc)} labels={CONF_BUCKETS.labels} label="Drafts by confidence" colors={["var(--neg)", "var(--warn-mid)", "var(--warn-mid)", "var(--pos)", "var(--pos)"]} />
          </div></div>
        </div>
        <div className="cols">
          <div className="card"><header><h2>Why the AI handed over</h2><span className="muted">{sc(handed)} contacts handed to a person</span></header><div className="body">
            <HBars rows={HANDOVER_REASONS.map((h) => ({ label: h.label, value: sc(h.value) }))} color="var(--ai)" />
          </div></div>
          <div className="card"><header><h2>Accuracy</h2><span className="muted">Category and priority, checked by reviewers</span></header><div className="body">
            <Lines series={[{ key: "acc", label: "Accuracy", color: "var(--primary)", values: ACCURACY_TREND }, { key: "t", label: "Target", color: "var(--ink-3)", values: ACCURACY_TREND.map(() => 90), dash: true }]} labels={WEEK_LABELS} label="Accuracy by week" min={85} max={95} suffix="%" height={150} />
            <div style={{ marginTop: 12 }}><HBars compact max={100} target={90} rows={agents.map((a) => ({ label: a.name, value: a.accuracy, tone: a.accuracy < 90 ? "risk" as const : undefined }))} fmt={(v) => `${v.toFixed(1)}%`} color="var(--primary)" /></div>
          </div></div>
        </div>
        <Detail label="Show detail: agent table, knowledge gaps and parked cases">
          <div className="card tbl-wrap"><header><h2>Agents</h2><span className="muted">{chLabel}</span></header>
            <table className="tbl" style={{ marginTop: 8 }}><thead><tr><th>Agent</th><th className="num">Runs</th><th className="num">Solved</th><th className="num">Handed over</th><th className="num">Failed</th><th className="num">Accuracy</th><th className="num">Handling</th><th className="num">Slowest 5%</th><th className="num">Cost per run</th></tr></thead>
              <tbody>{agents.map((a) => <tr key={a.id}><td><span className="item-top"><Chan c={KIND_CH[a.kind]} s={20} /><b style={{ fontWeight: 600 }}>{a.name}</b></span></td><td className="num">{sc(a.runs)}</td><td className="num">{sc(a.solved)}</td><td className="num">{sc(a.handed)}</td><td className="num">{sc(a.failed)}</td><td className="num">{a.accuracy.toFixed(1)}%</td><td className="num">{a.handleSec} s</td><td className="num">{a.p95} s</td><td className="num">{money(a.costPerRun)}</td></tr>)}</tbody></table></div>
          <div className="cols">
            <div className="card"><header><h2>Fields people changed</h2><span className="muted">Sent to the people who keep the knowledge base</span></header><div className="body"><HBars rows={FIELD_EDITS.map((f) => ({ label: f.label, value: sc(f.value) }))} color="var(--warn-mid)" /></div></div>
            <div className="card"><header><h2>Why the agents parked cases</h2></header><div className="body"><HBars rows={EXC_REASONS.map((r) => ({ label: r.label, value: sc(r.value) }))} color="var(--warn-mid)" /></div></div>
          </div>
          <div className="card tbl-wrap"><header><h2>Questions the knowledge base could not answer</h2><span className="muted">Each goes to the unit that owns the topic</span></header>
            <table className="tbl" style={{ marginTop: 8 }}><thead><tr><th>Question customers asked</th><th>Agent</th><th>Owner</th><th className="num">Times</th><th /></tr></thead>
              <tbody>{KB_GAPS.map((g) => <tr key={g.q}><td>{g.q}</td><td>{g.agent}</td><td>{g.owner}</td><td className="num">{sc(g.times)}</td><td className="num"><button className="btn sm" onClick={() => s.toast(`Sent to the ${g.owner} knowledge owner`)}>Send to owner</button></td></tr>)}</tbody></table></div>
          <div className="card tbl-wrap"><header><h2>Cases the agents could not finish</h2></header>
            <table className="tbl" style={{ marginTop: 8 }}><thead><tr><th>Case</th><th>Park reason</th><th>Unit</th><th>When</th></tr></thead>
              <tbody>{EXCEPTIONS.map((e) => <tr key={e.id}><td><button className="rowlink mono" onClick={() => s.go(`/inbox/${e.id}`)}>{e.id}</button></td><td><Pill tone="warn">{e.reason}</Pill></td><td>{e.unit}</td><td>{fmtTime(e.at)}</td></tr>)}</tbody></table></div>
          <div className="card"><header><h2>Time per step, email agent</h2><span className="muted">Average seconds</span></header><div className="body"><BarList max={8} rows={STEP_LATENCY.email.map((x) => ({ label: x.name, value: x.avg }))} fmt={(v) => `${v.toFixed(1)} s`} /></div></div>
        </Detail>
      </Section>

      {/* ============================================================ 6. COST AND CAPACITY */}
      <Section id="cost" title="Cost and capacity" headline={`AI cost is ${money(totalCost, 0)}, ${Math.round((totalCost / AI_BUDGET) * 100)}% of the ${money(AI_BUDGET, 0)} budget. From ${eveCrowded[0] ?? 17}:00 there are too many cases for the people online.`}>
        <div className="kpis">
          <Kpi {...kp} label="AI cost" value={money(totalCost, 0)} sub={`of ${money(AI_BUDGET, 0)} budget`} delta={d("aiCost")} dk="%" good="flat" spark={[3.1, 3.5, 3.8, 4.0, 4.2, totalCost / 1000]} status={totalCost <= AI_BUDGET ? "ok" : "bad"} target="Within budget" how="Run cost from AgenticOrg for every agent, 30 days. The budget is set by the bank." />
          <Kpi {...kp} label="Cost per solved contact" value={money(costPerSolved)} sub="AI cost only" delta={d("cost")} dk="%" good="down" spark={[6.9, 6.6, 6.3, 6.1, 6.0, costPerSolved]} status={rag(costPerSolved, 6, 7, true)} target="Target ₱6 or less" how="AI cost divided by contacts the AI solved alone." />
          <Kpi {...kp} label="Workload on the team" value={`${util}%`} sub="open cases against capacity" delta={d("util")} dk="pts" good="flat" how="Live: open cases owned by the team divided by the total number of cases they can carry at once." />
          <Kpi {...kp} label="Cost per case, whole bank" value={money(costPerCase, 0)} sub={`was ${money(COST_BEFORE, 0)} before`} delta={pct(costPerCase, COST_BEFORE)} dk="%" good="down" bank="finance data" how="Staff, tools and AI cost for customer care, divided by cases. The staff cost comes from the bank's finance system." />
        </div>
        <div className="cols">
          <div className="card"><header><h2>Cost by agent</h2><span className="muted">Runs times cost per run</span></header><div className="body">
            <HBars rows={AGENTS.map((a) => ({ label: a.name, value: Math.round(a.runs * a.costPerRun), note: `${a.runs} runs at ${money(a.costPerRun)}` }))} fmt={(v) => `₱${v.toLocaleString("en-US")}`} color="var(--ai)" />
          </div></div>
          <div className="card"><header><h2>Spend against budget</h2><span className="muted">Running total through the month, in thousands of pesos</span></header><div className="body">
            <Lines series={[{ key: "c", label: "Spent so far", color: "var(--ai)", values: cum }, { key: "b", label: "Budget pace", color: "var(--ink-3)", values: budgetLine, dash: true }]} labels={labels30} label="AI spend so far against the budget" max={5} suffix="k" fmt={(v) => `₱${Math.round(v * 1000).toLocaleString("en-US")}`} />
            <Legend items={[{ label: "Spent so far", color: "var(--ai)", value: money(totalCost, 0) }, { label: "Budget pace", color: "var(--ink-3)", value: money(AI_BUDGET, 0) }]} />
          </div></div>
        </div>
        <div className="cols">
          <div className="card"><header><h2>Workload by unit team</h2><span className="muted">Live. Open cases against what they can carry.</span></header><div className="body">
            <HBars max={100} target={85} rows={utilUnits.map((u) => ({ label: u.unit, value: u.pct, note: `${u.openN} of ${u.cap} cases`, tone: u.pct > 85 ? "risk" as const : undefined }))} fmt={(v) => `${v}%`} color="var(--primary)" />
          </div></div>
          <div className="card"><header><h2>Usage against the plan</h2><span className="muted">{PLAN.month}, day {PLAN.day} of {PLAN.days}</span><BankTag from="subscription data" /></header><div className="body">
            <HBars max={100} target={100} rows={PLAN.rows.map((r) => ({ label: r.label, value: Math.round((r.used / r.limit) * 100), note: `${r.used.toLocaleString("en-US")} of ${r.limit.toLocaleString("en-US")}` }))} fmt={(v) => `${v}%`} color="var(--primary)" />
            <p className="muted small" style={{ marginTop: 12 }}>At this pace AI runs reach {Math.round(((PLAN.rows[0].used / PLAN.day) * PLAN.days / PLAN.rows[0].limit) * 100)}% of the plan by the end of the month.</p>
          </div></div>
        </div>
        <div className="cols">
          <div className="card"><header><h2>Staffing against workload</h2><span className="muted">Cases arriving per person online, weekday average by hour</span><BankTag from="staff roster" /></header><div className="body">
            <Columns values={perPerson.map((v) => Math.round(v * 10) / 10)} labels={HOURS.map(String)} label="Cases arriving per person online by hour" colors={perPerson.map((v) => (v >= 1.5 ? "var(--neg)" : v >= 1.2 ? "var(--warn-mid)" : "var(--primary)"))} fmt={(v) => v.toFixed(1)} />
            <p className="muted small" style={{ marginTop: 10 }}>{crowded.length ? `Hours at 1.5 or more are red: ${crowded.map((h) => `${h}:00`).join(", ")}. The team is lightly loaded in the morning and thin in the evening.` : "No hour is overloaded."}</p>
          </div></div>
          <div className="card"><header><h2>Cost per case, by unit</h2><span className="muted">Pesos per case, staff plus AI plus tools</span><BankTag from="finance data" /></header><div className="body">
            <HBars rows={[...UNIT_SLA].sort((a, b) => UNIT_EXTRA[b.unit].cost - UNIT_EXTRA[a.unit].cost).map((u) => ({ label: u.unit, value: UNIT_EXTRA[u.unit].cost, note: `${sc(u.cases)} cases`, color: unit !== "all" && unit !== u.unit ? "var(--line-strong)" : "var(--c-voice)" }))} fmt={(v) => `₱${v}`} />
            <p className="muted small" style={{ marginTop: 10 }}>Before PineDesk the average was {money(COST_BEFORE, 0)} a case. It is {money(costPerCase, 0)} now.</p>
          </div></div>
        </div>
      </Section>

      {/* ============================================================ 7. CUSTOMER EXPERIENCE */}
      <Section id="experience" title="Customer experience" headline={`Satisfaction is ${CSAT.score} out of 5, up ${(CSAT.trend[5] - CSAT.trend[0]).toFixed(1)} in six weeks. ${lowShare}% of answers are 3 or less. On social media, ${SPIKE.theme} comments are 3 times the usual level.`}>
        <div className="kpis">
          <Kpi {...kp} label="Satisfaction" value={`${CSAT.score}`} sub="out of 5" delta={d("csat")} dk="" spark={CSAT.trend} status={rag(CSAT.score, 4.5, 4.2)} target="Target 4.5" how="Average survey score, after the customer confirms the case is closed." />
          <Kpi {...kp} label="Survey response rate" value={`${CSAT.responseRate}%`} sub={`${sc(CSAT.answered)} of ${sc(CSAT.sent)} answered`} delta={d("response")} dk="pts" spark={[27, 28, 29, 30, 30, CSAT.responseRate]} how="Surveys answered divided by surveys sent. Surveys go by SMS or email after confirmation." />
          <Kpi {...kp} label="Low scores" value={`${lowShare}%`} sub="answers of 3 or less" delta={d("lowShare")} dk="pts" good="down" spark={[22, 21, 20, 19, 18, lowShare]} how="Answers scoring 3 or less, divided by answers received." />
          <Kpi {...kp} label="Low scores followed up" value={`${followRate}%`} sub="within 2 working days" delta={d("follow")} dk="pts" spark={[60, 66, 70, 74, 78, followRate]} status={rag(followRate, 90, 75)} target="Target 90%" how="Low-score cases where a person contacted the customer within 2 working days, divided by all low-score cases." />
        </div>
        <div className="cols">
          <div className="card"><header><h2>How customers scored</h2><span className="muted">{sc(CSAT.answered)} answers</span></header><div className="body">
            <Columns values={CSAT_DIST.values.map(sc)} labels={CSAT_DIST.labels.map((l) => `${l} of 5`)} label="Survey scores" colors={["var(--neg)", "var(--neg)", "var(--warn-mid)", "var(--pos)", "var(--pos)"]} />
          </div></div>
          <div className="card"><header><h2>Satisfaction by week and channel</h2></header><div className="body">
            <div className="trend" role="img" aria-label="Satisfaction by week, out of 5">{WEEK_LABELS.map((w, i) => <div key={w} className={i === 5 ? "now" : ""}><b>{CSAT.trend[i].toFixed(1)}</b><span>{w}</span></div>)}</div>
            <div className="lbl" style={{ margin: "14px 0 8px" }}>By channel, out of 5</div>
            <HBars compact max={5} rows={CSAT.byChannel.map((c) => ({ label: c.label, value: c.value, tone: c.value < 4 ? "risk" as const : undefined }))} fmt={(v) => v.toFixed(1)} color="var(--primary)" />
          </div></div>
        </div>
        <div className="cols">
          <div className="card"><header><h2>By unit, and who handled it</h2><span className="muted">Out of 5. Dashed line is the 4.5 target.</span></header><div className="body">
            <HBars compact max={5} target={4.5} rows={[...UNIT_SLA].sort((a, b) => UNIT_EXTRA[b.unit].csat - UNIT_EXTRA[a.unit].csat).map((u) => ({ label: u.unit, value: UNIT_EXTRA[u.unit].csat, tone: UNIT_EXTRA[u.unit].csat < 4.2 ? "risk" as const : undefined, color: unit !== "all" && unit !== u.unit ? "var(--line-strong)" : "var(--primary)" }))} fmt={(v) => v.toFixed(1)} />
            <div className="lbl" style={{ margin: "16px 0 8px" }}>Solved by AI against handled by a person</div>
            <HBars compact max={5} rows={CSAT_HANDLER} fmt={(v) => v.toFixed(1)} color="var(--ai)" />
          </div></div>
          <div className="stackcol">
            <div className="card"><header><h2>How customers sound</h2><span className="muted">Tone the agent read in the first message</span></header><div className="body">
              <SplitBar label="Tone of incoming contacts" parts={TONE_MIX.map(([l, v, c]) => ({ label: l, value: v, color: c }))} />
              <p className="muted small" style={{ marginTop: 10 }}>{TONE_MIX[2][1] + TONE_MIX[3][1]}% sound frustrated or angry, up 3 points on the period before.</p>
            </div></div>
            <div className="card"><header><h2>Low scores to read</h2><span className="muted">Score of 3 or less</span></header>
              <ul className="qlist">{CSAT.low.map((l) => <li key={l.caseId}><div className="qrow static"><Pill tone="warn">{l.score} / 5</Pill><span className="grow">{l.text}<small><button className="link" style={{ fontSize: 12 }} onClick={() => s.go(`/inbox/${l.caseId}`)}>{l.caseId}</button></small></span></div></li>)}</ul></div>
          </div>
        </div>
        <div className="subhead">What customers say on social media</div>
        <div className="spike"><Icon n="zap" s={16} /><span><b>{SPIKE.theme}</b>: {SPIKE.today} comments today against about {SPIKE.usual} on a normal day. {SPIKE.text}</span></div>
        <div className="cols">
          <div className="card"><header><h2>What they talk about</h2><span className="muted">Comments this week, with the change on last week</span></header><div className="body">
            <HBars rows={THEME_WEEK.map((t) => ({ label: t.theme, value: t.now, prev: compare ? t.prev : undefined }))} color="var(--c-social)" />
          </div></div>
          <div className="card"><header><h2>Mood over 14 days</h2><span className="muted">Share of comments</span></header><div className="body">
            <Lines series={[{ key: "n", label: "Complaint, distress or scam", color: "var(--neg)", values: neg14 }, { key: "p", label: "Praise", color: "var(--pos)", values: praise14 }]} labels={DAYS} label="Share of negative and praise comments per day" max={80} suffix="%" />
            <Legend items={[{ label: "Complaint, distress or scam", color: "var(--neg)" }, { label: "Praise", color: "var(--pos)" }]} />
          </div></div>
        </div>
        <div className="cols">
          <div className="card"><header><h2>Social at a glance</h2><button className="link sp" onClick={() => s.go("/social")}>Open Social sentiment</button></header><div className="body">
            <dl className="kv" style={{ gridTemplateColumns: "210px 1fr" }}>
              <dt>Public reply time, median</dt><dd>{fmtMin(SOCIAL_GLANCE.replyMedianMin)}, target {fmtMin(SOCIAL_GLANCE.replyTargetMin)}</dd>
              <dt>Comments that need a reply</dt><dd>{SOCIAL_GLANCE.needReplyPct}%</dd>
              <dt>Distress posts handled within 1 hour</dt><dd>{SOCIAL_GLANCE.distressInHour} of {SOCIAL_GLANCE.distressTotal}</dd>
              <dt>Scam alerts sent to customers</dt><dd>{SOCIAL_GLANCE.scamAlerts}</dd>
            </dl>
          </div></div>
          <div className="card"><header><h2>How people feel, by platform</h2><span className="muted">7 days</span></header><div className="body">
            {PLATFORMS.filter((p) => p.state !== "Not connected").map((p) => (
              <div key={p.id} className="mini"><span className="ml">{p.channel && <Chan c={p.channel} s={18} />}{p.label}<span className="muted small" style={{ marginLeft: "auto" }}>{p.state}</span></span>
                <SplitBar label={`${p.label} sentiment`} parts={[{ label: "Negative", value: p.neg, color: "var(--neg)" }, { label: "Neutral", value: p.neu, color: "var(--neu)" }, { label: "Positive", value: p.pos, color: "var(--pos)" }]} /></div>))}
            <p className="muted small" style={{ marginTop: 8 }}>X and LinkedIn join when the bank grants access.</p>
          </div></div>
        </div>
      </Section>

      {/* ============================================================ 8. RISK AND INCIDENTS */}
      <Section id="risk" title="Risk and incidents" headline={`${activeInc.length} incidents are open. ${fraudCases} fraud-lane cases in the period, up ${pct(fraudCases, 139)}%. Cards are blocked in ${BLOCK_MIN} minutes at the median.`}>
        <div className="kpis">
          <Kpi {...kp} label="Fraud-lane cases" value={String(sc(fraudCases))} sub={`${Math.round((fraudCases / TOTAL_VOLUME) * 100)}% of all cases`} delta={d("fraud")} dk="%" good="down" spark={[110, 118, 124, 139, 156, fraudCases]} how="Cases in the fraud and disputes or fraud and scams categories, plus any case an executive moved to the fraud lane." />
          <Kpi {...kp} label="Time to block a card" value={`${BLOCK_MIN} min`} sub="median, from report to block" delta={d("block")} dk="min" good="down" status={rag(BLOCK_MIN, 15, 30, true)} target="Target 15 min" how="Median minutes from the customer's report to the card showing as blocked in core banking." />
          <Kpi {...kp} label="Open incidents" value={String(activeInc.length)} sub={`${INCIDENTS.reduce((a, i) => a + i.cases.length + i.otherContacts, 0)} contacts linked today`} good="down" how="Live count of bank-wide incidents not yet marked resolved." />
          <Kpi {...kp} label="Time to restore, median" value={fmtMin(medRestore * 60)} sub="last 30 days" delta={d("restore")} dk="%" good="down" how="Median hours from an incident starting to the service restored, across incidents in the period." />
        </div>
        <div className="lbl" style={{ marginTop: 4 }}>Incident board</div>
        <div className="incs">
          {INCIDENTS.map((i) => {
            const st = incState[i.id] ?? i.state;
            return (
              <section key={i.id} className="card inc">
                <header><h2>{i.title}</h2><Pill tone={st === "Resolved" ? "pos" : st === "Monitoring" ? "warn" : "neg"}>{st}</Pill><span className="muted mono">{i.id}</span></header>
                <div className="body">
                  <p className="muted">Started {fmtTime(i.started)}. Owner: {i.owner}. {i.note}</p>
                  <div className="lbl" style={{ marginTop: 14 }}>Linked cases</div>
                  {i.cases.map((id) => { const c = s.cases.find((x) => x.id === id); return c ? <div key={id} className="line-item"><Chan c={c.channel} s={18} /><div className="grow"><button className="rowlink" onClick={() => s.go(`/inbox/${c.id}`)}>{c.subject}</button><div className="muted small">{c.id}</div></div><Pill>{c.status}</Pill></div> : null; })}
                  <p className="muted small" style={{ marginTop: 8 }}>{i.otherContacts} more contacts on chat and social were answered by the AI agents using the incident notice.</p>
                  <div className="quote" style={{ marginTop: 8 }}>{i.customerText}</div>
                  <div className="acts">
                    <button className="btn sm p" disabled={!!sent[i.id]} onClick={() => { setSent({ ...sent, [i.id]: "10:43" }); s.toast(`Update sent to ${i.cases.length} linked customers`); }}>{sent[i.id] ? `Update sent at ${sent[i.id]}` : "Send this update to linked customers"}</button>
                    <select className="select" style={{ width: 150 }} aria-label={`State of ${i.id}`} value={st} onChange={(e) => setIncState({ ...incState, [i.id]: e.target.value })}><option>Investigating</option><option>Monitoring</option><option>Resolved</option></select>
                  </div>
                </div>
              </section>
            );
          })}
        </div>
        <div className="cols">
          <div className="card"><header><h2>Fraud cases, step by step</h2><span className="muted">Where fraud-lane cases drop out</span></header><div className="body">
            <Funnel color="var(--neg)" label="Fraud funnel" steps={[
              { label: "Fraud-lane cases", value: sc(FRAUD_FUNNEL[0]) }, { label: "Card or account protected", value: sc(FRAUD_FUNNEL[1]), note: "Blocked or frozen" },
              { label: "Dispute opened with the unit", value: sc(FRAUD_FUNNEL[2]) }, { label: "Outside party answered", value: sc(FRAUD_FUNNEL[3]), note: "Card network or merchant" }, { label: "Customer told the outcome", value: sc(FRAUD_FUNNEL[4]) }]} />
          </div></div>
          <div className="card"><header><h2>What kind of fraud</h2><span className="muted">{sc(FRAUD_FUNNEL[0])} fraud-lane cases</span></header><div className="body">
            <HBars rows={FRAUD_TYPES.map((f) => ({ label: f.label, value: sc(f.value) }))} color="var(--neg)" />
          </div></div>
        </div>
        <div className="card tbl-wrap"><header><h2>Incident history</h2><span className="muted">Live incidents first, then earlier ones this month</span></header>
          <table className="tbl" style={{ marginTop: 8 }}><thead><tr><th>Incident</th><th>What happened</th><th>Day</th><th className="num">Hours to restore</th><th className="num">Cases</th><th className="num">Contacts</th></tr></thead>
            <tbody>{INCIDENTS.map((i) => <tr key={i.id}><td className="mono">{i.id}</td><td>{i.title}</td><td>23 Nov</td><td className="num"><Pill tone="warn">Open</Pill></td><td className="num">{i.cases.length}</td><td className="num">{i.cases.length + i.otherContacts}</td></tr>)}
              {PAST_INCIDENTS.map((i) => <tr key={i.id}><td className="mono">{i.id}</td><td>{i.title}</td><td>{i.day}</td><td className="num">{i.hours}</td><td className="num">{i.cases}</td><td className="num">{i.contacts}</td></tr>)}</tbody></table></div>
      </Section>

      {/* ============================================================ 9. UNITS AND SYSTEMS */}
      <Section id="units" title="Units and systems" headline={`${worst.unit} is the weakest unit on deadlines, ${UNIT_EXTRA.Fraud.reopen}% of fraud cases reopen, and ${SYNC_FAILS.length} cases still need to reach the bank's CRM.`}>
        <div className="card tbl-wrap"><header><h2>Unit scorecard</h2><span className="muted">Green meets the target, amber is close, red is not. Open and overdue come from the live cases.</span></header>
          <table className="tbl score" style={{ marginTop: 8 }}>
            <thead><tr><th>Unit</th><th className="num">Cases</th><th className="num">Within deadline</th><th className="num">First-contact resolution</th><th className="num">Reopen rate</th><th className="num">Satisfaction</th><th className="num">Time to resolve</th><th className="num">Open now</th><th className="num">Overdue now</th></tr></thead>
            <tbody>{[...UNITS_ALL].sort((a, b) => unitStat(b).cases - unitStat(a).cases).map((u) => {
              const st = unitStat(u), ex = UNIT_EXTRA[u], w = UNIT_SLA.find((x) => x.unit === u)!.within;
              const o = open.filter((c) => c.unit === u), od = o.filter((c) => dueLabel(c.due).tone === "breach").length;
              return (
                <tr key={u} className={unit === u ? "sel" : ""}><td><b style={{ fontWeight: 600 }}>{u}</b></td><td className="num">{sc(st.cases)}</td>
                  <td className="num"><span className={cell(rag(w, 90, 85))}>{w}%</span></td><td className="num"><span className={cell(rag(st.fcr, 65, 55))}>{st.fcr.toFixed(0)}%</span></td>
                  <td className="num"><span className={cell(rag(ex.reopen, 5, 6, true))}>{ex.reopen}%</span></td><td className="num"><span className={cell(rag(ex.csat, 4.5, 4.2))}>{ex.csat.toFixed(1)}</span></td>
                  <td className="num">{st.resolveH.toFixed(0)} h</td><td className="num">{o.length}</td><td className="num"><span className={cell(od ? "bad" : "ok")}>{od}</span></td></tr>);
            })}</tbody></table></div>
        <div className="card"><header><h2>Systems behind the numbers</h2><span className="muted">If these fail, the figures above can be late or wrong</span><button className="link sp" onClick={() => s.go("/integrations")}>Open Integrations</button></header>
          <div className="sysrow">
            <div><b style={{ color: SYNC_FAILS.length ? "var(--neg)" : undefined }}>{SYNC_FAILS.length}</b><span>cases not yet in the bank's CRM</span></div>
            <div><b>0.9 s</b><span>CRM response time</span></div>
            <div><b style={{ color: hooksFailed ? "var(--neg)" : undefined }}>{hooksFailed}</b><span>failed webhooks, last 24 hours</span></div>
            <div><b>98.6%</b><span>text messages delivered</span></div>
            <div><b>{BASELINES[0].now}</b><span>first reply, was {BASELINES[0].before}</span></div>
          </div>
        </div>
      </Section>
    </div></div>
  );
}
