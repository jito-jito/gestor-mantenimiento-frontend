export type TicketPriority = 'NORMAL' | 'URGENT' | 'EMERGENCY';
export type TicketStatus =
  'OPEN' | 'ASSIGNED' | 'IN_PROGRESS' | 'PENDING_APPROVAL' | 'CLOSED' | 'CANCELLED';

/** Incident (ticket) from the Maintenance Service, RF-02. */
export interface Ticket {
  id: string;
  number: number;
  code: string;
  title: string;
  description: string;
  priority: TicketPriority;
  status: TicketStatus;
  assetId: string;
  assetCode: string;
  assetName: string;
  reportedById: string;
  reportedByName: string | null;
  assignedTechnicianId: string | null;
  assignedTechnicianName: string | null;
  startedAt: string | null;
  resolvedAt: string | null;
  cancellationReason: string | null;
  version: number;
  createdAt: string;
  updatedAt: string;
}

export interface TicketHistoryEntry {
  id: string;
  action: string;
  fromStatus: TicketStatus | null;
  toStatus: TicketStatus | null;
  changeData: Record<string, unknown>;
  actorId: string;
  requestId: string | null;
  occurredAt: string;
}

export interface TicketApproval {
  id: string;
  decision: 'APPROVED' | 'REJECTED';
  reason: string | null;
  decidedById: string;
  decidedAt: string;
}

export interface TicketQuery {
  q?: string;
  status?: TicketStatus;
  priority?: TicketPriority;
  mine?: boolean;
  limit?: number;
  offset?: number;
}

export interface CreateTicketRequest {
  title: string;
  description: string;
  priority: TicketPriority;
  assetId: string;
}

/** Option for pickers: active asset (Asset Service) or technician (Maintenance Service). */
export interface Option {
  id: string;
  label: string;
}

export const TERMINAL: TicketStatus[] = ['CLOSED', 'CANCELLED'];

export const ACTION_LABELS: Record<string, string> = {
  CREATE: 'Creada',
  UPDATE: 'Editada',
  ASSIGN: 'Asignada',
  START: 'Trabajo iniciado',
  SUBMIT: 'Enviada a aprobación',
  APPROVE: 'Cierre aprobado',
  REJECT: 'Cierre rechazado',
  CANCEL: 'Cancelada',
};
