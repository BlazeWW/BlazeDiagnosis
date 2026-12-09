'use client';

import type { Route } from 'next';
import { useParams, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';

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
import { deleteCustomer, fetchCustomerPage } from '@/lib/apiClient';
import type { Customer } from '@/types/customers';

function getCustomerName(customer: Customer) {
  const name = `${customer.firstName ?? ''} ${customer.lastName ?? ''}`.trim();
  return name || 'Unnamed customer';
}

export function CustomerList() {
  const params = useParams<{ locale?: string }>();
  const router = useRouter();
  const locale = params.locale ?? 'en';

  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loadError, setLoadError] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<'asc' | 'desc'>('asc');
  const [contact, setContact] = useState<'all' | 'email' | 'phone'>('all');
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [retryKey, setRetryKey] = useState(0);

  const handleDelete = async (id: string) => {
    if (!confirm('Archive this customer?')) return;

    setActionError(null);
    try {
      await deleteCustomer(id);
      setCustomers((current) => current.filter((customer) => customer.id !== id));
    } catch (deleteError) {
      void deleteError;
      setActionError('Unable to archive the customer. Please try again.');
    }
  };

  const retryCustomers = () => {
    setLoading(true);
    setRetryKey((current) => current + 1);
  };

  useEffect(() => {
    let active = true;
    const timer = setTimeout(() => {
      void fetchCustomerPage(query.trim(), page, sort, contact)
        .then((data) => {
          if (!active) return;
          setCustomers(data.customers);
          setHasMore(data.hasMore);
          setLoadError(false);
        })
        .catch(() => { if (active) setLoadError(true); })
        .finally(() => { if (active) setLoading(false); });
    }, query ? 250 : 0);
    return () => { active = false; clearTimeout(timer); };
  }, [query, page, retryKey, sort, contact]);
  const viewState = resolveDirectoryState({
    loading,
    failed: loadError,
    itemCount: customers.length,
  });
  const hasFilters = Boolean(query.trim()) || contact !== 'all';

  return (
    <Card>
      <CardHeader className="gap-4 md:flex-row md:items-start md:justify-between">
        <div>
          <CardTitle>Customer directory</CardTitle>
          <CardDescription>
            Search tenant customers and verify contact details before opening a
            service request.
          </CardDescription>
        </div>
        <div className="flex w-full flex-col gap-2 sm:flex-row sm:flex-wrap md:max-w-2xl">
          <Input
            aria-label="Search customers"
            onChange={(event) => {
              setQuery(event.target.value);
              setPage(1);
              setLoading(true);
            }}
            placeholder="Search name, email, phone..."
            value={query}
          />
          <select
            aria-label="Sort customers"
            className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm sm:w-44"
            onChange={(event) => { setSort(event.target.value as 'asc' | 'desc'); setPage(1); setLoading(true); }}
            value={sort}
          >
            <option value="asc">Name A–Z</option>
            <option value="desc">Name Z–A</option>
          </select>
          <select
            aria-label="Filter customers by contact"
            className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm sm:w-44"
            onChange={(event) => { setContact(event.target.value as 'all' | 'email' | 'phone'); setPage(1); setLoading(true); }}
            value={contact}
          >
            <option value="all">All contacts</option>
            <option value="email">Has email</option>
            <option value="phone">Has phone</option>
          </select>
        </div>
      </CardHeader>
      <CardContent>
        {viewState === 'loading' ? <LoadingState message="Loading customer directory..." /> : null}

        {actionError ? (
          <div role="alert" className="mb-4 rounded-lg border border-destructive/20 bg-destructive/10 p-3 text-sm text-destructive">
            {actionError}
          </div>
        ) : null}

        {viewState === 'error' ? (
          <ErrorState
            message="We couldn't load the customer directory. Please try again."
            onRetry={retryCustomers}
          />
        ) : null}

        {viewState === 'empty' ? (
          <EmptyState
            action={hasFilters ? (
              <button className="rounded-md px-4 py-2 text-sm text-primary underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring" onClick={() => { setQuery(''); setContact('all'); setPage(1); setLoading(true); }} type="button">
                Clear filters
              </button>
            ) : undefined}
            description={hasFilters
              ? 'No customer records match these filters. Clear them to see all customers.'
              : 'No customers have been added to this workshop yet.'}
            title={hasFilters ? 'No matching customers' : 'No customers yet'}
          />
        ) : null}

        {viewState === 'ready' ? (
          <ResponsiveTable>
            <thead>
              <tr className={tableHeadClassName}>
                <th className={tableCellClassName}>Name</th>
                <th className={tableCellClassName}>Email</th>
                <th className={tableCellClassName}>Phone</th>
                <th className={tableCellClassName}>Status</th>
                <th className={tableCellClassName}>Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {customers.map((customer) => (
                <tr
                  className="cursor-pointer transition hover:bg-muted/40"
                  key={customer.id}
                  onClick={() =>
                    router.push(
                      `/${locale}/station/customers/${customer.id}` as Route,
                    )
                  }
                >
                  <td
                    className={`${tableCellClassName} font-semibold text-foreground`}
                  >
                    {getCustomerName(customer)}
                  </td>
                  <td className={`${tableCellClassName} text-muted-foreground`}>
                    {customer.email ?? '—'}
                  </td>
                  <td className={`${tableCellClassName} text-muted-foreground`}>
                    {customer.phone ?? '—'}
                  </td>
                  <td className={tableCellClassName}>
                    <StatusBadge
                      tone={
                        (customer.status ?? 'Active') === 'Pending'
                          ? 'warning'
                          : 'success'
                      }
                    >
                      {customer.status ?? 'Active'}
                    </StatusBadge>
                  </td>
                  <td className={tableCellClassName}>
                    <button
                      className="text-xs text-destructive hover:underline"
                      onClick={(event) => {
                        event.stopPropagation();
                        void handleDelete(customer.id);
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
        ) : null}
        {viewState === 'ready' || page > 1 && viewState === 'empty' ? (
          <nav aria-label="Customer pages" className="mt-4 flex flex-wrap items-center justify-between gap-3 text-sm">
            <button className="rounded-md border px-3 py-2 disabled:opacity-50" disabled={page === 1 || loading} onClick={() => { setPage(page - 1); setLoading(true); }} type="button">Previous</button>
            <span>Page {page}</span>
            <button className="rounded-md border px-3 py-2 disabled:opacity-50" disabled={!hasMore || loading} onClick={() => { setPage(page + 1); setLoading(true); }} type="button">Next</button>
          </nav>
        ) : null}
      </CardContent>
    </Card>
  );
}

