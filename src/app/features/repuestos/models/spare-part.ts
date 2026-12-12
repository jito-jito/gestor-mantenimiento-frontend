/** Spare part or supply from the Asset Service, RF-08. */
export interface SparePart {
  id: string;
  partCode: string;
  name: string;
  unit: string;
  stock: number;
  minStock: number;
  isActive: boolean;
  deactivationReason: string | null;
  version: number;
  createdAt: string;
  updatedAt: string;
}

export interface CreateSparePartRequest {
  partCode: string;
  name: string;
  unit?: string;
  stock: number;
  minStock: number;
}

export interface UpdateSparePartRequest {
  name: string;
  unit: string;
  stock: number;
  minStock: number;
  version: number;
}
