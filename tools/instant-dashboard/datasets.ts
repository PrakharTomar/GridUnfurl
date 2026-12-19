/**
 * Kinds of business data the dashboard recognises. Each type tells the recommender which numbers
 * matter most, which groupings to show first, and what to call one row.
 * Detection scores header keywords; the user can always switch the type.
 */
export type DatasetType = {
  id: string;
  name: string;
  /** What one row is, plural, e.g. "orders". */
  records: string;
  example: string;
  /** Header words that suggest this type. */
  signals: RegExp;
  /** Preferred numbers, most important first. */
  measures: RegExp[];
  /** Preferred groupings, most important first. */
  dimensions: RegExp[];
  /** A list of things rather than a log of events: dates (joining, founded) aren't the story, so skip "days covered" and trend only counts. */
  snapshot?: boolean;
  /** Grouping worth a "unique count" KPI, e.g. customers. */
  distinct?: { match: RegExp; label: string };
};

export const datasetTypes: readonly DatasetType[] = [
  {
    id: "sales",
    name: "Sales & orders",
    records: "orders",
    example: "Order list with product, customer, region and amount",
    signals: /order|invoice ?no|product|sku|qty|quantity|unit price|revenue|sales|customer|discount|item|bill/i,
    measures: [/revenue|sales|net|total|amount|value/i, /profit|margin/i, /qty|quantity|units/i, /price|rate/i, /discount/i],
    dimensions: [/product|item|sku/i, /category|segment/i, /region|zone|state|city|territory|location/i, /channel|source|platform/i, /sales ?(person|rep)|executive|owner/i, /customer|client|buyer/i, /payment|mode|status/i],
    distinct: { match: /customer|client|buyer/i, label: "Customers" },
  },
  {
    id: "leads",
    name: "Leads & CRM pipeline",
    records: "leads",
    example: "Leads or deals with stage, source, owner and value",
    signals: /lead|stage|pipeline|deal|opportunity|prospect|probability|close date|won|lost/i,
    measures: [/deal|amount|value|revenue|size/i, /probability|score/i],
    dimensions: [/stage|status/i, /source|channel|campaign/i, /owner|rep|assigned|executive/i, /industry|segment/i, /city|state|region|country/i],
    distinct: { match: /company|account|organi[sz]ation/i, label: "Companies" },
  },
  {
    id: "marketing",
    name: "Marketing campaigns",
    records: "rows",
    example: "Campaign or ad results with spend, clicks and conversions",
    signals: /campaign|impression|click|ctr|cpc|cpm|spend|conversion|reach|ad ?set|engagement/i,
    measures: [/spend|cost/i, /conversion|lead|sign ?up/i, /click/i, /impression|reach|view/i, /revenue|roas/i, /ctr|rate/i],
    dimensions: [/campaign/i, /channel|platform|source|medium|network/i, /ad ?set|creative|ad\b/i, /country|region|city/i, /device/i],
  },
  {
    id: "activity",
    name: "Team activity log",
    records: "activities",
    example: "Calls, emails or meetings by person and date",
    signals: /call|meeting|activity|caller|agent|outcome|disposition|follow ?up|visit|task done/i,
    measures: [/value|amount|deal|duration|minutes|points/i],
    dimensions: [/caller|agent|owner|rep|member|assigned|executive|employee|name|person|user/i, /activity|type|channel|action/i, /outcome|result|disposition|status/i, /team|region|city/i],
    distinct: { match: /caller|agent|owner|rep|member|assigned|executive|employee|person/i, label: "People" },
  },
  {
    id: "support",
    name: "Support tickets",
    records: "tickets",
    example: "Tickets with status, priority, agent and resolution time",
    signals: /ticket|priority|sla|resolution|resolved|issue|complaint|csat|escalat/i,
    measures: [/resolution|time|hours|duration|days/i, /csat|rating|score/i],
    dimensions: [/status/i, /priority|severity/i, /category|issue|type|topic/i, /agent|assignee|owner|team/i, /channel|source/i],
    distinct: { match: /customer|client|requester/i, label: "Customers" },
  },
  {
    id: "hr",
    snapshot: true,
    name: "Employees & HR",
    records: "employees",
    example: "Employee list with department, role, salary and joining date",
    signals: /employee|emp ?(id|code|name)|department|designation|salary|ctc|joining|doj|gender|manager|grade|band/i,
    measures: [/salary|ctc|pay|compensation/i, /experience|tenure|years/i, /age/i, /rating|score|performance/i],
    dimensions: [/department|dept|function|team/i, /designation|role|title|grade|band|level/i, /location|city|office|branch/i, /gender/i, /manager|reporting/i, /status|type/i],
  },
  {
    id: "attendance",
    name: "Attendance & leave",
    records: "records",
    example: "Daily attendance, hours or leave records",
    signals: /attendance|present|absent|leave|check ?in|check ?out|shift|overtime|punch/i,
    measures: [/hours|duration|overtime/i, /days/i],
    dimensions: [/status|present|absent/i, /leave ?type|type/i, /employee|name|person/i, /department|team/i, /shift|location/i],
    distinct: { match: /employee|name|person/i, label: "People" },
  },
  {
    id: "inventory",
    snapshot: true,
    name: "Inventory & stock",
    records: "items",
    example: "Stock list with quantity, value, warehouse and supplier",
    signals: /stock|inventory|warehouse|on ?hand|reorder|supplier|bin|batch|godown/i,
    measures: [/value|amount|cost/i, /qty|quantity|stock|on ?hand|units|balance/i, /reorder|min/i, /price|rate/i],
    dimensions: [/category|group|type/i, /warehouse|location|godown|store|branch/i, /supplier|vendor|brand/i, /status/i],
  },
  {
    id: "expenses",
    name: "Expenses & accounts",
    records: "transactions",
    example: "Expenses or ledger entries with category, vendor and amount",
    signals: /expense|debit|credit|ledger|voucher|vendor|payee|gst|tax|budget|account|narration|transaction/i,
    measures: [/amount|total|debit|spend|cost/i, /credit/i, /tax|gst/i, /budget/i],
    dimensions: [/category|head|account|ledger/i, /vendor|payee|merchant|party/i, /department|cost cent|project/i, /payment|mode|method/i, /status|approved/i],
  },
  {
    id: "invoices",
    name: "Invoices & receivables",
    records: "invoices",
    example: "Invoices with client, amount, paid and due date",
    signals: /invoice|due ?date|paid|outstanding|receivable|overdue|balance|payment status/i,
    measures: [/amount|total|invoice value/i, /outstanding|balance|due amount|pending/i, /paid|received/i],
    dimensions: [/status|paid|overdue/i, /client|customer|party/i, /city|state|region/i, /sales ?person|owner/i],
    distinct: { match: /client|customer|party/i, label: "Clients" },
  },
  {
    id: "projects",
    name: "Projects & tasks",
    records: "tasks",
    example: "Tasks with project, assignee, status, priority and hours",
    signals: /task|project|assignee|milestone|sprint|story|estimate|due ?date|priority/i,
    measures: [/hours|effort|estimate|time spent/i, /points/i, /progress|percent|%|complete/i],
    dimensions: [/status|state/i, /assignee|owner|assigned/i, /project|epic/i, /priority/i, /type|label/i],
    distinct: { match: /assignee|owner|assigned/i, label: "People" },
  },
  {
    id: "survey",
    snapshot: true,
    name: "Survey & feedback",
    records: "responses",
    example: "Survey answers with ratings and respondent details",
    signals: /rating|nps|satisfaction|feedback|response|survey|recommend|question|likely/i,
    measures: [/rating|score|nps|satisfaction|likely|stars/i],
    dimensions: [/department|team|branch/i, /age|group|gender/i, /location|city|region/i, /role|designation/i, /channel|source/i],
  },
  {
    id: "events",
    snapshot: true,
    name: "Event registrations",
    records: "registrations",
    example: "Registrations with organisation, designation, city and ticket",
    signals: /registration|registered|attendee|participant|delegate|ticket type|pass|session|checked ?in|rsvp|badge/i,
    measures: [/amount|fee|price|paid/i],
    dimensions: [/ticket|pass|category|type/i, /organi[sz]ation|company|institute/i, /designation|role/i, /city|state|country/i, /source|channel|referr/i, /status|checked/i],
    distinct: { match: /organi[sz]ation|company|institute/i, label: "Organisations" },
  },
  {
    id: "students",
    snapshot: true,
    name: "Students & results",
    records: "students",
    example: "Marks or results by student, class and subject",
    signals: /student|roll|marks|grade|class|section|subject|exam|percentage|semester|cgpa|sgpa/i,
    measures: [/marks|score|percentage|total|cgpa|sgpa|gpa/i, /attendance/i],
    dimensions: [/class|section|batch|semester|year/i, /subject|course/i, /grade|result|division/i, /gender/i, /school|college|branch/i],
  },
  {
    id: "web",
    name: "Website & app analytics",
    records: "rows",
    example: "Sessions, users or page views by source, page or device",
    signals: /session|pageview|page ?view|users|bounce|landing|medium|device|visits|engagement|duration/i,
    measures: [/sessions|visits/i, /users|visitors/i, /page ?views|views/i, /conversion|goal|signup/i, /bounce|duration|time/i],
    dimensions: [/source|medium|channel|referr/i, /page|landing|url|path/i, /device|browser|os/i, /country|city|region/i, /campaign/i],
  },
  {
    id: "companies",
    snapshot: true,
    name: "Company or customer list",
    records: "companies",
    example: "A list of companies with industry, revenue and employees",
    signals: /company|industry|sector|headquarters|hq|founded|employees|market cap|ceo|website/i,
    measures: [/revenue|turnover|sales|income/i, /profit|net income/i, /market ?cap|valuation/i, /employees|headcount|staff/i, /growth|%/i],
    dimensions: [/industry|sector|segment/i, /country|state|city|headquarters|hq|region/i, /type|size|tier|category/i],
  },
  {
    id: "generic",
    name: "Something else",
    records: "rows",
    example: "Any table: we'll pick the most useful charts",
    signals: /$^/,
    measures: [],
    dimensions: [],
  },
];

export function getDatasetType(id: string): DatasetType {
  return datasetTypes.find((type) => type.id === id) ?? datasetTypes[datasetTypes.length - 1];
}

/** Scores every type by how many headers match its signals; falls back to "generic". */
export function detectDatasetType(headers: string[]): { type: DatasetType; confidence: "high" | "medium" | "low" } {
  let best = datasetTypes[datasetTypes.length - 1];
  let bestScore = 0;
  for (const type of datasetTypes) {
    if (type.id === "generic") continue;
    const signalHits = headers.filter((header) => type.signals.test(header)).length;
    const preferenceHits = headers.filter((header) => type.measures.some((pattern) => pattern.test(header)) || type.dimensions.some((pattern) => pattern.test(header))).length;
    const score = signalHits * 2 + preferenceHits * 0.5;
    if (score > bestScore) {
      best = type;
      bestScore = score;
    }
  }
  if (bestScore < 2) return { type: datasetTypes[datasetTypes.length - 1], confidence: "low" };
  return { type: best, confidence: bestScore >= 5 ? "high" : "medium" };
}
