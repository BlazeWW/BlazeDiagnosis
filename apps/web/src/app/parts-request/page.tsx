import { useState } from 'react';
import { AppShell } from '@/components/common/appShell';
import { StatusBadge } from '@/components/common/statusBadge';
import {
  ResponsiveTable,
  tableCellClassName,
  tableHeadClassName,
  LoadingState
} from '@/components/data-display';
import { PartsRequestForm } from '@/components/forms/partsRequestForm';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

export default function PartsRequestPage() {
const [isLoading, setIsLoading] = useState(false);
const [error, setError] = useState<string | null>(null);
const retry = () => {
  setIsLoading(true);
  setError(null);
  setTimeout(() => setIsLoading(false), 1000);};  
  const [requests, ] = useState([
    {part: 'Brake pads', quantity: 4, status: 'Pending'},
  ]);
  return (
    <AppShell
      description="Standalone demo form for validating the supplier request flow before moving it into the station parts workspace."
      surface="station"
      title="Parts request demo"
    >
      <div className="grid gap-6 lg:grid-cols-[1fr_28rem]">
        <PartsRequestForm jobCardId="00000000-0000-0000-0000-000000000101" />

        <Card>
          <CardHeader>
            <CardTitle>Submitted requests</CardTitle>
            <CardDescription>Static demo data for UX review.</CardDescription>
          </CardHeader>
          <CardContent>
            {isLoading ?( <LoadingState />) : error ? (
              <>
              <p>{error}</p>
              <button onClick={retry}>Retry</button>
              </>
            ) : (
            <ResponsiveTable>
              <thead>
                <tr className={tableHeadClassName}>
                  <th className={tableCellClassName}>Part</th>
                  <th className={tableCellClassName}>Quantity</th>
                  <th className={tableCellClassName}>Status</th>
                </tr>
              </thead>
              <tbody>
                {requests.length === 0 ? (
                  <tr>
                    <td className={tableCellClassName}>No requests found</td>
                  </tr>
                  ) : (
                    requests.map((r) => (
                      <tr key={r.part}>
                        <td className={tableCellClassName}>{r.part}</td>
                        <td className={tableCellClassName}>{r.quantity}</td>
                        <td className={tableCellClassName}>
                          <StatusBadge tone="warning">{r.status}</StatusBadge>
                        </td>
                      </tr>
                    ))
                  )}
              </tbody>
            </ResponsiveTable>
            )}
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}
