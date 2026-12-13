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
  /** Without a status, also list closed and cancelled tickets (by default only active ones). */
  includeInactive?: boolean;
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

/** History actions as events; the state change is shown next to them («Abierta → Asignada»). */
export const ACTION_LABELS: Record<string, string> = {
  CREATE: 'Reporte',
  UPDATE: 'Edición',
  ASSIGN: 'Asignación de técnico',
  START: 'Inicio del trabajo',
  SUBMIT: 'Envío a aprobación',
  APPROVE: 'Aprobación del cierre',
  REJECT: 'Rechazo del cierre',
  CANCEL: 'Cancelación',
};
