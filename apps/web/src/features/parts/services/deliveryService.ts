import { ApiRequestError } from '@/lib/api/response';
import type { 
    Delivery,
    DeliveryActor,
    DeliveryStatus,
    ReceiptInput,
} from '@/types/deliveries;';

import { 
    changeStatus,
    DeliveryRuleError,
    recordReceipt,
} from './deliveryTracking';

export class DeliveryVersionConflictError extends Error {
    constuctor() {
        super('Delivery was changed by someone else. ');
        this.name = 'DeliveryVersionConflictError';
    }
}

export interface IDeliveryRepository {
    findById(id: string): Promise<Delivery | null>;
    list(): Promise<Delivery[]>;
    save(delivery: Delivery, expectedVersion: number): Promise<Delivery>;
}

export function createInMemoryDeliveryRepository(
    seed: Delivery[] = [],
): IDeliveryRepository {
    const store = new Map(seed.map((delivery) => [delivery.id, delivery]));

    return {
        async findById(id) {
            return store.get(id) ?? null;
        },
        async list() {
            return [...store.values()];
        },
        async save(delivery, expectedVersion) {
            const current = store.get(delivery.id);

            if (!current || current.version !== expectedVersion) {
                throw new DeliveryVersionConflictError();
            }

            store.set(delivery.id, delivery);
            return delivery;
        },
    };
}

const maxSaveAttempts = 3;

function visibleTo(actor: DeliveryActor, delivery: Delivery) {
    if (delivery.tenantId !== actor.tenantId) {
        return false;
    }

    return actor.role === 'station' || delivery.supplierId === actor.supplierId;
}

function toApiError(error: unknown): never {
    if (error instanceof DeliveryRuleError) {
        const status = error.code === 'ROLE_NOT_ALLOWED' ? 403 : 422;
        throw new ApiRequestError(
            status === 403 ? 'FORBIDDEN' : 'VALIDATION_ERROR',
            status,
            error.message,
        );
    }
        if (error instanceof DeliveryVersionConflictError) {
            throw new ApiRequestError('CONFLICT', 409, error.message);
    }

    throw error;
}

export function createDeliveryServices(
    repository: IDeliveryRepository,
    clock: () => Date = () => new Date(),
) {
    async function load(actor: DeliveryActor, id: string) {
        const delivery = await repository.findById(id);

        if (!delivery || !visibleTo(actor, delivery)) {
            throw new ApiRequestError('NOT_FOUND', 404, 'Delivery not found');
        }
        return delivery;
    }

    async function mutate(
        actor: DeliveryActor,
        id: string,
        apply: (delivery: Delivery) => { delivery: Delivery; duplicate?: boolean },
    ) {
        for (let attempt = 1; ; attempt +=1) {
            const current = await load(actor, id);

            try { 
                const result = apply(current);

                if (result.duplicate) {
                    return result.delivery;
                }

                return await repository.save(result.delivery, current.version);
            } catch (error) {
                if (
                    error instanceof DeliveryVersionConflictError &&
                    attempt < maxSaveAttempts
                ) {
                    continue;
                }
                
                toApiError(error);
            }
        }
    }

        return {
        async confirmReceipt(actor: DeliveryActor, id: string, input: ReceiptInput) {
            if (actor.role !== 'station') {
                throw new ApiRequestError(
                    'FORBIDDEN',
                    403,
                    'Only station staff can confirm receipt.'
                );
            }

            return mutate(actor, id, (delivery) =>
            recordReceipt(delivery, input, clock()),
            );
        },

        async get(actor: DeliveryActor, id: string){
            return load(actor, id);
        },

        async list(actor: DeliveryActor) {
            const all = await repository.list();
            return all.filter((delivery) => visibleTo(actor, delivery));
        },

        async updateStatus(
            actor: DeliveryActor, 
            id: string, 
            input: { eta?: string; note?: string; to: DeliveryStatus},
        ) {
            return mutate(actor, id, (delivery) => ({
                delivery: changeStatus(
                { ...input, actorRole: actor.role },
                clock(),
                ),
            }));
        },
    };
}