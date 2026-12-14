import type { ApiResponse } from '@/types/api';
import type { Customer } from '@/types/customers';
import type {
  EligibleStaffMember,
  JobCardRecord,
  JobWork,
  ServiceRequestRecord,
  StaffJobNote,
  StaffLabourEntry,
  WorkVisibility,
} from '@/types/jobCards';
import type { VehicleRecord, VehicleServiceHistory } from '@/types/vehicles';

type RequestOptions = RequestInit & {
  errorMessage?: string;
};

export async function requestJson<TData>(
  input: RequestInfo | URL,
  { errorMessage = 'API request failed.', ...init }: RequestOptions = {},
) {
  const response = await fetch(input, init);
  const payload = (await response.json()) as ApiResponse<TData>;

  if (!response.ok || !payload.success) {
    const message = payload.success ? errorMessage : payload.error.message;
    throw new Error(message);
  }

  return payload.data;
}

export async function fetchCustomers(query?: string) {
  const params = query ? `?q=${encodeURIComponent(query)}` : '';
  return requestJson<{ customers: Customer[] }>(`/api/customers${params}`, {
    errorMessage: 'Failed to fetch customers.',
  });
}

export async function fetchCustomerPage(
  query: string,
  page: number,
  sort: 'asc' | 'desc' = 'asc',
  contact: 'all' | 'email' | 'phone' = 'all',
) {
  const params = new URLSearchParams({ q: query, page: String(page), pageSize: '25', sort, contact });
  return requestJson<{ customers: Customer[]; hasMore: boolean }>(
    `/api/customers?${params.toString()}`,
    { errorMessage: 'Failed to fetch customers.' },
  );
}

export async function fetchCustomerById(customerId: string) {
  const data = await requestJson<{ customer: Customer }>(
    `/api/customers/${customerId}`,
    {
      errorMessage: 'Failed to fetch customer profile detail records.',
    },
  );

  return data.customer;
}

export async function fetchVehiclesForCustomer(customerId: string) {
  return requestJson<{ vehicles: unknown[] }>(
    `/api/vehicles/customer/${customerId}`,
    {
      errorMessage: 'Failed to fetch customer vehicles.',
    },
  );
}

export async function fetchCustomerIntakeHistory(customerId: string) {
  return requestJson<{ intakes: VehicleRecord[] }>(
    `/api/customer-intakes?customerId=${encodeURIComponent(customerId)}`,
    {
      errorMessage: 'Failed to fetch customer intake history.',
    },
  );
}

export async function createCustomerVehicleIntake(intakeData: unknown) {
  return requestJson<{ intake: unknown }>('/api/customer-intakes', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(intakeData),
    errorMessage: 'Failed to create new customer vehicle intake.',
  });
}

export async function createVehicle(vehicleData: unknown) {
  return requestJson<{ vehicle: unknown }>('/api/vehicles', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(vehicleData),
    errorMessage: 'Failed to create vehicle.',
  });
}

export async function createCustomer(customerData: unknown) {
  const data = await requestJson<{ customer: Customer }>(`/api/customers`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(customerData),
    errorMessage: 'Failed to create new customer profile.',
  });

  return data.customer;
}

// Form Submission: Update an existing customer profile record
export async function updateCustomer(
  customerId: string,
  customerData: unknown,
) {
  const data = await requestJson<{ customer: Customer }>(
    `/api/customers/${customerId}`,
    {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(customerData),
      errorMessage: 'Failed to update customer profile data.',
    },
  );

  return data.customer;
}

export async function updateVehicle(vehicleId: string, vehicleData: unknown) {
  return requestJson<{ vehicle: unknown }>(`/api/vehicles/${vehicleId}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(vehicleData),
    errorMessage: 'Failed to update vehicle.',
  });
}

export async function deleteCustomer(customerId: string) {
  return requestJson<{ id: string; message: string }>(
    `/api/customers/${customerId}`,
    {
      method: 'DELETE',
      errorMessage: 'Failed to delete customer.',
    },
  );
}

export async function deleteVehicle(vehicleId: string) {
  return requestJson<{ id: string; message: string }>(
    `/api/vehicles/${vehicleId}`,
    {
      method: 'DELETE',
      errorMessage: 'Failed to delete vehicle.',
    },
  );
}

export async function fetchVehicleServiceHistory(vehicleId: string) {
  return requestJson<{ history: VehicleServiceHistory }>(
    `/api/vehicles/${vehicleId}/history`,
    { errorMessage: 'Failed to fetch vehicle service history.' },
  );
}

//Job Cards
export async function fetchJobCards() {
  return requestJson<{ jobCards: JobCardRecord[] }>(`/api/job-cards`, {
    errorMessage: 'Failed to fetch job cards.',
  });
}

export async function fetchServiceRequests() {
  return requestJson<{ serviceRequests: ServiceRequestRecord[] }>(
    '/api/service-requests',
    { errorMessage: 'Failed to fetch service requests.' },
  );
}

export async function fetchEligibleStaff() {
  return requestJson<{ staff: EligibleStaffMember[] }>('/api/job-cards/staff', {
    errorMessage: 'Failed to load staff members.',
  });
}

export async function assignJobStaff(
  jobCardId: string,
  assignments: { mechanicId?: string | null; floorManagerId?: string | null },
) {
  return requestJson<{ jobCard: JobCardRecord }>(
    `/api/job-cards/${jobCardId}/staff`,
    {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(assignments),
      errorMessage: 'Failed to save assignment.',
    },
  );
}

export async function fetchJobWork(jobCardId: string) {
  return requestJson<{ work: JobWork }>(`/api/job-cards/${jobCardId}/work`, {
    errorMessage: 'Failed to load labour and notes.',
  });
}

export async function addLabourEntry(
  jobCardId: string,
  entry: {
    technicianId: string;
    startedAt: string;
    endedAt: string;
    note?: string;
    visibility: WorkVisibility;
  },
) {
  return requestJson<{ labourEntry: StaffLabourEntry }>(
    `/api/job-cards/${jobCardId}/labour`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(entry),
      errorMessage: 'Failed to log labour.',
    },
  );
}

export async function addJobNote(
  jobCardId: string,
  note: { body: string; visibility: WorkVisibility },
) {
  return requestJson<{ note: StaffJobNote }>(
    `/api/job-cards/${jobCardId}/notes`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(note),
      errorMessage: 'Failed to add note.',
    },
  );
}

