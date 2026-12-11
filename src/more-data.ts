// Sample data added for the v2 prototype: integrations, admin, insights, incidents and knowledge.
// Like data.ts, every name, number and figure is made up. "Now" is the same fixed moment.
import { DAILY, TOTAL_VOLUME, VOLUME } from "./data";

const t = (s: string) => new Date(s + ":00+08:00").getTime();

// ------------------------------------------------------------------ one dataset for every volume chart and number
/** Cases per channel per day (30 days). Each day adds up to DAILY and each channel adds up to VOLUME, so every page agrees. */
function allocate(): number[][] {
  const V = VOLUME.map((v) => v.value);
  const frac = DAILY.map((d) => V.map((v) => (d * v) / TOTAL_VOLUME));
  const grid = frac.map((row, di) => {
    const fl = row.map(Math.floor);
    let rest = DAILY[di] - fl.reduce((a, b) => a + b, 0);
    row.map((r, i) => [r - Math.floor(r), i] as const).sort((a, b) => b[0] - a[0]).forEach(([, i]) => { if (rest-- > 0) fl[i] += 1; });
    return fl;
  });
  for (let guard = 0; guard < 2000; guard++) {
    const col = V.map((v, c) => grid.reduce((a, r) => a + r[c], 0) - v);
    const over = col.findIndex((x) => x > 0), under = col.findIndex((x) => x < 0);
    if (over < 0 || under < 0) break;
    let best = -1, bs = -Infinity;
    grid.forEach((r, d) => { if (r[over] > 0) { const sc = r[over] - frac[d][over] + (frac[d][under] - r[under]); if (sc > bs) { bs = sc; best = d; } } });
    grid[best][over]--; grid[best][under]++;
  }
  return V.map((_, c) => grid.map((r) => r[c]));
}
export const CHANNEL_DAILY = allocate();
export const periodTotal = (days: number) => DAILY.slice(-days).reduce((a, b) => a + b, 0);
export const channelTotal = (idx: number, days: number) => CHANNEL_DAILY[idx].slice(-days).reduce((a, b) => a + b, 0);

// ------------------------------------------------------------------ integrations
export interface Integration {
  id: string; name: string; mode: string; detail: string; state: "Healthy" | "Slow"; last: string; today: string; speed: string; note?: string; icon: string;
}
export const INTEGRATIONS: Integration[] = [
  { id: "crm", name: "Bank CRM and ticketing", mode: "Two-way sync", detail: "Every PineDesk case becomes a ticket in the bank's CRM. Status, owner and notes flow both ways.", state: "Healthy", last: "10:41, 1 minute ago", today: "1,284 syncs today", speed: "0.9 s", note: "3 waiting for a retry", icon: "refresh" },
  { id: "core", name: "Core banking lookups", mode: "Read only", detail: "Balances, card status and recent transactions, shown beside the case. PineDesk never writes here.", state: "Healthy", last: "10:42, just now", today: "2,310 lookups today", speed: "0.8 s", note: "3 timeouts today", icon: "layers" },
  { id: "idv", name: "Identity verification", mode: "Check on demand", detail: "Approved questions and one-time code checks, run before anyone discusses an account.", state: "Healthy", last: "10:38, 4 minutes ago", today: "412 checks today", speed: "4.2 s", icon: "shield" },
  { id: "sms", name: "SMS gateway", mode: "Outbound", detail: "Case references, call-back notices and satisfaction surveys by text message.", state: "Healthy", last: "10:40, 2 minutes ago", today: "538 sent today", speed: "98.6% delivered", icon: "msg" },
  { id: "mail", name: "Email gateway", mode: "Two-way", detail: "Customer care shared mailbox on Microsoft Outlook. Replies go out with the bank's signature.", state: "Healthy", last: "10:42, just now", today: "301 in, 188 out today", speed: "2 s", icon: "inbox" },
  { id: "tel", name: "Telephony (Exotel)", mode: "Calls and recordings", detail: "Click to call from a case, recording notice, recording and transcript saved to the case.", state: "Healthy", last: "10:36, 6 minutes ago", today: "154 calls today", speed: "No dropped calls", icon: "phone" },
  { id: "kb", name: "Knowledge base (AgenticOrg)", mode: "Read, daily refresh", detail: "Approved articles used by the AI agents and shown beside the case for people.", state: "Healthy", last: "08:00, today", today: "212 articles", speed: "0.4 s", icon: "note" },
  { id: "soc", name: "Social connectors", mode: "Two-way", detail: "Facebook page and Messenger are live. X and LinkedIn are waiting for access.", state: "Slow", last: "10:38, 4 minutes ago", today: "191 posts read today", speed: "LinkedIn delayed by 4 min", icon: "pulse" },
];

export interface SyncFail { caseId: string; system: string; error: string; attempts: number; since: number; fix: string }
export const SYNC_FAILS: SyncFail[] = [
  { caseId: "LB-2611-0427", system: "Bank CRM and ticketing", error: "Category “App availability” is not mapped to a CRM ticket type", attempts: 3, since: t("2026-11-23T08:20"), fix: "Map the category in Settings, then retry" },
  { caseId: "LB-2611-0429", system: "Bank CRM and ticketing", error: "CRM timed out after 30 seconds", attempts: 2, since: t("2026-11-23T10:05"), fix: "Retry. The CRM is responding again." },
  { caseId: "LB-2611-0423", system: "Core banking lookups", error: "Branch code missing on the customer record", attempts: 1, since: t("2026-11-23T10:21"), fix: "Add the branch on the profile, then retry" },
];

export interface HookRow { id: string; event: string; endpoint: string; code: number; attempts: number; at: number; caseId: string }
export const HOOK_LOG: HookRow[] = [
  { id: "h1", event: "case.created", endpoint: "agenticorg.example/hooks/cases", code: 200, attempts: 1, at: t("2026-11-23T10:31"), caseId: "LB-2611-0425" },
  { id: "h2", event: "case.created", endpoint: "agenticorg.example/hooks/cases", code: 200, attempts: 1, at: t("2026-11-23T10:15"), caseId: "LB-2611-0423" },
  { id: "h3", event: "approval.decided", endpoint: "agenticorg.example/hooks/approvals", code: 504, attempts: 3, at: t("2026-11-23T09:58"), caseId: "LB-2611-0421" },
  { id: "h4", event: "deadline.near", endpoint: "agenticorg.example/hooks/cases", code: 200, attempts: 1, at: t("2026-11-23T09:40"), caseId: "LB-2611-0399" },
  { id: "h5", event: "case.closed", endpoint: "agenticorg.example/hooks/cases", code: 200, attempts: 2, at: t("2026-11-23T09:12"), caseId: "LB-2611-0397" },
  { id: "h6", event: "case.created", endpoint: "agenticorg.example/hooks/cases", code: 410, attempts: 5, at: t("2026-11-23T08:52"), caseId: "LB-2611-0424" },
  { id: "h7", event: "case.created", endpoint: "agenticorg.example/hooks/cases", code: 200, attempts: 1, at: t("2026-11-23T08:20"), caseId: "LB-2611-0427" },
  { id: "h8", event: "deadline.near", endpoint: "agenticorg.example/hooks/cases", code: 200, attempts: 1, at: t("2026-11-22T16:40"), caseId: "LB-2611-0409" },
];

export interface InboundChange { id: string; at: number; system: string; text: string; caseId?: string; state: "Applied" | "Needs a look" }
export const INBOUND: InboundChange[] = [
  { id: "i1", at: t("2026-11-23T10:30"), system: "Bank CRM", text: "Mobile number changed on Maria Santos' record", caseId: "LB-2611-0409", state: "Needs a look" },
  { id: "i2", at: t("2026-11-23T10:12"), system: "Bank CRM", text: "Ticket BK-0399 reassigned to Paolo Cruz in the CRM", caseId: "LB-2611-0399", state: "Applied" },
  { id: "i3", at: t("2026-11-23T09:47"), system: "Core banking", text: "Debit card ••4821 now shows as blocked", caseId: "LB-2611-0409", state: "Applied" },
  { id: "i4", at: t("2026-11-23T09:20"), system: "Bank CRM", text: "Ticket BK-0402 closed in the CRM by the branch", caseId: "LB-2611-0402", state: "Needs a look" },
  { id: "i5", at: t("2026-11-22T17:05"), system: "Bank CRM", text: "Customer segment for Rosario Dela Cruz changed to Business", state: "Applied" },
];

/** The bank's ticket reference for a PineDesk case. */
export const crmRef = (caseId: string) => `BK-${caseId.slice(-4)}`;
export const SYNC_FAIL_IDS = SYNC_FAILS.map((x) => x.caseId);

// ------------------------------------------------------------------ admin: users, roles, categories, templates
export const ROLES = ["Support executive", "Unit support executive", "Team manager", "Bank admin", "Leadership (view only)"] as const;
export type RoleName = (typeof ROLES)[number];
export interface UserRow { id: string; name: string; email: string; role: RoleName; unit: string; active: boolean; last: string }
export const USERS: UserRow[] = [
  { id: "ana", name: "Ana Villanueva", email: "ana.villanueva@landbank.example", role: "Support executive", unit: "Customer care", active: true, last: "Now" },
  { id: "carlo", name: "Carlo Mendoza", email: "carlo.mendoza@landbank.example", role: "Support executive", unit: "Customer care", active: true, last: "Now" },
  { id: "liza", name: "Liza Ramos", email: "liza.ramos@landbank.example", role: "Unit support executive", unit: "Deposits", active: true, last: "35 min ago" },
  { id: "paolo", name: "Paolo Cruz", email: "paolo.cruz@landbank.example", role: "Unit support executive", unit: "Deposits", active: true, last: "Now" },
  { id: "nina", name: "Nina Salonga", email: "nina.salonga@landbank.example", role: "Unit support executive", unit: "Loans", active: true, last: "Yesterday" },
  { id: "ramon", name: "Ramon Dizon", email: "ramon.dizon@landbank.example", role: "Team manager", unit: "Customer care", active: true, last: "20 min ago" },
  { id: "teresa", name: "Teresa Lim", email: "teresa.lim@landbank.example", role: "Bank admin", unit: "Customer care", active: true, last: "2 days ago" },
  { id: "grace", name: "Grace Uy", email: "grace.uy@landbank.example", role: "Leadership (view only)", unit: "Head office", active: true, last: "3 days ago" },
];
export const PERMISSIONS: { label: string; roles: RoleName[] }[] = [
  { label: "Work cases and reply to customers", roles: ["Support executive", "Unit support executive", "Team manager"] },
  { label: "Approve AI replies", roles: ["Support executive", "Unit support executive", "Team manager"] },
  { label: "Approve deadline extensions", roles: ["Team manager", "Bank admin"] },
  { label: "See call recordings", roles: ["Support executive", "Team manager", "Bank admin"] },
  { label: "Open Insights", roles: ["Team manager", "Bank admin", "Leadership (view only)"] },
  { label: "Change categories, templates and routing", roles: ["Bank admin"] },
  { label: "Manage users and integrations", roles: ["Bank admin"] },
  { label: "Read the audit trail", roles: ["Team manager", "Bank admin"] },
];

export interface CategoryRow { name: string; unit: string; hours: number; lane: "Standard" | "Priority"; required: string[] }
export const REQUIRED_FIELDS = ["Customer ID", "Account or card last 4", "Transaction date", "Amount", "Merchant or recipient", "Identity checked", "Branch"] as const;
export const CATEGORIES: CategoryRow[] = [
  { name: "Fraud and disputes", unit: "Cards", hours: 8, lane: "Priority", required: ["Customer ID", "Account or card last 4", "Transaction date", "Amount", "Merchant or recipient", "Identity checked"] },
  { name: "Fraud and scams", unit: "Fraud", hours: 8, lane: "Priority", required: ["Identity checked"] },
  { name: "ATM and cards", unit: "Cards", hours: 24, lane: "Standard", required: ["Customer ID", "Account or card last 4", "Branch"] },
  { name: "Loans", unit: "Loans", hours: 72, lane: "Standard", required: ["Customer ID", "Identity checked"] },
  { name: "Deposits", unit: "Deposits", hours: 72, lane: "Standard", required: ["Customer ID", "Account or card last 4"] },
  { name: "Transfers and payments", unit: "Digital Banking", hours: 48, lane: "Standard", required: ["Customer ID", "Transaction date", "Amount", "Merchant or recipient"] },
  { name: "OTP, login and device", unit: "Digital Banking", hours: 48, lane: "Standard", required: ["Customer ID", "Identity checked"] },
  { name: "App availability", unit: "Digital Banking", hours: 24, lane: "Standard", required: [] },
  { name: "Account opening", unit: "Digital Banking", hours: 48, lane: "Standard", required: ["Customer ID", "Identity checked"] },
  { name: "Remittance", unit: "Remittance", hours: 48, lane: "Standard", required: ["Customer ID", "Amount", "Merchant or recipient"] },
  { name: "Branch service", unit: "Customer care", hours: 72, lane: "Standard", required: ["Branch"] },
];

export interface TemplateRow { id: string; name: string; text: string; version: number; lang: string; updated: string; status: "Approved" | "Draft" }
export const TEMPLATES: TemplateRow[] = [
  { id: "tp1", name: "Acknowledge the request", text: "Thank you for contacting Land Bank. We have received your request and will update you within the deadline.", version: 4, lang: "English", updated: "12 Nov 2026", status: "Approved" },
  { id: "tp2", name: "Ask for a valid ID", text: "To protect your account, please send a clear photo of a valid ID. Never share your PIN or one-time password with anyone.", version: 3, lang: "English", updated: "02 Nov 2026", status: "Approved" },
  { id: "tp3", name: "Close the conversation", text: "We are glad we could help. If you need anything else, reply here and we will be happy to assist.", version: 2, lang: "English", updated: "20 Oct 2026", status: "Approved" },
  { id: "tp4", name: "Dispute received", text: "We have received your dispute and blocked the card. Our Cards team will confirm the merchant details within 2 working days. Your case reference is shown above.", version: 3, lang: "English", updated: "05 Nov 2026", status: "Approved" },
  { id: "tp5", name: "Referred to an outside party", text: "We have sent your request to a partner that handles this step. We will update you here by the date shown on your case. You do not need to do anything now.", version: 1, lang: "English", updated: "22 Nov 2026", status: "Draft" },
  { id: "tp6", name: "Kumpirmasyon ng kahilingan", text: "Salamat sa pakikipag-ugnayan sa Land Bank. Natanggap na namin ang inyong kahilingan at magbibigay kami ng update sa loob ng itinakdang oras.", version: 2, lang: "Filipino", updated: "30 Oct 2026", status: "Approved" },
];

export interface AuditRow { at: number; type: "Person" | "AI agent" | "System"; actor: string; action: string; target: string }
export const AUDIT_BASE: AuditRow[] = [
  { at: t("2026-11-23T10:31"), type: "AI agent", actor: "Social media agent", action: "Opened a case", target: "LB-2611-0425" },
  { at: t("2026-11-23T10:21"), type: "System", actor: "CRM sync", action: "Sync failed, will retry", target: "LB-2611-0423" },
  { at: t("2026-11-23T10:15"), type: "AI agent", actor: "Social media agent", action: "Opened a case", target: "LB-2611-0423" },
  { at: t("2026-11-23T09:58"), type: "AI agent", actor: "Chat agent", action: "Prepared a draft reply", target: "LB-2611-0421" },
  { at: t("2026-11-23T09:50"), type: "Person", actor: "Ramon Dizon", action: "Approved a deadline extension", target: "LB-2611-0399" },
  { at: t("2026-11-23T09:44"), type: "Person", actor: "Teresa Lim", action: "Changed deadline for Remittance to 48 hours", target: "Categories" },
  { at: t("2026-11-23T09:12"), type: "AI agent", actor: "Voice agent", action: "Closed a case after the customer confirmed", target: "LB-2611-0397" },
  { at: t("2026-11-23T08:52"), type: "Person", actor: "Ana Villanueva", action: "Played a call recording", target: "LB-2611-0424" },
  { at: t("2026-11-23T08:30"), type: "Person", actor: "Paolo Cruz", action: "Viewed customer profile", target: "Customer c7" },
  { at: t("2026-11-22T17:20"), type: "Person", actor: "Teresa Lim", action: "Rotated the key for the Email agent", target: "Agent keys" },
  { at: t("2026-11-22T16:12"), type: "AI agent", actor: "Email agent", action: "Parked a case: customer not matched", target: "LB-2611-0388" },
  { at: t("2026-11-22T14:05"), type: "System", actor: "Retention job", action: "Deleted 214 expired chat transcripts", target: "Data protection" },
  { at: t("2026-11-22T11:00"), type: "Person", actor: "Teresa Lim", action: "Added a user, Grace Uy, as Leadership (view only)", target: "Users and roles" },
];

export const RETENTION = [
  { label: "Cases and messages", years: 7, note: "Banking record rules" },
  { label: "Call recordings and transcripts", years: 5, note: "Quality and dispute checks" },
  { label: "Chat transcripts", years: 2, note: "After the case closes" },
  { label: "Social posts and comments", years: 1, note: "Public data, kept for trends" },
  { label: "Private notes", years: 7, note: "Kept with the case" },
];
export const DSR = [
  { id: "DSR-0412", who: "Customer on file, c3", type: "Copy of my data", due: "30 Nov", state: "In progress" },
  { id: "DSR-0409", who: "Customer on file, c9", type: "Delete my social handle", due: "27 Nov", state: "Waiting for approval" },
  { id: "DSR-0403", who: "Customer on file, c5", type: "Correct my address", due: "20 Nov", state: "Done" },
];

// ------------------------------------------------------------------ follow-through
export const OUTSIDE_PARTIES = ["Card network dispute desk", "InstaPay and PESONet operator", "Telco or SMS carrier", "Merchant", "Insurer", "Government agency"];

export interface Incident {
  id: string; title: string; started: number; state: "Investigating" | "Monitoring" | "Resolved"; owner: string; note: string;
  cases: string[]; otherContacts: number; customerText: string;
}
export const INCIDENTS: Incident[] = [
  { id: "INC-2611-07", title: "Mobile app and online banking unavailable", started: t("2026-11-23T07:55"), state: "Monitoring", owner: "Digital Banking on-call", note: "Service restored at 09:40. Watching for repeat errors until noon.",
    cases: ["LB-2611-0427"], otherContacts: 36, customerText: "Our app is back. If you still see an error, update the app and sign in again. We are sorry for the trouble." },
  { id: "INC-2611-06", title: "One-time codes arriving late", started: t("2026-11-23T08:00"), state: "Investigating", owner: "Digital Banking and the SMS carrier", note: "Carrier reports queue delays on two networks. No fix time yet.",
    cases: ["LB-2611-0420"], otherContacts: 41, customerText: "Some one-time codes are arriving late. Please wait up to 10 minutes before asking for a new code. Never share the code with anyone." },
];
export const incidentOf = (caseId: string) => INCIDENTS.find((i) => i.cases.includes(caseId));

// ------------------------------------------------------------------ insights
export const CSAT = {
  score: 4.3, responseRate: 31, sent: 1184, answered: 367,
  trend: [4.1, 4.1, 4.2, 4.2, 4.3, 4.3], weeks: ["19 Oct", "26 Oct", "2 Nov", "9 Nov", "16 Nov", "23 Nov"],
  byChannel: [{ label: "Email", value: 4.4 }, { label: "Chat", value: 4.5 }, { label: "Voice", value: 4.2 }, { label: "Hotline", value: 4.0 }, { label: "Social media", value: 3.9 }],
  low: [
    { caseId: "LB-2611-0399", score: 2, text: "Waited too long and had to ask twice." },
    { caseId: "LB-2611-0395", score: 3, text: "Answer was right but the branch hours were different." },
  ],
};
export const QA_CHECKS = [
  { label: "Reply used the approved wording", value: 96 },
  { label: "Identity checked before account details", value: 98 },
  { label: "Category and priority were correct", value: 91 },
  { label: "Tone fit the customer", value: 94 },
  { label: "No request for a PIN or one-time code", value: 100 },
];
export const BASELINES = [
  { label: "First reply", before: "5 h 40 min", now: "1 h 12 min", better: true },
  { label: "Cases per executive per day", before: "18", now: "26", better: true },
  { label: "Repeat contacts on the same issue", before: "21%", now: "14%", better: true },
  { label: "Cases with no clear owner", before: "9%", now: "2%", better: true },
];
export const KB_GAPS = [
  { q: "How do I dispute a debit card charge made abroad?", times: 14, agent: "Chat agent", owner: "Cards" },
  { q: "Can I restructure a loan after a typhoon?", times: 11, agent: "Email agent", owner: "Loans" },
  { q: "What happens to my time deposit if I close it early?", times: 9, agent: "Voice agent", owner: "Deposits" },
  { q: "Why did the one-time code not arrive after I changed phone?", times: 8, agent: "Chat agent", owner: "Digital Banking" },
  { q: "How long does an InstaPay reversal take?", times: 6, agent: "Social media agent", owner: "Digital Banking" },
  { q: "Where do I get a tax statement for last year?", times: 5, agent: "Email agent", owner: "Deposits" },
];

// ------------------------------------------------------------------ knowledge beside the case
export const KB_ARTICLES: Record<string, { title: string; version: string; updated: string }[]> = {
  "Fraud and disputes": [{ title: "Disputed card transaction, steps and timelines", version: "v3", updated: "05 Nov" }, { title: "Blocking and replacing a card", version: "v5", updated: "18 Oct" }, { title: "What to tell a customer who is travelling", version: "v1", updated: "02 Sep" }],
  "ATM and cards": [{ title: "Card kept by an ATM", version: "v4", updated: "11 Nov" }, { title: "Blocking and replacing a card", version: "v5", updated: "18 Oct" }],
  Loans: [{ title: "Loan restructuring after a calamity", version: "v2", updated: "10 Nov" }, { title: "Documents for a loan review", version: "v3", updated: "01 Oct" }],
  Deposits: [{ title: "Interest on time deposits", version: "v6", updated: "14 Nov" }, { title: "Closing a dormant account", version: "v2", updated: "21 Sep" }],
  "Transfers and payments": [{ title: "InstaPay and PESONet: debited but not received", version: "v4", updated: "09 Nov" }, { title: "How long a reversal takes", version: "v2", updated: "09 Nov" }],
  "OTP, login and device": [{ title: "One-time code does not arrive", version: "v3", updated: "20 Nov" }, { title: "Changing your registered phone", version: "v2", updated: "03 Nov" }],
};
export const kbFor = (category: string) => KB_ARTICLES[category] ?? [{ title: "General customer care guide", version: "v7", updated: "01 Nov" }, { title: "Who to endorse a case to", version: "v4", updated: "16 Oct" }];

/** Canned answers for the assistant beside the case. A real build calls the knowledge agent. */
export function assistantAnswer(q: string, category: string): { text: string; source: string; found: boolean } {
  const s = q.toLowerCase();
  if (/dispute|charge|did not make|unauthori/.test(s)) return { found: true, source: "Disputed card transaction, steps and timelines (v3)", text: "Block the card, collect the merchant and date in a private channel, open the dispute with Cards and give the customer the 2 working day answer time. Provisional credit is not promised at this stage." };
  if (/block|replace|lost|stolen/.test(s)) return { found: true, source: "Blocking and replacing a card (v5)", text: "A blocked card cannot be unblocked. Offer a replacement at the branch of choice or by courier. Courier takes 3 to 5 working days." };
  if (/restructur|typhoon|calamity|loan/.test(s)) return { found: true, source: "Loan restructuring after a calamity (v2)", text: "Ask for the barangay or municipal damage certificate and two recent payment records. The Loans unit decides within 3 working days. Interest keeps running until a decision." };
  if (/otp|code|login|phone/.test(s)) return { found: true, source: "One-time code does not arrive (v3)", text: "Check the registered number first. If the customer changed phone, they must update it at a branch or by video verification. Never ask them to read out a code." };
  if (/instapay|pesonet|transfer|reversal/.test(s)) return { found: true, source: "InstaPay and PESONet: debited but not received (v4)", text: "Trace with the operator using the reference. Reversal takes up to 3 working days after the operator confirms the failure." };
  return { found: false, source: "", text: `I could not find an approved answer for this in ${category}. It is logged as a knowledge gap for the unit that owns it.` };
}
