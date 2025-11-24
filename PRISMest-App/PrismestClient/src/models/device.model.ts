/**
 * Device models matching backend API DTOs
 */

export interface DeviceDto {
  id: number;
  name: string;
  deviceId: string;
  type?: string;
  description?: string;
  manufacturer?: string;
  model?: string;
  serialNumber?: string;
  firmwareVersion?: string;
  status: string;
  isActive: boolean;
  sensorIds: number[];
  sensorNames: string[];
  createdAt: Date;
  updatedAt?: Date;
  lastConnectionAt?: Date;
  lastDataReceivedAt?: Date;
}

export interface DeviceSensorInfo {
  id: number;
  name: string;
  machineName?: string;
  productionLineName?: string;
}

export interface DeviceDetailsDto {
  id: number;
  name: string;
  deviceId: string;
  type?: string;
  description?: string;
  manufacturer?: string;
  model?: string;
  serialNumber?: string;
  firmwareVersion?: string;
  status: string;
  isActive: boolean;
  sensors: DeviceSensorInfo[];
  authToken: string;
  tokenCreatedAt: Date;
  createdAt: Date;
  updatedAt?: Date;
  lastConnectionAt?: Date;
  lastDataReceivedAt?: Date;
}

export interface CreateDeviceRequest {
  name: string;
  deviceId: string;
  type?: string;
  description?: string;
  manufacturer?: string;
  model?: string;
  serialNumber?: string;
  firmwareVersion?: string;
  sensorIds?: number[];
  isActive?: boolean;
}

export interface UpdateDeviceRequest {
  name: string;
  type?: string;
  description?: string;
  manufacturer?: string;
  model?: string;
  serialNumber?: string;
  firmwareVersion?: string;
  sensorIds?: number[];
  isActive?: boolean;
}

export interface UpdateDeviceStatusRequest {
  status: string;
}

export interface AssociateSensorRequest {
  sensorId: number;
}

export interface DeviceCreatedDto {
  id: number;
  name: string;
  deviceId: string;
  authToken: string;
  message: string;
}

export interface RefreshTokenResponse {
  authToken: string;
  tokenCreatedAt: Date;
  message: string;
}

// Device status constants
export const DeviceStatusEnum = {
  ONLINE: 'Online',
  OFFLINE: 'Offline',
  ERROR: 'Error',
  MAINTENANCE: 'Maintenance'
} as const;

export type DeviceStatusType = typeof DeviceStatusEnum[keyof typeof DeviceStatusEnum];