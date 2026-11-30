export  const deliveryStatuses = [
    'awaiting_dispatch',
    'dispatched',
    'in_transit',
    'delayed',
    'partially_delivered',
    'delivered',
    'failed_delivery',
    'cancelled',
] as const;

export type DeliveryStatus = (typeof deliveryStatuses)[number];

export type DeliveryActorRole = 'station' | 'supplier' ;

export type DeliveryActor = {
    role: DeliveryActorRole;
    supplierId?: string;
    tenantId: string;
};

export type DeliveryLine = {
    lineId: string;
    partName: string;
    quantityOrdered: number;
    quantityRecieved: number;
};

export type DeliveryEventType = 
    | 'created'
    | 'delay_reported'
    | 'receipt_recorded'
    | 'status-changed'

export type DeliveryEvent = {
    actorRole: DeliveryActorRole;
    at: string;
    fromStatus: DeliveryStatus | null;
    id: string; 
    note?: string;
    receipt?: { key: string; lines: { lineId: string; quantity: number }[] };
    toStatus: DeliveryStatus;
    type: DeliveryEventType;
};

export type Delivery = {
    eta: string | null;
    events: DeliveryEvent[];
    id: string;
    lines: DeliveryLine[];
    orderRef: string;
    status: DeliveryStatus;
    supplierId: string;
    tenantId: string;
    version: number;
};

export type ReceiptInput = {
    receiptKey: string;
    lines: { lineId: string; quantity: number }[];
    note?: string;
};

export type DeliveryAssessment = {
    daysLate: number;
    missing: boolean;
    overdue: boolean;
    receivedQuantity: number;
    orderedQuantity: number;
};
