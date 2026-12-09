'use client';

import type { Route } from 'next';
import { useParams, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';

import {
  EmptyState,
  ResponsiveTable,
  tableCellClassName,
  tableHeadClassName,
} from '@/components/data-display';
import { ErrorState } from '@/components/data-display/errorState';
import { LoadingState } from '@/components/data-display/loadingState';
import { resolveDirectoryState } from '@/components/data-display/directoryState';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { deleteVehicle, requestJson } from '@/lib/apiClient';
type DirectoryVehicle = {
  id: string;
  make: string;
  model: string;
  registrationNumber: string | null;
  vin: string | null;
  fuelType: string | null;
  transmission: string | null;
  year: number | null;
};

export function VehicleList() {
  const params = useParams<{ locale?: string }>();
  const router = useRouter();
  const locale = params.locale ?? 'en';

  const [loadError, setLoadError] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [sort, setSort] = useState<'asc' | 'desc'>('asc');
  const [fuel, setFuel] = useState('');
  const [vehicles, setVehicles] = useState<DirectoryVehicle[]>([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [retryKey, setRetryKey] = useState(0);

  const handleDelete = async (id: string) => {
    if (!confirm('Archive this vehicle?')) return;

    setActionError(null);
    try {
      await deleteVehicle(id);
      setVehicles((current) => current.filter((vehicle) => vehicle.id !== id));
    } catch (deleteError) {
      void deleteError;
      setActionError('Unable to archive the vehicle. Please try again.');
    }
  };

  const retryVehicles = () => {
    setLoading(true);
    setRetryKey((current) => current + 1);
  };

  useEffect(() => {
    let active = true;
    const timer = setTimeout(() => {
      const params = new URLSearchParams({ q: searchQuery.trim(), page: String(page), pageSize: '25', sort, fuel: fuel.trim() });
      void requestJson<{ vehicles: DirectoryVehicle[]; hasMore: boolean }>(
        `/api/vehicles?${params.toString()}`,
        { errorMessage: 'Failed to load vehicles.' },
      )
        .then((data) => {
          if (!active) return;
          setVehicles(data.vehicles);
          setHasMore(data.hasMore);
          setLoadError(false);
        })
        .catch(() => { if (active) setLoadError(true); })
        .finally(() => { if (active) setLoading(false); });
    }, searchQuery || fuel ? 250 : 0);
    return () => { active = false; clearTimeout(timer); };
  }, [searchQuery, page, retryKey, sort, fuel]);
  const viewState = resolveDirectoryState({
    loading,
    failed: loadError,
    itemCount: vehicles.length,
  });
  const hasFilters = Boolean(searchQuery.trim() || fuel.trim());

  if (viewState === 'loading') {
    return (
      <Card>
        <CardContent className="pt-6">
          <LoadingState message="Loading vehicles..." />
        </CardContent>
      </Card>
    );
  }

  if (viewState === 'error') {
    return (
      <Card>
        <CardContent className="pt-6">
          <ErrorState
            message="We couldn't load the vehicle directory. Please try again."
            onRetry={retryVehicles}
          />
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader className="gap-4 md:flex-row md:items-start md:justify-between">
        <div>
          <CardTitle>Vehicle directory</CardTitle>
          <CardDescription>
            Search active vehicles by registration, VIN, make, or model.
          </CardDescription>
        </div>
        <div className="flex w-full flex-col gap-2 sm:flex-row sm:flex-wrap md:max-w-2xl">
          <div className="relative w-full">
            <Input
              aria-label="Search vehicles"
              className="pr-8"
              onChange={(event) => { setSearchQuery(event.target.value); setPage(1); setLoading(true); }}
              placeholder="Search registration, VIN, make..."
              value={searchQuery}
            />
            {searchQuery ? (
              <button
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-sm text-muted-foreground hover:text-foreground"
                onClick={() => { setSearchQuery(''); setPage(1); setLoading(true); }}
                type="button"
              >
                ×
              </button>
            ) : null}
          </div>
          <select
            aria-label="Sort vehicles"
            className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm sm:w-44"
            onChange={(event) => { setSort(event.target.value as 'asc' | 'desc'); setPage(1); setLoading(true); }}
            value={sort}
          >
            <option value="asc">Make A–Z</option>
            <option value="desc">Make Z–A</option>
          </select>
          <Input
            aria-label="Filter vehicles by fuel type"
            className="w-full sm:w-40"
            onChange={(event) => { setFuel(event.target.value); setPage(1); setLoading(true); }}
            placeholder="Fuel type"
            value={fuel}
          />
        </div>
      </CardHeader>
      <CardContent>
        {actionError ? (
          <p role="alert" className="mb-4 text-sm text-destructive">
            {actionError}
          </p>
        ) : null}
        {viewState === 'empty' ? (
          <EmptyState
            action={hasFilters ? (
              <button className="rounded-md px-4 py-2 text-sm text-primary underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring" onClick={() => { setSearchQuery(''); setFuel(''); setPage(1); setLoading(true); }} type="button">
                Clear filters
              </button>
            ) : undefined}
            description={hasFilters
              ? 'No vehicles match these filters. Clear them to see all vehicles.'
              : 'No vehicles have been added to this workshop yet.'}
            title={hasFilters ? 'No matching vehicles' : 'No vehicles yet'}
          />
        ) : (
          <ResponsiveTable>
            <thead>
              <tr className={tableHeadClassName}>
                <th className={tableCellClassName}>Vehicle</th>
                <th className={tableCellClassName}>Registration</th>
                <th className={tableCellClassName}>VIN</th>
                <th className={tableCellClassName}>Fuel</th>
                <th className={tableCellClassName}>Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {vehicles.map((vehicle) => (
                <tr
                  className="cursor-pointer transition hover:bg-muted/40"
                  key={vehicle.id}
                  onClick={() =>
                    router.push(
                      `/${locale}/station/vehicles/${vehicle.id}` as Route,
                    )
                  }
                >
                  <td className={tableCellClassName}>
                    <div className="font-semibold text-foreground">
                      {vehicle.make} {vehicle.model}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {vehicle.year ?? 'Year unknown'} • {vehicle.transmission ?? 'Transmission unknown'}
                    </div>
                  </td>
                  <td className={`${tableCellClassName} font-mono text-sm`}>
                    {vehicle.registrationNumber ?? '—'}
                  </td>
                  <td
                    className={`${tableCellClassName} font-mono text-xs text-muted-foreground`}
                  >
                    {vehicle.vin ?? '—'}
                  </td>
                  <td className={`${tableCellClassName} text-muted-foreground`}>
                    {vehicle.fuelType ?? '—'}
                  </td>
                  <td className={tableCellClassName}>
                    <button
                      className="text-xs text-destructive hover:underline"
                      onClick={(event) => {
                        event.stopPropagation();
                        void handleDelete(vehicle.id);
                      }}
                      type="button"
                    >
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </ResponsiveTable>
        )}
        {viewState === 'ready' || page > 1 && viewState === 'empty' ? (
          <nav aria-label="Vehicle pages" className="mt-4 flex flex-wrap items-center justify-between gap-3 text-sm">
            <button className="rounded-md border px-3 py-2 disabled:opacity-50" disabled={page === 1 || loading} onClick={() => { setPage(page - 1); setLoading(true); }} type="button">Previous</button>
            <span>Page {page}</span>
            <button className="rounded-md border px-3 py-2 disabled:opacity-50" disabled={!hasMore || loading} onClick={() => { setPage(page + 1); setLoading(true); }} type="button">Next</button>
          </nav>
        ) : null}
      </CardContent>
    </Card>
  );
}

