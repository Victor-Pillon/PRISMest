export interface SensorReading {
  id: string;
  sensorId: string;
  sensorNome: string;
  sensorTipo: string;
  maquinaNome: string;
  linhaNome: string;
  valor: number;
  unidadeMedida: string;
  timestamp: Date;
  emAlerta: boolean;
  alertaMinimo?: number;
  alertaMaximo?: number;
}

// Alias para compatibilidade
export type History = SensorReading;

export interface SystemEvent {
  id: string;
  timestamp: Date;
  tipo: EventType;
  severidade: EventSeverity;
  origem: string; // sensor, máquina, linha, ou sistema
  origemId?: string;
  origemNome: string;
  titulo: string;
  descricao: string;
  usuario?: string;
  resolvido: boolean;
  resolvidoEm?: Date;
  resolvidoPor?: string;
  observacoes?: string;
}

export enum EventType {
  ALERTA = 'Alerta',
  FALHA = 'Falha',
  MANUTENCAO = 'Manutenção',
  CALIBRACAO = 'Calibração',
  CONFIGURACAO = 'Configuração',
  SISTEMA = 'Sistema',
  USUARIO = 'Usuário'
}

export enum EventSeverity {
  CRITICO = 'Crítico',
  ALTO = 'Alto',
  MEDIO = 'Médio',
  BAIXO = 'Baixo',
  INFO = 'Informação'
}

export interface HistoryFilters {
  dataInicio?: Date;
  dataFim?: Date;
  sensorId?: string;
  maquinaId?: string;
  linhaId?: string;
  tipo?: EventType;
  severidade?: EventSeverity;
  apenasAlertas?: boolean;
  apenasNaoResolvidos?: boolean;
}
