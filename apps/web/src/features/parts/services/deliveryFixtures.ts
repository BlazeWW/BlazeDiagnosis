import type { Delivery } from '@/types/deliveries';

export const demoTenantId = 'tenant-demo';
export const demoSupplierId = 'supplier-a';

export const demoDeliveries: Delivery[] = [
    {
        eta: '2026-11-17T09:00:00.000Z',
        events: [
            { actorRole: 'supplier', at: '2026-11-15T08:00:00.000Z', fromStatus: null, id: 'd1-evt-1', toStatus: 'awaiting_dispatch', type: 'created' },
            { actorRole: 'supplier', at: '2026-11-15T14:00:00.000Z', fromStatus: 'awaiting_dispatch', id: 'd1-evt-2', toStatus: 'dispatched', type:    'status_changed' },
            { actorRole: 'supplier', at: '2026-11-16T10:00:00.000Z', fromStatus: 'dispatched', id: 'd1-evt-3', note: 'Courier hub backlog.', toStatus: 'delayed', type: 'delay_reported' },
    ],
    id: 'd1',
    lines: [
        { lineId: 'd1-l1', partName: 'BMW filter kit', quantityOrdered: 4, quantityReceived: 0},
        { lineId: 'd2-l2', partName: 'Brake disc', quantityOrdered: 2, quantityReceived: 0 },
    ],
    orderRef: 'ORD-1043',
    status: 'in_transit', 
    supplierId: demoSupplierId,
    tenantId: demoTenantId,
    version: 3,
},
{
    eta: '2026-11-16T12:00:00.000Z',
    events: [
        { actorRole: 'supplier' , at: '2026-11-14T08:00:00.000Z', fromStatus: null, id: 'd3-evt-1' , toStatus: 'awaiting_dispatch', type: 'created' },
    ],
    id: 'd3',
    lines: [{ lineId: 'd3-l1' , partName: 'Polo service kit', quantityOrdered: 1, quantityReceived: 0 }],
    orderRef: 'ORD-1040',
    status: 'awaiting_dispatch',
    supplierId: demoSupplierId,
    tenantId: demoTenantId,
    version: 1,
    },
];