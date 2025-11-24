export interface ProductionLine {
  id: number;
  name: string;
  description?: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt?: Date;
  machineCount: number;
}

export interface ProductionLineDetails {
  id: number;
  name: string;
  description?: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt?: Date;
  machines: Array<{
    id: number;
    name: string;
    description?: string;
    model?: string;
    manufacturer?: string;
    isActive: boolean;
    productionLineId: number;
    productionLineName: string;
    sensorCount: number;
  }>;
}

export interface CreateProductionLineDto {
  name: string;
  description?: string;
  isActive?: boolean;
}

export interface UpdateProductionLineDto {
  name: string;
  description?: string;
  isActive: boolean;
}

