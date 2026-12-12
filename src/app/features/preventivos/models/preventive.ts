export type ExecutionStatus = 'PLANNED' | 'IN_PROGRESS' | 'DONE' | 'OVERDUE' | 'CANCELLED';

/** Preventive maintenance plan (RF-07). */
export interface PreventivePlan {
  id: string;
  name: string;
  description: string | null;
  assetId: string;
  assetCode: string;
  assetName: string;
  frequencyDays: number;
  startDate: string;
  assignedTechnicianId: string;
  technicianName: string | null;
  isActive: boolean;
  cancellationReason: string | null;
  version: number;
  createdAt: string;
  updatedAt: string;
}

/** Execution of a plan on a date. OVERDUE is computed by the API when the date has passed. */
export interface PreventiveExecution {
  id: string;
  planId: string;
  scheduledFor: string;
  status: ExecutionStatus;
  technicianId: string;
  technicianName: string | null;
  planName: string;
  assetId: string;
  assetCode: string;
  assetName: string;
  startedAt: string | null;
  completedAt: string | null;
  notes: string | null;
  version: number;
}

export interface PlanRequest {
  name: string;
  description?: string;
  assetId?: string;
  frequencyDays: number;
  startDate: string;
  assignedTechnicianId: string;
  version?: number;
}

export interface ExecutionQuery {
  from?: string;
  to?: string;
  status?: ExecutionStatus;
  mine?: boolean;
}

export interface Option {
  id: string;
  label: string;
}
