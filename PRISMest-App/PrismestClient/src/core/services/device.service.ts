import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import {
  DeviceDto,
  DeviceDetailsDto,
  CreateDeviceRequest,
  UpdateDeviceRequest,
  UpdateDeviceStatusRequest,
  AssociateSensorRequest,
  DeviceCreatedDto,
  RefreshTokenResponse
} from '../../models/device.model';
import { environment } from '../../environments/environment';

@Injectable({
  providedIn: 'root'
})
export class DeviceApiService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = `${environment.apiUrl}/devices`;

  /**
   * Get all devices with optional filtering
   * @param status Optional status filter (Online, Offline, Error, Maintenance)
   * @param sensorId Optional sensor ID filter
   */
  getDevices(status?: string, sensorId?: number): Observable<DeviceDto[]> {
    let params = new HttpParams();
    if (status) {
      params = params.set('status', status);
    }
    if (sensorId) {
      params = params.set('sensorId', sensorId.toString());
    }
    return this.http.get<DeviceDto[]>(this.apiUrl, { params });
  }

  /**
   * Get device by ID with full details
   * @param id Device ID
   */
  getDeviceById(id: number): Observable<DeviceDetailsDto> {
    return this.http.get<DeviceDetailsDto>(`${this.apiUrl}/${id}`);
  }

  /**
   * Get device by device ID (unique identifier)
   * @param deviceId Device unique identifier
   */
  getDeviceByDeviceId(deviceId: string): Observable<DeviceDetailsDto> {
    return this.http.get<DeviceDetailsDto>(`${this.apiUrl}/by-device-id/${deviceId}`);
  }

  /**
   * Create a new device
   * @param request Device creation request
   */
  createDevice(request: CreateDeviceRequest): Observable<DeviceCreatedDto> {
    return this.http.post<DeviceCreatedDto>(this.apiUrl, request);
  }

  /**
   * Update device information
   * @param id Device ID
   * @param request Device update request
   */
  updateDevice(id: number, request: UpdateDeviceRequest): Observable<DeviceDto> {
    return this.http.put<DeviceDto>(`${this.apiUrl}/${id}`, request);
  }

  /**
   * Update device status
   * @param id Device ID
   * @param request Status update request
   */
  updateDeviceStatus(id: number, request: UpdateDeviceStatusRequest): Observable<{ message: string; status: string }> {
    return this.http.patch<{ message: string; status: string }>(`${this.apiUrl}/${id}/status`, request);
  }

  /**
   * Associate device with a sensor
   * @param id Device ID
   * @param request Sensor association request
   */
  associateSensor(id: number, request: AssociateSensorRequest): Observable<{ message: string; sensorId: number }> {
    return this.http.post<{ message: string; sensorId: number }>(`${this.apiUrl}/${id}/associate-sensor`, request);
  }

  /**
   * Disassociate device from a specific sensor
   * @param deviceId Device ID
   * @param sensorId Sensor ID
   */
  disassociateSensor(deviceId: number, sensorId: number): Observable<{ message: string }> {
    return this.http.delete<{ message: string }>(`${this.apiUrl}/${deviceId}/disassociate-sensor/${sensorId}`);
  }

  /**
   * Send heartbeat to update device connection time
   * @param id Device ID
   */
  sendHeartbeat(id: number): Observable<{ message: string; timestamp: Date }> {
    return this.http.post<{ message: string; timestamp: Date }>(`${this.apiUrl}/${id}/heartbeat`, {});
  }

  /**
   * Delete device
   * @param id Device ID
   */
  deleteDevice(id: number): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/${id}`);
  }

  /**
   * Refresh device authentication token
   * @param id Device ID
   */
  refreshToken(id: number): Observable<RefreshTokenResponse> {
    return this.http.post<RefreshTokenResponse>(`${this.apiUrl}/${id}/refresh-token`, {});
  }
}
