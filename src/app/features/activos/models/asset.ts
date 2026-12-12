export type AssetStatus = 'OPERATIONAL' | 'UNDER_MAINTENANCE' | 'OUT_OF_SERVICE';

export const ASSET_STATUS_LABELS: Record<AssetStatus, string> = {
  OPERATIONAL: 'Operativo',
  UNDER_MAINTENANCE: 'En mantención',
  OUT_OF_SERVICE: 'Fuera de servicio',
};

/** Mirrors assets.assets in the Asset Service (RF-01). */
export interface Asset {
  id: string;
  assetCode: string;
  name: string;
  model: string;
  status: AssetStatus;
  isActive: boolean;
  version: number;
  createdAt: string;
  updatedAt: string;
}

export interface CreateAssetRequest {
  assetCode: string;
  name: string;
  model: string;
  status: AssetStatus;
}

export interface UpdateAssetRequest {
  name: string;
  model: string;
  status: AssetStatus;
  /** Optimistic locking: the version the user edited. */
  version: number;
}

export interface AssetHistoryEntry {
  id: string;
  assetId: string;
  operation: 'CREATE' | 'UPDATE' | 'DEACTIVATE';
  changeData: Record<string, unknown>;
  actorId: string;
  requestId: string | null;
  occurredAt: string;
}
