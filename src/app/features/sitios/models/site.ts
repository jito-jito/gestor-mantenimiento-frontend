/** Site (plant, area or line) from the Asset Service, RF-10. */
export interface Site {
  id: string;
  siteCode: string;
  name: string;
  address: string | null;
  isActive: boolean;
  deactivationReason: string | null;
  version: number;
  createdAt: string;
  updatedAt: string;
  /** Only in GET /v1/sites/{id}. */
  assetCount?: number;
}

export interface CreateSiteRequest {
  siteCode: string;
  name: string;
  address?: string;
}

export interface UpdateSiteRequest {
  name: string;
  address?: string;
  version: number;
}

/** Asset installed at a site (GET /v1/sites/{id}/assets). */
export interface SiteAsset {
  id: string;
  assetCode: string;
  name: string;
  status: string;
}
