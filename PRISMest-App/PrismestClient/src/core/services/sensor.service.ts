import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { 
  Sensor, 
  SensorDetails, 
  CreateSensorDto, 
  UpdateSensorDto,
  SensorReadingDto
} from '../../models/sensor.model';
import { environment } from '../../environments/environment';

@Injectable({
  providedIn: 'root'
})
export class SensorService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = `${environment.apiUrl}/sensors`;

  getSensors(machineId?: number): Observable<Sensor[]> {
    let params = new HttpParams();
    if (machineId) {
      params = params.set('machineId', machineId.toString());
    }
    return this.http.get<Sensor[]>(this.apiUrl, { params });
  }

  getSensorById(id: number): Observable<SensorDetails> {
    return this.http.get<SensorDetails>(`${this.apiUrl}/${id}`);
  }

  createSensor(dto: CreateSensorDto): Observable<Sensor> {
    return this.http.post<Sensor>(this.apiUrl, dto);
  }

  updateSensor(id: number, dto: UpdateSensorDto): Observable<Sensor> {
    return this.http.put<Sensor>(`${this.apiUrl}/${id}`, dto);
  }

  recordReading(id: number, dto: SensorReadingDto): Observable<{ message: string; value: number; timestamp: Date }> {
    return this.http.post<{ message: string; value: number; timestamp: Date }>(`${this.apiUrl}/${id}/reading`, dto);
  }

  deleteSensor(id: number): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/${id}`);
  }
}
