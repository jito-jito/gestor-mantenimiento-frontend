/** Spanish labels for the API enums (the UI never shows raw enum values). */
export const PRIORITY_LABELS: Record<string, string> = {
  NORMAL: 'Normal',
  URGENT: 'Urgente',
  EMERGENCY: 'Emergencia',
};

export const TICKET_STATUS_LABELS: Record<string, string> = {
  OPEN: 'Abierta',
  ASSIGNED: 'Asignada',
  IN_PROGRESS: 'En curso',
  PENDING_APPROVAL: 'Por aprobar',
  CLOSED: 'Cerrada',
  CANCELLED: 'Cancelada',
};

export const EXECUTION_STATUS_LABELS: Record<string, string> = {
  PLANNED: 'Planificada',
  IN_PROGRESS: 'En curso',
  DONE: 'Realizada',
  OVERDUE: 'Vencida',
  CANCELLED: 'Cancelada',
};

export const NOTICE_STATUS_LABELS: Record<string, string> = {
  pending: 'Pendiente',
  sent: 'Enviado',
  failed: 'Fallido',
  uncertain: 'Incierto',
  cancelled: 'Anulado',
  PENDING: 'Pendiente',
  DELIVERED: 'Entregada',
  FAILED: 'Fallida',
};

export const NOTICE_TYPE_LABELS: Record<string, string> = {
  'maintenance.ticket.created_urgent': 'Incidencia urgente',
  'maintenance.ticket.assigned': 'Incidencia asignada',
  'maintenance.ticket.closure_decided': 'Decisión de cierre',
  'maintenance.preventive.due_soon': 'Preventivo próximo',
  'maintenance.preventive.overdue': 'Preventivo vencido',
  manual: 'Aviso manual',
};
