
'use client';

import React, { useEffect, useState } from 'react';

interface ISupplier {
  id: string;
  name: string;
  email: string;
  phone: string;
  status: string;
  preferred: boolean;
}

interface SupplierForm {
  name: string;
  email: string;
  phone: string;
  status: string;
  preferred: boolean;
}

const initialForm: SupplierForm = {
  name: '',
  email: '',
  phone: '',
  status: 'active',
  preferred: false,
};

function getErrorMessage(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback;
}

export const SuppliersPanel: React.FC = () => {
  const [suppliers, setSuppliers] = useState<ISupplier[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorText, setErrorText] = useState<string | null>(null);
  const [isPending, setIsPending] = useState(false);
  const [form, setForm] = useState<SupplierForm>(initialForm);

  // Fetch supplier data without synchronously updating component state.
  const fetchSuppliers = async (): Promise<ISupplier[]> => {
    const response = await fetch('/api/suppliers');

    if (!response.ok) {
      throw new Error('Failed to retrieve supplier database records.');
    }

    const data: unknown = await response.json();

    if (
      typeof data !== 'object' ||
      data === null ||
      !('suppliers' in data) ||
      !Array.isArray(data.suppliers)
    ) {
      throw new Error('The suppliers API returned an invalid response.');
    }

    return data.suppliers as ISupplier[];
  };

  // Initial load.
  useEffect(() => {
    let cancelled = false;

    const loadInitialSuppliers = async () => {
      try {
        const supplierRecords = await fetchSuppliers();

        if (!cancelled) {
          setSuppliers(supplierRecords);
          setErrorText(null);
        }
      } catch (error: unknown) {
        if (!cancelled) {
          setErrorText(
            getErrorMessage(error, 'Error syncing vendor data.'),
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    void loadInitialSuppliers();

    return () => {
      cancelled = true;
    };
  }, []);

  // Refresh after a supplier is created.
  const loadSuppliers = async () => {
    setLoading(true);
    setErrorText(null);

    try {
      const supplierRecords = await fetchSuppliers();
      setSuppliers(supplierRecords);
    } catch (error: unknown) {
      setErrorText(
        getErrorMessage(error, 'Error syncing vendor data.'),
      );
    } finally {
      setLoading(false);
    }
  };

  const handleChange = (
    event: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>,
  ) => {
    const { name, value, type } = event.target;

    const finalValue =
      type === 'checkbox'
        ? (event.target as HTMLInputElement).checked
        : value;

    setForm((previousForm) => ({
      ...previousForm,
      [name]: finalValue,
    }));
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setIsPending(true);
    setErrorText(null);

    try {
      const response = await fetch('/api/suppliers', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(form),
      });

      if (!response.ok) {
        throw new Error('Server pipeline rejected supplier creation.');
      }

      setForm(initialForm);
      await loadSuppliers();
    } catch (error: unknown) {
      setErrorText(
        getErrorMessage(error, 'Failed to save vendor.'),
      );
    } finally {
      setIsPending(false);
    }
  };

  return (
    <div style={{ padding: '20px', fontFamily: 'sans-serif' }}>
      <h2
        style={{
          fontSize: '18px',
          fontWeight: 'bold',
          marginBottom: '14px',
        }}
      >
        Vendor & Supplier Profile Registry
      </h2>

      {errorText && (
        <div
          style={{
            backgroundColor: '#fee2e2',
            color: '#b17272',
            padding: '10px',
            borderRadius: '4px',
            marginBottom: '14px',
          }}
        >
          {errorText}
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        style={{
          display: 'grid',
          gap: '12px',
          background: '#f9fafb',
          padding: '16px',
          borderRadius: '6px',
          marginBottom: '20px',
        }}
      >
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            gap: '12px',
          }}
        >
          <input
            type="text"
            name="name"
            placeholder="Company Legal Name"
            required
            value={form.name}
            onChange={handleChange}
            style={{ padding: '8px', border: '1px solid #ccc', borderRadius: '4px' }}
          />

          <input
            type="email"
            name="email"
            placeholder="Contact Email Address"
            required
            value={form.email}
            onChange={handleChange}
            style={{ padding: '8px', border: '1px solid #ccc', borderRadius: '4px' }}
          />
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            gap: '12px',
            alignItems: 'center',
          }}
        >
          <input
            type="text"
            name="phone"
            placeholder="Support Hotline Phone"
            value={form.phone}
            onChange={handleChange}
            style={{ padding: '8px', border: '1px solid #ccc', borderRadius: '4px' }}
          />

          <label
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              fontSize: '14px',
            }}
          >
            <input
              type="checkbox"
              name="preferred"
              checked={form.preferred}
              onChange={handleChange}
            />
            Mark as Preferred Vendor
          </label>
        </div>

        <button
          type="submit"
          disabled={isPending}
          style={{
            padding: '10px',
            background: '#2563eb',
            color: '#fff',
            border: 'none',
            borderRadius: '4px',
            cursor: 'pointer',
            fontWeight: 'bold',
          }}
        >
          {isPending ? 'Processing...' : 'Register Corporate Vendor'}
        </button>
      </form>

      <h3
        style={{
          fontSize: '14px',
          fontWeight: '600',
          marginBottom: '8px',
        }}
      >
        Active System Suppliers
      </h3>

      {loading ? (
        <p>Loading database registry...</p>
      ) : (
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr
              style={{
                background: '#f3f4f6',
                borderBottom: '1px solid #ddd',
              }}
            >
              <th style={{ padding: '8px', textAlign: 'left' }}>Company Name</th>
              <th style={{ padding: '8px', textAlign: 'left' }}>Email</th>
              <th style={{ padding: '8px', textAlign: 'left' }}>Phone</th>
              <th style={{ padding: '8px', textAlign: 'left' }}>Status</th>
            </tr>
          </thead>

          <tbody>
            {suppliers.map((supplier) => (
              <tr
                key={supplier.id}
                style={{ borderBottom: '1px solid #eee' }}
              >
                <td
                  style={{
                    padding: '8px',
                    fontWeight: supplier.preferred ? 'bold' : 'normal',
                  }}
                >
                  {supplier.name} {supplier.preferred && '⭐'}
                </td>

                <td style={{ padding: '8px' }}>
                  {supplier.email || '-'}
                </td>

                <td style={{ padding: '8px' }}>
                  {supplier.phone || '-'}
                </td>

                <td style={{ padding: '8px' }}>
                  {supplier.status}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
};

