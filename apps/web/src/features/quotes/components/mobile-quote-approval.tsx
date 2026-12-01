"use client";

import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { centsToString, calculateDocumentTotals, DEFAULT_VAT_RATE } from "@/lib/money/cents";

// --- Reuses your existing types shape, no new types file needed ---
// QuoteLineItem from your index.ts:
// { id, quoteId, description, quantity, unitPrice, total,
//   type, isApproved, approvedAt?, declinedAt?, declineReason? }

type Decision = "pending" | "approved" | "declined";

type ApprovalItem = {
  id: string;
  description: string;
  quantity: number;
  unitPrice: number; // Rands, same as QuoteBuilder (150 = R150)
  type: string;
  decision: Decision;
  declineReason?: string;
};

function toDecision(item: { isApproved: boolean; declinedAt?: Date | string }): Decision {
  if (item.declinedAt) return "declined";
  if (item.isApproved) return "approved";
  return "pending";
}

export function MobileQuoteApproval({
  quoteNumber,
  quoteStatus,
  initialItems,
  onConfirm,
}: {
  quoteNumber: string;
  quoteStatus: string;
  initialItems: Array<{
    id: string;
    description: string;
    quantity: number;
    unitPrice: number;
    type: string;
    isApproved: boolean;
    declinedAt?: Date | string;
    declineReason?: string;
  }>;
  onConfirm?: (items: ApprovalItem[]) => Promise<void> | void;
}) {
  const [items, setItems] = useState<ApprovalItem[]>(() =>
    initialItems.map((i) => ({ ...i, decision: toDecision(i) }))
  );
  const [step, setStep] = useState<"decide" | "review">("decide");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isLocked = quoteStatus === "locked";

  const setDecision = (id: string, decision: Decision) => {
    setItems((prev) => prev.map((i) => (i.id === id ? { ...i, decision } : i)));
  };

  // Totals: approved only. Convert Rands -> cents for the money helpers.
  const totals = useMemo(() => {
    const approved = items.filter((i) => i.decision === "approved");
    return calculateDocumentTotals(
      approved.map((i) => ({
        quantity: i.quantity,
        taxRate: DEFAULT_VAT_RATE,
        unitPrice: Math.round(i.unitPrice * 100),
      }))
    );
  }, [items]);

  const approvedCount = items.filter((i) => i.decision === "approved").length;
  const declinedCount = items.filter((i) => i.decision === "declined").length;
  const pendingCount = items.filter((i) => i.decision === "pending").length;

  const handleConfirm = async () => {
    setError(null);
    setSaving(true);
    try {
      await onConfirm?.(items);
    } catch {
      setError("Could not save. Check your connection and try again.");
      return;
    } finally {
      setSaving(false);
    }
  };

  if (isLocked) {
    return (
      <Card>
        <CardContent className="space-y-3 p-4">
          <p className="font-semibold">This quote is locked</p>
          <p className="text-sm text-slate-600">
            Quote {quoteNumber} can no longer be changed. Contact the workshop for a new quote.
          </p>
          <Button onClick={() => window.location.reload()}>Retry</Button>
        </CardContent>
      </Card>
    );
  }

  if (step === "review") {
    return (
      <div className="space-y-4">
        <h2 className="text-base font-semibold">Review your decisions — {quoteNumber}</h2>
        {items.map((i) => (
          <div key={i.id} className="flex justify-between gap-3 border-b pb-2 text-sm">
            <span className="min-w-0">{i.description}</span>
            <span className="shrink-0 font-medium capitalize">{i.decision}</span>
          </div>
        ))}
        <div className="flex justify-between border-t pt-3">
          <span className="font-bold">Approved total</span>
          <span className="font-bold">R {centsToString(totals.total)}</span>
        </div>
        <p className="text-xs text-slate-500">
          Approved: {approvedCount} · Declined: {declinedCount} · Pending: {pendingCount} · Incl. VAT
        </p>
        {error ? <p className="text-sm text-red-600">{error}</p> : null}
        <div className="flex gap-2">
          <Button variant="outline" className="flex-1" onClick={() => setStep("decide")}>
            Back
          </Button>
          <Button className="flex-1" onClick={handleConfirm} disabled={saving}>
            {saving ? "Saving..." : "Confirm decisions"}
          </Button>
        </div>
        {error ? <Button variant="outline" className="w-full" onClick={handleConfirm}>Retry</Button> : null}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-base font-semibold">{quoteNumber}</h2>
        <span className="text-xs text-slate-500">{pendingCount} pending</span>
      </div>

      {items.map((item) => (
        <Card key={item.id}>
          <CardContent className="space-y-3 p-4">
            <div className="flex justify-between gap-3">
              <div className="min-w-0">
                <p className="font-medium break-words">{item.description}</p>
                <p className="text-xs text-slate-500 capitalize">{item.type} · Qty {item.quantity}</p>
              </div>
              <p className="shrink-0 font-semibold">R {(item.unitPrice * item.quantity).toFixed(2)}</p>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <Button
                variant={item.decision === "approved" ? "default" : "outline"}
                onClick={() => setDecision(item.id, "approved")}
              >
                Approve
              </Button>
              <Button
                variant={item.decision === "declined" ? "default" : "outline"}
                onClick={() => setDecision(item.id, "declined")}
              >
                Decline
              </Button>
            </div>
            {item.decision !== "pending" ? (
              <p className="text-xs text-slate-500 capitalize">Selected: {item.decision}</p>
            ) : null}
          </CardContent>
        </Card>
      ))}

      <div className="sticky bottom-0 space-y-2 border-t bg-white p-4">
        <div className="flex justify-between text-sm">
          <span>Approved ({approvedCount})</span>
          <span className="font-medium">R {centsToString(totals.subtotal)}</span>
        </div>
        <div className="flex justify-between">
          <span className="font-bold">Approved total (incl. VAT)</span>
          <span className="font-bold">R {centsToString(totals.total)}</span>
        </div>
        <Button className="w-full" onClick={() => setStep("review")}>
          Review decisions
        </Button>
      </div>
    </div>
  );
}