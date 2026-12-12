import { Role } from '../../../shared/models/api';

/** Platform user from the Maintenance Service, RF-06. */
export interface PlatformUser {
  id: string;
  entraOid: string | null;
  email: string;
  displayName: string;
  role: Role;
  isActive: boolean;
  deactivationReason: string | null;
  version: number;
  createdAt: string;
  updatedAt: string;
}

export interface CreateUserRequest {
  email: string;
  displayName: string;
  role: Role;
}

export interface UpdateUserRequest {
  displayName: string;
  role: Role;
  version: number;
}

/** What the Maintenance Service did in Entra ID when the user was registered. */
export type DirectoryStatus = 'invited' | 'existing' | 'disabled';

export interface CreatedUser extends PlatformUser {
  directory?: DirectoryStatus;
}
