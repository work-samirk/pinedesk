import { useRef, useState, type ReactNode } from "react";
import { useChartIn } from "./motion";
import { HOURS, WEEKDAYS } from "./insights-data";
import { Icon, Popover } from "./ui";

// ---------------------------------------------------------------- section and detail
export function Section({ id, title, headline, children }: { id: string; title: string; headline: string; children: ReactNode }) {
  return (
    <section id={`ins-${id}`} className="isec" aria-labelledby={`h-${id}`}>
      <header className="ish"><h2 id={`h-${id}`}>{title}</h2><p>{headline}</p></header>
      {children}
    </section>
  );
}

export function Detail({ label = "Show detail", children }: { label?: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="idetail">
      <button className="btn g sm" aria-expanded={open} onClick={() => setOpen(!open)}><Icon n={open ? "up" : "down"} s={14} />{open ? "Hide detail" : label}</button>
      {open && <div className="idbody">{children}</div>}
    </div>
  );
}

/** Marks a card whose data would come from a bank system the bank has not connected yet. */
export function BankTag({ from }: { from: string }) {
  return <span className="banktag" title="This needs a data feed from the bank. Sample figures are shown.">Needs {from}</span>;
}

// ---------------------------------------------------------------- KPI tile
export function Spark({ values, tone = "var(--primary)" }: { values: number[]; tone?: string }) {
  const min = Math.min(...values), max = Math.max(...values);
  const pts = values.map((v, i) => `${(i / Math.max(1, values.length - 1)) * 96 + 2},${26 - ((v - min) / (max - min || 1)) * 22}`).join(" ");
  return <svg className="spark" viewBox="0 0 100 30" aria-hidden="true"><polyline points={pts} fill="none" stroke={tone} strokeWidth={1.8} strokeLinejoin="round" strokeLinecap="round" /></svg>;
}

export interface KpiProps {
  label: string; value: string; sub?: string;
  delta?: number; dk?: string; good?: "up" | "down" | "flat";
  spark?: number[]; status?: "ok" | "warn" | "bad"; target?: string; how: string; compare: boolean; vs: string; bank?: string;
}
export function Kpi({ label, value, sub, delta, dk = "", good = "up", spark, status, target, how, compare, vs, bank }: KpiProps) {
  const up = (delta ?? 0) > 0;
  const tone = good === "flat" || !delta ? "flat" : (good === "up") === up ? "pos" : "neg";
  return (
    <div className="kpi ik">
      <div className="l">{label}
        <Popover width={270} align="end" button={({ toggle, ref }) => <button ref={ref} className="info" onClick={toggle} aria-label={`How ${label} is calculated`}><Icon n="help" s={14} /></button>}>
          {() => <div className="why"><b>How this is calculated</b>{how}</div>}
        </Popover>
      </div>
      <div className="v">{value}</div>
      <div className="d">{sub}</div>
      <div className="ikf">
        {compare && delta !== undefined && <span className={`dl ${tone}`} title={`Change ${vs}`}><Icon n={up ? "up" : "down"} s={12} />{Math.abs(delta)}{dk === "%" ? "%" : dk ? ` ${dk}` : ""}<small> {vs}</small></span>}
        {spark && <Spark values={spark} tone={tone === "neg" ? "var(--neg)" : "var(--primary)"} />}
      </div>
      {(status || bank) && <div className="ikt">{status && <span className={`rag ${status}`}><i />{target}</span>}{bank && <BankTag from={bank} />}</div>}
    </div>
  );
}

// ---------------------------------------------------------------- funnel
export function Funnel({ steps, label, color = "var(--primary)" }: { steps: { label: string; value: number; note?: string }[]; label: string; color?: string }) {
  const ref = useRef<HTMLDivElement | null>(null);
  useChartIn(ref, steps.map((s) => s.value).join());
  const top = steps[0].value || 1;
  return (
    <div className="funnel" ref={ref} role="img" aria-label={label}>
      {steps.map((s, i) => {
        const prev = i === 0 ? null : steps[i - 1].value;
        const lost = prev === null ? 0 : prev - s.value;
        return (
          <div key={s.label} className="fstep">
            <div className="fl">{s.label}{s.note && <small>{s.note}</small>}</div>
            <div className="ft"><i data-hbar style={{ width: `${Math.max(2, (s.value / top) * 100)}%`, background: color, opacity: 1 - i * 0.12 }} /></div>
            <div className="fv"><b>{s.value.toLocaleString("en-US")}</b><small>{i === 0 ? "start" : `${Math.round((s.value / top) * 100)}% of start`}</small></div>
            {i > 0 && lost > 0 && <div className="fdrop">{lost.toLocaleString("en-US")} dropped out, {Math.round((lost / (prev || 1)) * 100)}% of the step before</div>}
          </div>
        );
      })}
    </div>
  );
}

// ---------------------------------------------------------------- week by hour heatmap
export function WeekHeat({ matrix }: { matrix: number[][] }) {
  const max = Math.max(...matrix.flat());
  return (
    <div className="wheat" role="img" aria-label="Cases by weekday and hour">
      <div className="whr"><span />{HOURS.map((h) => <span key={h} className="hh">{h % 2 === 1 ? h : ""}</span>)}</div>
      {matrix.map((row, d) => (
        <div key={d} className="whr"><span className="wd">{WEEKDAYS[d]}</span>
          {row.map((v, i) => <i key={i} title={`${WEEKDAYS[d]} ${HOURS[i]}:00, ${v} cases`} style={{ background: `color-mix(in srgb, var(--primary) ${Math.round(8 + (v / max) * 88)}%, #fff)` }} />)}
        </div>
      ))}
      <div className="wleg"><span>Fewer</span><i style={{ background: "color-mix(in srgb, var(--primary) 8%, #fff)" }} /><i style={{ background: "color-mix(in srgb, var(--primary) 40%, #fff)" }} /><i style={{ background: "color-mix(in srgb, var(--primary) 70%, #fff)" }} /><i style={{ background: "var(--primary)" }} /><span>More</span></div>
    </div>
  );
}
