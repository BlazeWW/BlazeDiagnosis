
'use client';

import { useEffect, useState, type FormEvent } from 'react';

import { AppShell } from '@/components/common/appShell';
import { StatusBadge } from '@/components/common/statusBadge';
import {
  ResponsiveTable,
  tableCellClassName,
  tableHeadClassName,
} from '@/components/data-display';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

interface AuditLogRecord {
  id: string;
  tenantId: string | null;
  actorUserId: string | null;
  action: string;
  entityType: string;
  entityId: string | null;
  createdAt: string;
}

interface AuditLogPagination {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

interface AuditLogApiResponse {
  success: boolean;
  data?: {
    logs: AuditLogRecord[];
    pagination: AuditLogPagination;
  };
  error?: {
    message?: string;
  };
}

interface AuditFilters {
  action: string;
  entityType: string;
  from: string;
  to: string;
}

const initialFilters: AuditFilters = {
  action: '',
  entityType: '',
  from: '',
  to: '',
};

const initialPagination: AuditLogPagination = {
  page: 1,
  pageSize: 20,
  total: 0,
  totalPages: 0,
};

export default function AuditLogsPage() {
  const [filters, setFilters] = useState<AuditFilters>(initialFilters);
  const [appliedFilters, setAppliedFilters] =
    useState<AuditFilters>(initialFilters);

  const [logs, setLogs] = useState<AuditLogRecord[]>([]);
  const [pagination, setPagination] =
    useState<AuditLogPagination>(initialPagination);

  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();

    async function fetchAuditLogs() {
      setLoading(true);
      setError(null);

      try {
        const params = new URLSearchParams();

        if (appliedFilters.action) {
          params.set('action', appliedFilters.action);
        }

        if (appliedFilters.entityType) {
          params.set('entityType', appliedFilters.entityType);
        }

        if (appliedFilters.from) {
          params.set(
            'from',
            new Date(`${appliedFilters.from}T00:00:00.000Z`).toISOString(),
          );
        }

        if (appliedFilters.to) {
          params.set(
            'to',
            new Date(`${appliedFilters.to}T23:59:59.999Z`).toISOString(),
          );
        }

        params.set('page', String(page));
        params.set('pageSize', String(initialPagination.pageSize));

        const response = await fetch(
          `/api/audit-logs?${params.toString()}`,
          {
            method: 'GET',
            credentials: 'same-origin',
            headers: {
              Accept: 'application/json',
            },
            signal: controller.signal,
          },
        );

        const result =
          (await response.json()) as AuditLogApiResponse;

        if (!response.ok || !result.success || !result.data) {
          throw new Error(
            result.error?.message ??
              'Unable to load audit logs. Please try again.',
          );
        }

        setLogs(result.data.logs);
        setPagination(result.data.pagination);
      } catch (fetchError) {
        if (
          fetchError instanceof Error &&
          fetchError.name === 'AbortError'
        ) {
          return;
        }

        setLogs([]);
        setPagination(initialPagination);

        setError(
          fetchError instanceof Error
            ? fetchError.message
            : 'An unexpected error occurred while loading audit logs.',
        );
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    void fetchAuditLogs();

    return () => {
      controller.abort();
    };
  }, [appliedFilters, page]);

  function handleFilterChange(
    field: keyof AuditFilters,
    value: string,
  ) {
    setFilters((current) => ({
      ...current,
      [field]: value,
    }));
  }

  function handleApplyFilters(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (
      filters.from &&
      filters.to &&
      filters.from > filters.to
    ) {
      setError('The start date must not be after the end date.');
      return;
    }

    setPage(1);
    setAppliedFilters({ ...filters });
  }

  function handleClearFilters() {
    setFilters(initialFilters);
    setAppliedFilters(initialFilters);
    setPage(1);
  }

  function handlePreviousPage() {
    setPage((current) => Math.max(1, current - 1));
  }

  function handleNextPage() {
    setPage((current) =>
      Math.min(pagination.totalPages, current + 1),
    );
  }

  return (
    <AppShell
      description="Track important tenant, workflow, quote, invoice, supplier, and platform events."
      surface="platform"
      title="Audit logs"
    >
      <Card>
        <CardHeader>
          <CardTitle>Audit event search</CardTitle>
          <CardDescription>
            Search audit events using action, entity type and date range.
            Results are restricted by your server-verified permissions.
          </CardDescription>
        </CardHeader>

        <CardContent>
          <form
            className="mb-6 grid gap-4 rounded-xl border border-border bg-muted/40 p-4 md:grid-cols-2 xl:grid-cols-5 xl:items-end"
            onSubmit={handleApplyFilters}
          >
            <div className="grid gap-2">
              <Label htmlFor="action">Filter by action</Label>
              <Input
                id="action"
                placeholder="e.g. quote.approved"
                value={filters.action}
                onChange={(event) =>
                  handleFilterChange('action', event.target.value)
                }
              />
            </div>

            <div className="grid gap-2">
              <Label htmlFor="entityType">Filter by entity</Label>
              <Input
                id="entityType"
                placeholder="e.g. quote, invoice, job_card"
                value={filters.entityType}
                onChange={(event) =>
                  handleFilterChange('entityType', event.target.value)
                }
              />
            </div>

            <div className="grid gap-2">
              <Label htmlFor="from">From date</Label>
              <Input
                id="from"
                type="date"
                value={filters.from}
                onChange={(event) =>
                  handleFilterChange('from', event.target.value)
                }
              />
            </div>

            <div className="grid gap-2">
              <Label htmlFor="to">To date</Label>
              <Input
                id="to"
                type="date"
                value={filters.to}
                onChange={(event) =>
                  handleFilterChange('to', event.target.value)
                }
              />
            </div>

            <div className="flex flex-wrap gap-2">
              <Button type="submit" disabled={loading}>
                Apply filters
              </Button>

              <Button
                type="button"
                variant="outline"
                onClick={handleClearFilters}
                disabled={loading}
              >
                Clear
              </Button>
            </div>
          </form>

          {error && (
            <div
              className="mb-4 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"
              role="alert"
            >
              {error}
            </div>
          )}

          <ResponsiveTable>
            <thead>
              <tr className={tableHeadClassName}>
                <th className={tableCellClassName}>Timestamp</th>
                <th className={tableCellClassName}>Action</th>
                <th className={tableCellClassName}>Target</th>
                <th className={tableCellClassName}>Actor</th>
                <th className={tableCellClassName}>Tenant</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-border">
              {loading && (
                <tr>
                  <td
                    className={tableCellClassName}
                    colSpan={5}
                  >
                    Loading audit records...
                  </td>
                </tr>
              )}

              {!loading && !error && logs.length === 0 && (
                <tr>
                  <td
                    className={`${tableCellClassName} text-center text-muted-foreground`}
                    colSpan={5}
                  >
                    No audit records found for the selected filters.
                  </td>
                </tr>
              )}

              {!loading &&
                logs.map((log) => (
                  <tr
                    className="transition hover:bg-muted/40"
                    key={log.id}
                  >
                    <td
                      className={`${tableCellClassName} whitespace-nowrap text-xs text-muted-foreground`}
                    >
                      {new Date(log.createdAt).toLocaleString()}
                    </td>

                    <td className={tableCellClassName}>
                      <StatusBadge tone="success">
                        {log.action}
                      </StatusBadge>
                    </td>

                    <td className={tableCellClassName}>
                      <div className="text-sm font-semibold text-foreground">
                        {log.entityType}
                      </div>

                      <div className="mt-0.5 font-mono text-xs text-muted-foreground">
                        {log.entityId ?? 'N/A'}
                      </div>
                    </td>

                    <td
                      className={`${tableCellClassName} font-mono text-xs text-muted-foreground`}
                    >
                      {log.actorUserId ?? 'System'}
                    </td>

                    <td
                      className={`${tableCellClassName} font-mono text-xs text-muted-foreground`}
                    >
                      {log.tenantId ?? 'Global'}
                    </td>
                  </tr>
                ))}
            </tbody>
          </ResponsiveTable>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-muted-foreground">
              {pagination.total} total record(s)
              {' · '}
              Page {page} of {Math.max(pagination.totalPages, 1)}
            </p>

            <div className="flex gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={handlePreviousPage}
                disabled={loading || page <= 1}
              >
                Previous
              </Button>

              <Button
                type="button"
                variant="outline"
                onClick={handleNextPage}
                disabled={
                  loading ||
                  pagination.totalPages === 0 ||
                  page >= pagination.totalPages
                }
              >
                Next
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
    </AppShell>
  );
}
