"use client";
import { getMockQuote, loadDecisions, saveDecisions } from "./quoteAdapter";
import { useState } from "react";
import { AppShell } from "@/components/common/appShell";
import {
  FeatureChecklist,
  FeatureMetricGrid,
  FeatureRecordList,
} from "@/components/common/featureDashboard";
import { customerChecklist, customerQuoteRecords } from "@/lib/sampleWorkflows";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

type Decision = "pending" | "approved" | "declined";

type QuoteItem = {
  id: string;
  title: string;
  price: string;
  description: string;
};

const QUOTE = getMockQuote();
const QUOTE_ITEMS: QuoteItem[] = QUOTE.items;

export default function CustomerQuotesPage() {

  const [decisions, setDecisions] = useState<Record<string, Decision>>(() => 
  (QUOTE.status === "active") ?loadDecisions(QUOTE) : {});
  const [confirmed, setConfirmed] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const approvedCount = Object.values(decisions).filter((d) => d === "approved").length;
  const declinedCount = Object.values(decisions).filter((d) => d === "declined").length;
  const approvedValue = QUOTE_ITEMS.filter((item) => decisions[item.id] === "approved").reduce(
    (sum, item) => sum + parseFloat(item.price.replace("R", "").replace(",", "")),
    0
  );  

const setDecision = (id: string, d: Decision) => {
  const next = { ...decisions, [id]: d };
  setDecisions(next);
  saveDecisions(QUOTE, next as Record<string, "approved" | "declined">);
  setConfirmed(false);
};
    if (QUOTE.status === "expired") {
      return <main className="p-6">Quote has expired.Request a new quote.</main>;
    }
    if (QUOTE.status === "unauthorised") {
      return <main className="p-6">Quote is unauthorised.Request a new quote.You don&apos;t have permission to view this quote.</main>;
    }
 
  return (
    <AppShell
      description="Mobile-first quote review with item-level approvals and approval history."
      surface="customer"
      title="Quotes"
    >
      <FeatureMetricGrid
        items={[
          { description: "Waiting for a decision", label: "Approval required", value: "1" },
          { description: "Approved quote items", label: "Approved", value: String(approvedCount) },
          { description: "Declined but retained in history", label: "Declined", value: String(declinedCount) },
          { description: "Available to invoice", label: "Approved value", value: `R${approvedValue.toLocaleString()}` },
        ]}
      />

      <div className="grid gap-3">
        <h2 className="text-lg font-semibold">Review items</h2>
        {QUOTE_ITEMS.map((item) => (
          <Card key={item.id}>
            <CardHeader>
              <CardTitle className="flex justify-between">
                <span>{item.title}</span>
                <span>{item.price}</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="grid gap-3">
              <p className="text-sm text-muted-foreground">{item.description}</p>
              <p className="text-sm">
                Status: <strong>{decisions[item.id]}</strong>
              </p>
              <div className="flex gap-2">
                <Button
                  className="flex-1"
                  variant={decisions[item.id] === "approved" ? "default" : "outline"}
                  onClick={() => setDecision(item.id, "approved")}
                >
                  Approve
                </Button>
                <Button
                  className="flex-1"
                  variant={decisions[item.id] === "declined" ? "destructive" : "outline"}
                  onClick={() => setDecision(item.id, "declined")}
                >
                  Decline
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}

        {!showConfirm ? (
          <Button className="w-full" onClick={() => setShowConfirm(true)}>
            Confirm decisions
          </Button>
        ) : (
          <Card>
            <CardContent className="grid gap-3 pt-4">
              <p className="text-sm">
                Confirm? {approvedCount} approved, {declinedCount} declined. Declined items stay in history.
              </p>
              <div className="flex gap-2">
                <Button
                  className="flex-1"
                  onClick={() => {
                    setConfirmed(true);
                    setShowConfirm(false);
                  }}
                >
                  Yes, confirm
                </Button>
                <Button className="flex-1" variant="outline" onClick={() => setShowConfirm(false)}>
                  Cancel
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {confirmed && (
          <p className="rounded-md bg-green-100 p-3 text-sm text-green-800">
            Decisions saved. Approved items can now be invoiced.
          </p>
        )}
      </div>

       <FeatureRecordList
        description="History of past quotes"
        items={customerQuoteRecords}
        title="Quote history"
      />
      <FeatureChecklist
        items={customerChecklist}
        title="Next steps"
      />
    </AppShell>
  );
}