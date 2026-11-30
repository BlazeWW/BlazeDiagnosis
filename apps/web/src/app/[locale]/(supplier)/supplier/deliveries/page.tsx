import { AppShell } from '@/components/common/appShell';
import { FeatureMetricGrid } from '@/components/common/featureDashboard';
import {DeliveryTimelineCard } from '@/features/parts/components/deliveryTimelineCard';
import {
  createDeliveryService,
  createInMemoryDeliveryRepository,
} from '@/features/parts/services/deliveryService';
import {
  demoDeliveries,
  demoSupplierId,
  demoTenantId,
} from '@/features/parts/services/deliveryFixtures';
import { assessDelivery } from '@/features/parts/services/deliveryTracking';

export default async function SupplierDeliveriesPage() {
  const service = createDeliveryService(createInMemoryDeliveryRepository(demoDeliveries));
  const now = new Date();
  const deliveries = await service.list({
    role: 'supplier',
    supplierId: demoSupplierId,
    tenantId: demoTenantId,
  });
  const assessments = deliveries.map((delivery) => assessDelivery(delivery, now));
  const count = (predicate: (index:number) => boolean) =>
    String(assessments.filter((_, index) => predicate(index)).length);

  return (
    <AppShell
      description = "Delivery milestones, delay reasons and station receipts confirmation."
      surface = "supplier"
      title = "Supplier Deliveries"
    >
      <FeatureMetricGrid
        items = {[
          { description: 'Dispatched or on the road', label: 'In transit', value: count((i) => ['dispatched', 'in_transit'].includes(deliveries[i].status))},
          { description: 'Past ETA or reported late' , label: 'Delayed' , value: count((i) => assessments[i].overdue) },
          { description: 'Never dispatched, past ETA' , label: 'Missing', value: count((i) => assessments[i].missing) },
          { description: 'Station confirmed in full' , label: 'Received' , value: count((i) => deliveries[i].status === 'delivered') },
        ]}
      />

      <div className = "grid gap-4 lg:grid-cols-2">
        {deliveries.map((delivery) => (
          <DeliveryTimelineCard delivery = {delivery} key = {delivery.id} now = {now} />
        ))}
      </div>
    </AppShell>
  );
}
    
    


