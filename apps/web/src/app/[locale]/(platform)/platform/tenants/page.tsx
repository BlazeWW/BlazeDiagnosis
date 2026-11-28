import { AppShell } from '@/components/common/appShell';
import { listTenants } from '@/features/tenants/services/tenantService';
import { TenantCreateForm } from '@/features/tenants/components/tenantCreateForm';

export default async function PlatformTenantsPage() {
  const tenants = await listTenants();

  return (
    <AppShell
      description="Manage tenant onboarding, activation and suspension."
      surface="platform"
      title="Tenants"
    >
      <TenantCreateForm />
      <div className="space-y-4">
        <h2 className="text-lg font-semibold">Tenant directory</h2>

        {tenants.length === 0 ? (
          <p>No tenants have been created yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr>
                  <th className="p-2">Name</th>
                  <th className="p-2">Slug</th>
                  <th className="p-2">Status</th>
                  <th className="p-2">Created</th>
                </tr>
              </thead>

              <tbody>
                {tenants.map((tenant) => (
                  <tr key={tenant.id}>
                    <td className="p-2">{tenant.name}</td>
                    <td className="p-2">{tenant.slug}</td>
                    <td className="p-2">{tenant.status}</td>
                    <td className="p-2">
                      {tenant.createdAt.toLocaleDateString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </AppShell>
  );
}