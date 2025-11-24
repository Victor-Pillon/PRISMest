export interface Machine {
  id: number;
  name: string;
  description?: string;
  model?: string;
  manufacturer?: string;
  isActive: boolean;
  productionLineId: number;
  productionLineName: string;
  createdAt: Date;
  updatedAt?: Date;
  sensorCount: number;
}

export interface MachineDetails {
  id: number;
  name: string;
  description?: string;
  model?: string;
  manufacturer?: string;
  isActive: boolean;
  productionLineId: number;
  productionLineName: string;
  createdAt: Date;
  updatedAt?: Date;
  sensors: Array<{
    id: number;
    name: string;
    type: string;
    description?: string;
    unit?: string;
    minValue?: number;
    maxValue?: number;
    isActive: boolean;
    lastValue?: number;
    lastReadingAt?: Date;
  }>;
}

export interface CreateMachineDto {
  name: string;
  description?: string;
  model?: string;
  manufacturer?: string;
  productionLineId: number;
  isActive?: boolean;
}

export interface UpdateMachineDto {
  name: string;
  description?: string;
  model?: string;
  manufacturer?: string;
  productionLineId: number;
  isActive: boolean;
}

