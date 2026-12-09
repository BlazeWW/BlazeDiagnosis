'use client';

import type { Route } from 'next';
import { useParams, useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useState } from 'react';

import { StatusBadge } from '@/components/common/statusBadge';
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
import type { VehicleRecord } from '@/types/vehicles';

const statusTone: Record<
  VehicleRecord['status'],
  'neutral' | 'success' | 'warning'
> = {
  Completed: 'success',
  'In service': 'neutral',
  Pending: 'warning',
};

export function VehicleList() {
  const params = useParams<{ locale?: string }>();
  const router = useRouter();
  const locale = params.locale ?? 'en';

  const [loadError, setLoadError] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [vehicles, setVehicles] = useState<VehicleRecord[]>([]);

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

  const loadVehicles = useCallback(async () => {
    try {
      const data = await requestJson<{ vehicles: VehicleRecord[] }>(
        '/api/vehicles',
        { errorMessage: 'Failed to load vehicles.' },
      );
      setVehicles(data.vehicles);
      setLoadError(false);
    } catch {
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  const retryVehicles = async () => {
    setLoading(true);
    await loadVehicles();
  };

  useEffect(() => {
    let active = true;
    void requestJson<{ vehicles: VehicleRecord[] }>(
      '/api/vehicles',
      { errorMessage: 'Failed to load vehicles.' },
    )
      .then((data) => {
        if (active) setVehicles(data.vehicles);
      })
      .catch(() => {
        if (active) setLoadError(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, []);

  const filteredVehicles = useMemo(() => {
    const query = searchQuery.toLowerCase().trim();

    if (!query) {
      return vehicles;
    }

    return vehicles.filter((vehicle) =>
      [
        vehicle.registration,
        vehicle.vin,
        vehicle.make,
        vehicle.model,
        vehicle.variant,
        vehicle.fuel,
        vehicle.transmission,
        vehicle.year,
        vehicle.status,
      ].some((value) => String(value ?? '').toLowerCase().includes(query)),
    );
  }, [searchQuery, vehicles]);
  const viewState = resolveDirectoryState({
    loading,
    failed: loadError,
    itemCount: filteredVehicles.length,
  });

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
            Search active vehicles by registration, VIN, make, model, fuel type,
            or status.
          </CardDescription>
        </div>
        <div className="relative w-full md:max-w-sm">
          <Input
            aria-label="Search vehicles"
            className="pr-8"
            onChange={(event) => setSearchQuery(event.target.value)}
            placeholder="Search registration, VIN, make..."
            value={searchQuery}
          />
          {searchQuery ? (
            <button
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-sm text-muted-foreground hover:text-foreground"
              onClick={() => setSearchQuery('')}
              type="button"
            >
              ×
            </button>
          ) : null}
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
            action={searchQuery ? (
              <button className="rounded-md px-4 py-2 text-sm text-primary underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring" onClick={() => setSearchQuery('')} type="button">
                Clear search
              </button>
            ) : undefined}
            description={searchQuery
              ? 'No vehicles match this search. Clear the search to see all vehicles.'
              : 'No vehicles have been added to this workshop yet.'}
            title={searchQuery ? 'No matching vehicles' : 'No vehicles yet'}
          />
        ) : (
          <ResponsiveTable>
            <thead>
              <tr className={tableHeadClassName}>
                <th className={tableCellClassName}>Vehicle</th>
                <th className={tableCellClassName}>Registration</th>
                <th className={tableCellClassName}>VIN</th>
                <th className={tableCellClassName}>Fuel</th>
                <th className={tableCellClassName}>Status</th>
                <th className={tableCellClassName}>Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {filteredVehicles.map((vehicle) => (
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
                      {vehicle.variant} • {vehicle.year} •{' '}
                      {vehicle.transmission}
                    </div>
                  </td>
                  <td className={`${tableCellClassName} font-mono text-sm`}>
                    {vehicle.registration}
                  </td>
                  <td
                    className={`${tableCellClassName} font-mono text-xs text-muted-foreground`}
                  >
                    {vehicle.vin}
                  </td>
                  <td className={`${tableCellClassName} text-muted-foreground`}>
                    {vehicle.fuel}
                  </td>
                  <td className={tableCellClassName}>
                    <StatusBadge tone={statusTone[vehicle.status]}>
                      {vehicle.status}
                    </StatusBadge>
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
      </CardContent>
    </Card>
  );
}

