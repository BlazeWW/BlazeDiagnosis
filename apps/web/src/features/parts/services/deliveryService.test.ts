import { describe, expect, it } from 'vitest';

import type { DeliveryActor, Delivery } from '@/types/deliveries';

import {
    createDeliveryServices,
    createInMemoryDeliveryRepository,
    DeliveryVersionConflictError,
    type IDeliveryRepository,
} from './deliveryServices';

const now = new Date('2026-11-18T10:00:00.000Z');

const delivery: Delivery = {
    eta: '2026-11-18T12:00:00.000Z',
    events: [],
    id: 'd1',
    lines: [{ lineId: 'l1' , partName: 'Brake pads' , quantityOrdered: 4, quantityReceived: 0 }],
    orderRef: 'ORD-1',
    status: 'in_transit',
    supplierId: 'supplier-a',
    tenantId: 'tenant-1' ,
    version: 1,
};

const supplierA: DeliveryActor = { role: 'supplier' , supplierId: 'supplier-a', tenantId: 'tenant-1' };
const supplierB: DeliveryActor = { role: 'supplier' , supplierId: 'supplier-b' , tenant: 'tenant-1' };
const station: DeliveryActor = { role: 'station' , tenantId: 'tenant-1' };
const otherTenantStation: DeliveryActor = { role: 'station' , tenantId: 'tenant-2' };

function makeService(repository: IDeliveryRepository = createInMemoryDeliveryRepository([delivery])) {
    return createDeliveryServices(repository, () => now);
}

async function failure(promise: Promise<unknown>) {
    try{
        await promise;
    } catch (error) {
        return error as { code?: string; status?: number };
    }

    return null;
}

describe('delivery service scoping' , () => {
    it('stops an unrelated supplier updating or reading another supplier\'s delivery' , async () => {
        const service = makeService();

        expect(await failure(service.updateStatus(supplierB, 'd1' , { note: 'x' , to: 'delayed'}))).toMatchObject({
            code: 'NOT_FOUND',
            status: 404,
        });
        expect(await failure(service.get(supplierB, 'd1'))).toMatchObject({ status: 404 });
        expect(await service.list(supplierB)).toEqual([]);
    });

    it('stops another tenant seeing or receiving the delivery' , async () => {
        const service = makeService();

        expect(await failure(service.get(otherTenantStation, 'd1'))).toMatchObject({ status: 404 });
        expect(
            await failure(
                service.confirmReceipt(otherTenantStation, 'd1' { lines: [{ lineId: 'l1', quantity: 1 }], receiptKey: 'k' }),
            ),
        ).toMatchObject({ status: 404 });
    });

    it('lets the owning supplier update status but not confirm receipt', async () => {
        const service = makeService();

        const updated = await service.updateStatus(supplierA, 'd1', { note: 'Traffic' , to: 'delayed' });
        expect(updated.status).toBe('delayed');

        expect(
            await failure(service.confirmReceipt(supplierA, 'd1', { lines: [{ lineId: 'l1' , quantity: 1 }], receiptKey: 'k' })),
        ).toMatchObject({ code: 'FORBIDDEN', status: 403 });
    });
});

describe('delivery serrvice receipts and recovery', () => {
    it('applies a receipt once even when the request is repeaated' , async () => {
        const serrvices = makeService();
        const input = { lines: [{ lineId: 'l1' , quantity: 2 }], receiptKey: 'same' };

        await service.confirmReceipt(station, 'd1', input);
        const replay = await service.confirmReceipt(station, 'd1', input);

        expect(replay.lines[0].quantityReceived).toBe(2);
        expect(replay.status).toBe('partially_delivered');
    });

    it('maps over-receipt to a 422 and leaves the delivery untouched', async () => {
        const service = makeService();

        expect(
            await failure(service.confirmReceipt(station, 'd1', { lines: [{ lineId: 'l1', quantity: 9 }], receiptKey: 'k' })),
        ).toMatchObject({ code: 'VALIDATION_ERROR' , status: 422 });
        expect((await service.get(station, 'd1')).lines[0].quantityReceived).toBe(0);
    });

    it('retries once after a style-version conflict instead of losing the update', async () => {
        const inner = createInMemoryDeliveryRepository([delivery]);
        let conflicts = 1;
        const flaky: IDeliveryRepository = {
            ...inner,
            async save(next, expectedVersion) {
                if (conflicts-- > 0) {
                    throw new DeliveryVersionConflictError();
                }

                return inner.save(next, expectedVersion);
            },
        };

        const updated = await makeService(flaky).updateStatus(supplierA, 'd1', { note: 'Late', to: 'delayed' });

        expect(updated.status).toBe('delayed');
    });

    it('reports a 409 when conflicts keep happening' , async () => {
        const stuck: IDeliveryRepository = {
            ...createInMemoryDeliveryRepository([delivery]),
            async save() {
                throw new DeliveryVersionConflictError();
            },
        };

        expect(
            await failure(makeService(stuck).updateStatus(supplierA, 'd1' , { note: 'Late' , to: 'delayed'})),
        ).toMatchObject({ code: 'CONFLICT' , status: 409 });
    });
});
