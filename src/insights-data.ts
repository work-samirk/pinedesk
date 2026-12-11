// Sample data for the Insights page. Everything adds up to the same totals as data.ts (1,542 cases in 30 days).
import { DAILY, TOTAL_VOLUME } from "./data";
import { split } from "./social-data";

export type Period = 7 | 30;

// ------------------------------------------------------------------ the 30 days before
/** Cases per day in the 30 days before this period. Adds up to 1,338, so volume is up 15%. */
export const PREV_DAILY: number[] = (() => {
  const rolled = [...DAILY.slice(3), ...DAILY.slice(0, 3)];
  return split(1338, rolled);
})();

// ------------------------------------------------------------------ categories (roll up to the units in UNIT_SLA)
export interface CatStat { name: string; unit: string; cases: number; prev: number; resolveH: number; repeat: number; fcr: number }
export const CAT_STATS: CatStat[] = [
  { name: "Transfers and payments", unit: "Digital Banking", cases: 262, prev: 238, resolveH: 36, repeat: 16, fcr: 54 },
  { name: "Deposits", unit: "Deposits", cases: 236, prev: 241, resolveH: 26, repeat: 8, fcr: 78 },
  { name: "ATM and cards", unit: "Cards", cases: 214, prev: 220, resolveH: 20, repeat: 10, fcr: 71 },
  { name: "OTP, login and device", unit: "Digital Banking", cases: 198, prev: 121, resolveH: 12, repeat: 20, fcr: 66 },
  { name: "Loans", unit: "Loans", cases: 160, prev: 152, resolveH: 58, repeat: 13, fcr: 44 },
  { name: "Fraud and disputes", unit: "Cards", cases: 118, prev: 101, resolveH: 30, repeat: 18, fcr: 48 },
  { name: "Account opening", unit: "Digital Banking", cases: 96, prev: 90, resolveH: 70, repeat: 15, fcr: 38 },
  { name: "Remittance", unit: "Remittance", cases: 84, prev: 80, resolveH: 40, repeat: 11, fcr: 57 },
  { name: "App availability", unit: "Digital Banking", cases: 71, prev: 14, resolveH: 8, repeat: 26, fcr: 52 },
  { name: "Fraud and scams", unit: "Fraud", cases: 64, prev: 40, resolveH: 14, repeat: 7, fcr: 62 },
  { name: "Branch service", unit: "Customer care", cases: 39, prev: 41, resolveH: 30, repeat: 6, fcr: 80 },
];
console.assert(CAT_STATS.reduce((a, c) => a + c.cases, 0) === TOTAL_VOLUME, "categories must add up to the volume");
export const UNITS_ALL = ["Deposits", "Loans", "Customer care", "Remittance", "Digital Banking", "Fraud", "Cards"];
const wavg = (f: (c: CatStat) => number, rows: CatStat[]) => rows.reduce((a, c) => a + f(c) * c.cases, 0) / Math.max(1, rows.reduce((a, c) => a + c.cases, 0));
export const unitStat = (unit: string) => {
  const rows = CAT_STATS.filter((c) => c.unit === unit);
  return { cases: rows.reduce((a, c) => a + c.cases, 0), prev: rows.reduce((a, c) => a + c.prev, 0), resolveH: wavg((c) => c.resolveH, rows), fcr: wavg((c) => c.fcr, rows), repeat: wavg((c) => c.repeat, rows) };
};
export const OVERALL = { fcr: wavg((c) => c.fcr, CAT_STATS), repeat: wavg((c) => c.repeat, CAT_STATS), resolveH: wavg((c) => c.resolveH, CAT_STATS) };
/** Reopen rate and satisfaction per unit. Sample figures. */
export const UNIT_EXTRA: Record<string, { reopen: number; csat: number; cost: number }> = {
  Deposits: { reopen: 3.2, csat: 4.5, cost: 118 }, Loans: { reopen: 5.4, csat: 4.1, cost: 164 }, "Customer care": { reopen: 2.6, csat: 4.6, cost: 110 },
  Remittance: { reopen: 4.9, csat: 4.2, cost: 132 }, "Digital Banking": { reopen: 5.8, csat: 4.1, cost: 144 }, Fraud: { reopen: 6.3, csat: 3.8, cost: 190 }, Cards: { reopen: 5.1, csat: 4.0, cost: 175 },
};

// ------------------------------------------------------------------ week by hour (cases per cell over 30 days, 07:00 to 22:00)
export const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
export const HOURS = Array.from({ length: 16 }, (_, i) => 7 + i);
const HOUR_SHAPE = [3, 6, 14, 34, 62, 85, 94, 78, 70, 76, 82, 73, 49, 30, 16, 9];
const DAY_FACTOR = [1.06, 1.12, 1.08, 1.0, 1.14, 0.42, 0.33];
export const WEEK_HEAT: number[][] = (() => {
  const raw = DAY_FACTOR.map((f) => HOUR_SHAPE.map((h) => h * f));
  const flat = split(Math.round(TOTAL_VOLUME * 0.96), raw.flat());
  return DAY_FACTOR.map((_, d) => flat.slice(d * 16, d * 16 + 16));
})();

// ------------------------------------------------------------------ speed
export const FIRST_REPLY = [
  { channel: "Email", median: 125, p90: 450, target: 240 },
  { channel: "Chat", median: 2, p90: 9, target: 5 },
  { channel: "Social media", median: 220, p90: 660, target: 240 },
  { channel: "Voice", median: 0, p90: 0, target: 0, live: true },
  { channel: "Hotline", median: 0, p90: 0, target: 0, live: true },
] as { channel: string; median: number; p90: number; target: number; live?: boolean }[];
export const fmtMin = (m: number) => (m < 1 ? "under 1 min" : m < 60 ? `${Math.round(m)} min` : `${Math.floor(m / 60)} h ${String(Math.round(m % 60)).padStart(2, "0")} min`);
export const WAIT_STAGES = [
  { label: "Waiting on an outside party", hours: 31 },
  { label: "Waiting on the customer", hours: 9.5 },
  { label: "Waiting on a unit", hours: 6.2 },
  { label: "With the executive", hours: 3.1 },
  { label: "Waiting for an approval", hours: 1.4 },
];
export const WEEK_LABELS = ["19 Oct", "26 Oct", "2 Nov", "9 Nov", "16 Nov", "23 Nov"];
export const WITHIN_TREND = [84, 85, 86, 86, 87, 88];
export const EXT_STATS = { asked: 38, approved: 29, rejected: 7 };

// ------------------------------------------------------------------ resolution and quality
export const FUNNEL_RESOLVED = 1462;
export const REOPENED = 70;
export const ESCALATED = 48;
export const ROOT_CAUSES = [["Customer query", 41], ["System issue", 22], ["Branch process", 14], ["Data error", 9], ["Fraud", 8], ["Other", 6]] as const;
export const TOP_ISSUES = [
  { issue: "One-time code does not arrive after a phone change", cases: 96, change: 64 },
  { issue: "InstaPay debited but not received", cases: 88, change: 12 },
  { issue: "Card kept by the ATM", cases: 61, change: -8 },
  { issue: "Statement or certificate requests", cases: 58, change: 3 },
  { issue: "App sign-in error after an update", cases: 52, change: 190 },
];
export const QA_TREND = [93.4, 94.0, 94.6, 95.0, 95.4, 95.8];
export const COMPLIANCE = [
  { check: "Identity checked before account details", checked: 480, passed: 470 },
  { check: "Recording notice played before a call", checked: 154, passed: 154 },
  { check: "No request for a PIN or one-time code", checked: 480, passed: 480 },
  { check: "Reply used the approved wording", checked: 480, passed: 461 },
  { check: "Complaint route explained to a complainant", checked: 112, passed: 105 },
];

// ------------------------------------------------------------------ AI
export const AI_RATE_TREND = {
  Email: [38, 40, 41, 43, 44, 46], Chat: [58, 59, 61, 62, 62, 63], "Social media": [24, 27, 29, 31, 33, 34], Voice: [38, 40, 42, 43, 44, 45],
};
export const DRAFT_TREND = { approved: [66, 68, 70, 71, 72, 73], edited: [24, 22, 21, 20, 20, 20], rejected: [10, 10, 9, 9, 8, 7] };
export const CONF_BUCKETS = { labels: ["Under 60%", "60 to 70%", "70 to 80%", "80 to 90%", "90% and over"], values: [18, 52, 141, 262, 266] };
export const HANDOVER_REASONS = [
  { label: "The customer asked for a person", value: 212 }, { label: "Needs a bank decision, such as a refund", value: 187 }, { label: "Low confidence in the answer", value: 121 },
  { label: "Identity could not be checked", value: 74 }, { label: "Customer not matched to a record", value: 31 }, { label: "Sensitive topic, such as fraud or distress", value: 25 },
];
export const ACCURACY_TREND = [88.6, 89.0, 89.4, 89.8, 90.1, 90.3];

// ------------------------------------------------------------------ cost and capacity
export const AI_BUDGET = 5000;
export const STAFFED = [2, 3, 5, 5, 5, 5, 4, 4, 5, 5, 4, 3, 2, 1, 1, 1]; // people online per hour, 07:00 to 22:00
export const PLAN = { month: "Nov 2026", day: 23, days: 30, rows: [
  { label: "AI runs a month", used: 1445, limit: 2000 }, { label: "Calls a month (minutes)", used: 2310, limit: 3000 },
  { label: "Text messages a month", used: 11820, limit: 15000 }, { label: "People with a login", used: 8, limit: 10 },
] };
export const COST_BEFORE = 212;

// ------------------------------------------------------------------ customer experience
export const CSAT_DIST = { labels: ["1", "2", "3", "4", "5"], values: [10, 16, 36, 98, 207] };
export const CSAT_FOLLOWUP = { low: 62, followed: 51 };
export const CSAT_HANDLER = [{ label: "Solved by AI", value: 4.1 }, { label: "Handled by a person", value: 4.5 }];
export const TONE_MIX = [["Calm", 46, "var(--pos)"], ["Worried", 24, "var(--warn-mid)"], ["Frustrated", 18, "var(--s-dist)"], ["Angry", 6, "var(--neg)"], ["Grateful", 6, "var(--c-chat)"]] as const;
export const SOCIAL_GLANCE = { replyMedianMin: 220, replyTargetMin: 240, needReplyPct: 58, distressTotal: 7, distressInHour: 6, scamAlerts: 3 };

// ------------------------------------------------------------------ risk and incidents
export const FRAUD_TYPES = [
  { label: "Unauthorised card transaction", value: 74 }, { label: "Phishing or one-time code scam", value: 52 }, { label: "Account takeover", value: 21 },
  { label: "Skimming or ATM fraud", value: 17 }, { label: "Fake page or profile", value: 12 }, { label: "Other", value: 6 },
];
export const FRAUD_FUNNEL = [182, 171, 149, 112, 104];
export const BLOCK_MIN = 9;
export interface PastIncident { id: string; title: string; day: string; hours: number; cases: number; contacts: number }
export const PAST_INCIDENTS: PastIncident[] = [
  { id: "INC-2611-05", title: "Card payments declined at one merchant network", day: "19 Nov", hours: 3.5, cases: 9, contacts: 44 },
  { id: "INC-2611-04", title: "InstaPay transfers delayed", day: "14 Nov", hours: 5.2, cases: 18, contacts: 61 },
  { id: "INC-2611-03", title: "Online banking sign-in slow", day: "9 Nov", hours: 1.4, cases: 4, contacts: 23 },
  { id: "INC-2611-02", title: "ATM network outage in Central Luzon", day: "5 Nov", hours: 6.8, cases: 22, contacts: 78 },
];

// ------------------------------------------------------------------ deltas against the previous period (sample)
export const DELTA = {
  within: { 30: 1.4, 7: 0.6 }, contain: { 30: 3.1, 7: 1.2 }, firstReply: { 30: -18, 7: -6 }, fcr: { 30: 2.2, 7: 0.8 }, csat: { 30: 0.2, 7: 0.1 },
  reopen: { 30: -0.4, 7: -0.1 }, cost: { 30: -4, 7: -1 }, repeat: { 30: -1.1, 7: -0.3 }, resolve: { 30: -6, 7: -2 }, escalated: { 30: -0.5, 7: -0.2 },
  confirmed: { 30: 3.4, 7: 1.1 }, unedited: { 30: 2.6, 7: 0.9 }, accuracy: { 30: 0.9, 7: 0.3 }, hours: { 30: 12, 7: 4 }, aiCost: { 30: 6, 7: 1 },
  util: { 30: 4, 7: 2 }, response: { 30: 2, 7: 1 }, lowShare: { 30: -1.8, 7: -0.5 }, follow: { 30: 6, 7: 2 }, fraud: { 30: 31, 7: 3 }, block: { 30: -3, 7: -1 },
  restore: { 30: -12, 7: -5 }, notMatched: { 30: -0.8, 7: -0.2 },
} as const;
