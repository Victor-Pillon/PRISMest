import { Injectable, inject, signal, computed } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, tap } from 'rxjs';
import { environment } from '../../environments/environment';
import { SensorReading, SystemEvent, HistoryFilters } from '../../models/history.model';
import { parseUtcDate } from '../utils/date-utils';

interface SensorHistoryDto {
  id: number;
  sensorId: number;
  sensorName: string;
  sensorType: string;
  machineName: string;
  productionLineName: string;
  value: number;
  unit?: string;
  timestamp: string;
  isAlert: boolean;
  minValue?: number;
  maxValue?: number;
}

interface SystemEventDto {
  id: number;
  timestamp: string;
  type: string;
  severity: string;
  source: string;
  sourceId?: string;
  sourceName?: string;
  title: string;
  description?: string;
  user?: string;
  resolved: boolean;
  resolvedAt?: string;
  resolvedBy?: string;
  notes?: string;
}

@Injectable({
  providedIn: 'root'
})
export class HistoryService {
  private http = inject(HttpClient);
  private apiUrl = `${environment.apiUrl}/history`;

  private sensorReadings = signal<SensorReading[]>([]);
  private systemEvents = signal<SystemEvent[]>([]);

  readonly readings = this.sensorReadings.asReadonly();
  readonly events = this.systemEvents.asReadonly();

  // Load sensor readings from API
  loadSensorReadings(filters?: HistoryFilters): Observable<SensorHistoryDto[]> {
    let params = new HttpParams();
    
    if (filters?.dataInicio) {
      params = params.set('startDate', filters.dataInicio.toISOString());
    }
    if (filters?.dataFim) {
      params = params.set('endDate', filters.dataFim.toISOString());
    }
    if (filters?.sensorId) {
      params = params.set('sensorId', filters.sensorId);
    }
    if (filters?.maquinaId) {
      params = params.set('machineId', filters.maquinaId);
    }
    if (filters?.linhaId) {
      params = params.set('productionLineId', filters.linhaId);
    }
    if (filters?.apenasAlertas) {
      params = params.set('alertsOnly', 'true');
    }

    return this.http.get<SensorHistoryDto[]>(`${this.apiUrl}/sensor-readings`, { params }).pipe(
      tap(dtos => {
        const readings = dtos
          .map(dto => this.mapToSensorReading(dto))
          .sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime());
        this.sensorReadings.set(readings);
      })
    );
  }

  // Load sensor readings for a specific sensor
  loadSensorReadingsById(
    sensorId: number, 
    startDate?: Date, 
    endDate?: Date, 
    limit: number = 100
  ): Observable<SensorHistoryDto[]> {
    let params = new HttpParams();
    
    if (startDate) {
      params = params.set('startDate', startDate.toISOString());
    }
    if (endDate) {
      params = params.set('endDate', endDate.toISOString());
    }
    params = params.set('limit', limit.toString());

    return this.http.get<SensorHistoryDto[]>(`${this.apiUrl}/sensor-readings/${sensorId}`, { params }).pipe(
      tap(dtos => {
        const newReadings = dtos
          .map(dto => this.mapToSensorReading(dto))
          .sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime());
        // Append new readings instead of replacing all readings
        this.sensorReadings.update(existing => {
          // Filter out old readings for this sensor and add new ones
          const filtered = existing.filter(r => r.sensorId !== sensorId.toString());
            const merged = [...filtered, ...newReadings];
            merged.sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime());
            return merged;
        });
      })
    );
  }

  // Load system events from API
  loadSystemEvents(filters?: HistoryFilters): Observable<SystemEventDto[]> {
    let params = new HttpParams();
    
    if (filters?.dataInicio) {
      params = params.set('startDate', filters.dataInicio.toISOString());
    }
    if (filters?.dataFim) {
      params = params.set('endDate', filters.dataFim.toISOString());
    }
    if (filters?.tipo) {
      params = params.set('type', filters.tipo);
    }
    if (filters?.severidade) {
      params = params.set('severity', filters.severidade);
    }
    if (filters?.apenasNaoResolvidos) {
      params = params.set('unresolvedOnly', 'true');
    }

    return this.http.get<SystemEventDto[]>(`${this.apiUrl}/events`, { params }).pipe(
      tap(dtos => {
        const events = dtos.map(dto => this.mapToSystemEvent(dto));
        this.systemEvents.set(events);
      })
    );
  }

  // Resolve a system event
  resolveEvent(eventId: string, resolvedBy: string, notes?: string): Observable<void> {
    return this.http.put<void>(`${this.apiUrl}/events/${eventId}/resolve`, {
      resolvedBy,
      notes
    }).pipe(
      tap(() => {
        this.systemEvents.update(events =>
          events.map(event =>
            event.id === eventId
              ? { ...event, resolvido: true, resolvidoEm: new Date(), resolvidoPor: resolvedBy, observacoes: notes }
              : event
          )
        );
      })
    );
  }

  // Create a new system event
  createSystemEvent(event: {
    type: string;
    severity: string;
    source: string;
    sourceId?: string;
    sourceName?: string;
    title: string;
    description?: string;
    user?: string;
  }): Observable<SystemEventDto> {
    return this.http.post<SystemEventDto>(`${this.apiUrl}/events`, {
      type: event.type,
      severity: event.severity,
      source: event.source,
      sourceId: event.sourceId,
      sourceName: event.sourceName,
      title: event.title,
      description: event.description,
      user: event.user
    }).pipe(
      tap(dto => {
        const newEvent = this.mapToSystemEvent(dto);
        this.systemEvents.update(events => [newEvent, ...events]);
      })
    );
  }

  // Get statistics
  getStatistics(startDate?: Date, endDate?: Date): Observable<any> {
    let params = new HttpParams();
    
    if (startDate) {
      params = params.set('startDate', startDate.toISOString());
    }
    if (endDate) {
      params = params.set('endDate', endDate.toISOString());
    }

    return this.http.get(`${this.apiUrl}/statistics`, { params });
  }

  addRealtimeReading(reading: SensorReading): void {
    this.sensorReadings.update(existing => {
      const filtered = existing.filter(r => !(r.sensorId === reading.sensorId && r.timestamp.getTime() === reading.timestamp.getTime()));
      const merged = [...filtered, reading];
      merged.sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime());
      return merged;
    });
  }

  // Helper methods
  getFilteredReadings(filters: HistoryFilters): SensorReading[] {
    return this.sensorReadings().filter(reading => {
      if (filters.dataInicio && reading.timestamp < filters.dataInicio) return false;
      if (filters.dataFim && reading.timestamp > filters.dataFim) return false;
      if (filters.sensorId && reading.sensorId !== filters.sensorId) return false;
      if (filters.apenasAlertas && !reading.emAlerta) return false;
      return true;
    });
  }

  getFilteredEvents(filters: HistoryFilters): SystemEvent[] {
    return this.systemEvents().filter(event => {
      if (filters.dataInicio && event.timestamp < filters.dataInicio) return false;
      if (filters.dataFim && event.timestamp > filters.dataFim) return false;
      if (filters.tipo && event.tipo !== filters.tipo) return false;
      if (filters.severidade && event.severidade !== filters.severidade) return false;
      if (filters.apenasNaoResolvidos && event.resolvido) return false;
      return true;
    });
  }

  // Map DTOs to models
  private mapToSensorReading(dto: SensorHistoryDto): SensorReading {
    return {
      id: dto.id.toString(),
      sensorId: dto.sensorId.toString(),
      sensorNome: dto.sensorName,
      sensorTipo: dto.sensorType,
      maquinaNome: dto.machineName,
      linhaNome: dto.productionLineName,
      valor: dto.value,
      unidadeMedida: dto.unit || '',
      timestamp: parseUtcDate(dto.timestamp),
      emAlerta: dto.isAlert,
      alertaMinimo: dto.minValue,
      alertaMaximo: dto.maxValue
    };
  }

  private mapToSystemEvent(dto: SystemEventDto): SystemEvent {
    return {
      id: dto.id.toString(),
      timestamp: parseUtcDate(dto.timestamp),
      tipo: dto.type as any,
      severidade: dto.severity as any,
      origem: dto.source,
      origemId: dto.sourceId,
      origemNome: dto.sourceName || '',
      titulo: dto.title,
      descricao: dto.description || '',
      usuario: dto.user,
      resolvido: dto.resolved,
      resolvidoEm: dto.resolvedAt ? parseUtcDate(dto.resolvedAt) : undefined,
      resolvidoPor: dto.resolvedBy,
      observacoes: dto.notes
    };
  }

  // Keep the mock data generation for backward compatibility / testing
  markEventAsResolved(eventId: string, usuario: string, observacoes?: string): void {
    this.systemEvents.update(events =>
      events.map(event =>
        event.id === eventId
          ? { ...event, resolvido: true, resolvidoEm: new Date(), resolvidoPor: usuario, observacoes }
          : event
      )
    );
  }
}
