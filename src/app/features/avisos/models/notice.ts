export type NotificationStatus = 'pending' | 'sent' | 'failed' | 'uncertain' | 'cancelled';

/** E-mail notice from the Notification Service (RF-05). */
export interface Notification {
  id: string;
  referenceType: string;
  referenceId: string | null;
  notificationType: string;
  recipientName: string | null;
  recipient: string;
  subject: string;
  body: string;
  status: NotificationStatus;
  attempts: number;
  lastError: string | null;
  sentAt: string | null;
  cancellationReason: string | null;
  version: number;
  createdAt: string;
  updatedAt: string;
  /** Only in GET /v1/notifications/{id}. */
  deliveries?: Delivery[];
}

export interface Delivery {
  id: string;
  attempt: number;
  status: string;
  provider: string;
  error: string | null;
  startedAt: string;
  finishedAt: string | null;
}

/** Outbox row in Maintenance: a notice that has not reached the Notification Service yet. */
export interface NoticeRequest {
  id: string;
  notificationType: string;
  referenceType: string;
  referenceId: string;
  status: 'PENDING' | 'DELIVERED' | 'FAILED';
  attempts: number;
  nextAttemptAt: string | null;
  lastError: string | null;
  createdAt: string;
  deliveredAt: string | null;
}
