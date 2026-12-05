export type PartsRequestStatus =
  | 'draft'
  | 'sent'
  | 'response_received'
  | 'accepted'
  | 'expired'
  | 'cancelled';

const allowed: Record<PartsRequestStatus, PartsRequestStatus[]> = {
  draft: ['sent', 'cancelled'],
  sent: ['response_received', 'expired', 'cancelled'],
  response_received: ['accepted', 'cancelled'],
  accepted: [],
  expired: [],
  cancelled: [],
};

export function canMove(from: PartsRequestStatus, to: PartsRequestStatus) {
  return allowed[from]?.includes(to) ?? false;
}