export type QuoteDecisionValue = "approved" | "declined";

export type QuoteItem = {
  id: string;
  title: string;
  price: string;
  description: string;
};

export type Quote = {
  id: string;
  version: number;
  status: "active" | "expired" | "unauthorised";
  items: QuoteItem[];
};

export type QuoteDecisions = Record<string, QuoteDecisionValue>;

const MOCK_QUOTE: Quote = {
  id: "quote-demo-001",
  version: 1,
  status: "active",
  items: [
    { id: "q1", title: "Diagnostic scan", price: "R850", description: "Full diagnostic scan" },
    { id: "q2", title: "Brake pads - front", price: "R1,850", description: "Front brake pads replacement" },
    { id: "q3", title: "Oil Service", price: "R1,200", description: "Oil + filter service" },
  ],
};

export function getMockQuote(): Quote {
  return MOCK_QUOTE;
}

const STORAGE_KEY = "bd024-quote-decisions";
const VERSION_KEY = "bd024-quote-version";

export function loadDecisions(quote: Quote): QuoteDecisions {
  if (typeof window === "undefined") return {};
  try {
    const savedVersion = window.localStorage.getItem(VERSION_KEY);
    if (savedVersion !== null && Number(savedVersion) !== quote.version) {
      window.localStorage.removeItem(STORAGE_KEY);
      window.localStorage.removeItem(VERSION_KEY);
      return {};
    }
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as QuoteDecisions;
    const valid: QuoteDecisions = {};
    for (const item of quote.items) {
      if (parsed[item.id] === "approved" || parsed[item.id] === "declined") {
        valid[item.id] = parsed[item.id];
      }
    }
    return valid;
  } catch {
    return {};
  }
}

export function saveDecisions(quote: Quote, decisions: QuoteDecisions) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(decisions));
    window.localStorage.setItem(VERSION_KEY, String(quote.version));
  } catch {
   
  }
}