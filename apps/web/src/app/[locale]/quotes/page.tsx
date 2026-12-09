"use client"; 
import { useEffect,useState } from "react";
// "apps/web/src/app/[locale]/(station)/station/quotes/page.tsx
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { Plus } from "lucide-react";

export default function QuotesPage() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const retry = () => { setError(null); setLoading(true); setTimeout(() => setLoading(false), 800); };
  useEffect(() => {
    const t = setTimeout(() => setLoading(false), 800);
    return () => clearTimeout(t);
  }, []);

  if (loading) {
    return (
      <div className="p-6">Loading quotes...</div>
    );
  }
  if (error) {
    return (
      <div className="p-6">
        <p className="text-red-500">Error: {error}</p>
        <Button onClick={retry} className="mt-4">
          Retry
        </Button>
      </div>
    );
  }

  // This will be replaced with real data in Week 3
  const mockQuotes = [
    { id: "1", customer: "John Doe", vehicle: "Toyota Corolla", total: 4500, status: "draft" },
    { id: "2", customer: "Jane Smith", vehicle: "Honda Civic", total: 3200, status: "sent" },
    { id: "3", customer: "Bob Johnson", vehicle: "Ford Focus", total: 2100, status: "approved" },
  ];

  return (
    <div className="container mx-auto py-8">
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-3xl font-bold">Quotes</h1>
        <Link href="/station/quotes/new">
          <Button>
            <Plus className="h-4 w-4 mr-2" />
            New Quote
          </Button>
        </Link>
      </div>

      <div className="bg-white rounded-lg shadow">
        <table className="w-full">
          <thead className="border-b">
            <tr className="text-left">
              <th className="p-4">Quote #</th>
              <th className="p-4">Customer</th>
              <th className="p-4">Vehicle</th>
              <th className="p-4">Total</th>
              <th className="p-4">Status</th>
              <th className="p-4">Actions</th>
            </tr>
          </thead>
          <tbody>
            {mockQuotes.length === 0 &&(
              <tr>
                <td className="p-4 text-center text-gray-500" colSpan={6}>No quotes found</td>
              </tr>
              )}
            {mockQuotes.map((quote) => (
              <tr key={quote.id} className="border-b hover:bg-gray-50">
                <td className="p-4 font-medium">Q-{quote.id}</td>
                <td className="p-4">{quote.customer}</td>
                <td className="p-4">{quote.vehicle}</td>
                <td className="p-4">R {quote.total.toFixed(2)}</td>
                <td className="p-4">
                  <span className={`px-2 py-1 rounded-full text-sm ${
                    quote.status === "draft" ? "bg-gray-200" :
                    quote.status === "sent" ? "bg-blue-100 text-blue-800" :
                    quote.status === "approved" ? "bg-green-100 text-green-800" :
                    "bg-red-100 text-red-800"
                  }`}>
                    {quote.status}
                  </span>
                </td>
                <td className="p-4">
                  <Button variant="outline" size="sm">View</Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}