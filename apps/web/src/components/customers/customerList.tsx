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
import { deleteCustomer, fetchCustomers } from '@/lib/apiClient';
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

  const loadCustomers = useCallback(async () => {
    try {
      const data = await fetchCustomers();
      setCustomers(data.customers);
      setLoadError(false);
    } catch {
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  const retryCustomers = async () => {
    setLoading(true);
    await loadCustomers();
  };

  useEffect(() => {
    let active = true;
    void fetchCustomers()
      .then((data) => {
        if (active) setCustomers(data.customers);
      })
      .catch(() => {
        if (active) setLoadError(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, []);

  const filteredCustomers = useMemo(() => {
    const search = query.trim().toLowerCase();

    if (!search) {
      return customers;
    }

    return customers.filter((customer) =>
      [
        getCustomerName(customer),
        customer.email,
        customer.phone,
        customer.status,
      ]
        .filter(Boolean)
        .some((value) => value?.toLowerCase().includes(search)),
    );
  }, [customers, query]);
  const viewState = resolveDirectoryState({
    loading,
    failed: loadError,
    itemCount: filteredCustomers.length,
  });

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
        <div className="w-full md:max-w-xs">
          <Input
            aria-label="Search customers"
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search name, email, phone..."
            value={query}
          />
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
            action={query ? (
              <button className="rounded-md px-4 py-2 text-sm text-primary underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring" onClick={() => setQuery('')} type="button">
                Clear search
              </button>
            ) : undefined}
            description={query
              ? 'No customer records match this search. Clear the search to see all customers.'
              : 'No customers have been added to this workshop yet.'}
            title={query ? 'No matching customers' : 'No customers yet'}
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
              {filteredCustomers.map((customer) => (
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
      </CardContent>
    </Card>
  );
}

