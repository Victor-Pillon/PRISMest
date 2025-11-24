export interface Sensor {
  id: number;
  name: string;
  type: string;
  description?: string;
  unit?: string;
  minValue?: number;
  maxValue?: number;
  isActive: boolean;
  machineId: number;
  machineName: string;
  productionLineId?: number;
  productionLineName?: string;
  createdAt: Date;
  updatedAt?: Date;
  lastValue?: number;
  lastReadingAt?: Date;
}

export interface SensorDetails {
  id: number;
  name: string;
  type: string;
  description?: string;
  unit?: string;
  minValue?: number;
  maxValue?: number;
  isActive: boolean;
  machineId: number;
  machineName: string;
  productionLineName: string;
  createdAt: Date;
  updatedAt?: Date;
  lastValue?: number;
  lastReadingAt?: Date;
}

export interface CreateSensorDto {
  name: string;
  type: string;
  description?: string;
  unit?: string;
  minValue?: number;
  maxValue?: number;
  machineId: number;
  isActive?: boolean;
}

export interface UpdateSensorDto {
  name: string;
  type: string;
  description?: string;
  unit?: string;
  minValue?: number;
  maxValue?: number;
  machineId: number;
  isActive: boolean;
}

export interface SensorReadingDto {
  value: number;
}

export const SENSOR_TYPES = [
  'Temperature',
  'Pressure',
  'Vibration',
  'Speed',
  'Humidity',
  'Current',
  'Voltage',
  'Level',
  'Flow',
  'Proximity',
  'Weight',
  'Torque'
] as const;

