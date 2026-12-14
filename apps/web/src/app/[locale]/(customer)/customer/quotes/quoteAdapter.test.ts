import { describe, it, expect, beforeEach } from "vitest";
import { getMockQuote, loadDecisions, saveDecisions } from "./quoteAdapter";
const store: Record<string, string> = {};
const mockStorage = {
  getItem: (k: string) => store[k] ?? null,
  setItem: (k: string, v: string) => { store[k] = v; },
  removeItem: (k: string) => { delete store[k]; },
  clear: () => { for (const k of Object.keys(store)) delete store[k]; },
};
// @ts-expect-error - mock window for node
globalThis.window = { localStorage: mockStorage };
// @ts-expect-error - mock localStorage for node
globalThis.localStorage = mockStorage;


beforeEach(() => {
  localStorage.clear();
});

describe("quoteAdapter", () => {
  it("returns saved decisions for the same version", () => {
    const quote = getMockQuote();
    saveDecisions(quote, { q1: "approved" });
    expect(loadDecisions(quote)).toEqual({ q1: "approved" });
  });

  it("returns {} when the quote version changed (stale)", () => {
    const quote = getMockQuote();
    saveDecisions(quote, { item1: "approved" });
    const revised = { ...quote, version: quote.version + 1 };
    expect(loadDecisions(revised)).toEqual({});
  });
});