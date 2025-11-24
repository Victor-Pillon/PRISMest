import { Injectable, inject, signal } from '@angular/core';
import * as signalR from '@microsoft/signalr';
import { HubConnection, HubConnectionState } from '@microsoft/signalr';
import { environment } from '../../environments/environment';
import { AuthService } from './auth.service';
import { Subject, Observable } from 'rxjs';
import { parseUtcDate } from '../utils/date-utils';

export interface SensorDataUpdate {
  sensorId: number;
  sensorName: string;
  value: number;
  unit: string | null;
  timestamp: Date;
  isAlert: boolean;
  machineId: number;
  productionLineId: number | null;
}

@Injectable({
  providedIn: 'root'
})
export class SignalRService {
  private authService = inject(AuthService);
  private hubConnection: HubConnection | null = null;
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 5;
  
  // Signals for connection state
  public readonly connectionState = signal<HubConnectionState>(HubConnectionState.Disconnected);
  public readonly isConnected = signal<boolean>(false);
  public readonly connectionError = signal<string | null>(null);
  
  // Subject for sensor data updates
  private sensorDataSubject = new Subject<SensorDataUpdate>();
  public sensorData$: Observable<SensorDataUpdate> = this.sensorDataSubject.asObservable();

  constructor() {
    // Auto-connect when service is created if user is authenticated
    if (this.authService.isAuthenticated()) {
      this.connect();
    }
  }

  /**
   * Initialize and start the SignalR connection
   */
  public async connect(): Promise<void> {
    if (this.hubConnection && this.hubConnection.state !== HubConnectionState.Disconnected) {
      console.log('SignalR already connected or connecting');
      return;
    }

    const token = this.authService.getToken();
    if (!token) {
      console.warn('No authentication token available for SignalR connection');
      this.connectionError.set('No authentication token');
      return;
    }

    const hubUrl = `${environment.apiUrl.replace('/api', '')}/hubs/sensor-data`;
    
    console.log('Connecting to SignalR hub:', hubUrl);

    this.hubConnection = new signalR.HubConnectionBuilder()
      .withUrl(hubUrl, {
        accessTokenFactory: () => token,
        skipNegotiation: false,
        transport: signalR.HttpTransportType.WebSockets | signalR.HttpTransportType.ServerSentEvents | signalR.HttpTransportType.LongPolling
      })
      .withAutomaticReconnect({
        nextRetryDelayInMilliseconds: (retryContext) => {
          // Exponential backoff: 0s, 2s, 10s, 30s, 60s
          if (retryContext.previousRetryCount === 0) return 0;
          if (retryContext.previousRetryCount === 1) return 2000;
          if (retryContext.previousRetryCount === 2) return 10000;
          if (retryContext.previousRetryCount === 3) return 30000;
          return 60000;
        }
      })
      .configureLogging(signalR.LogLevel.Information)
      .build();

    // Set up event handlers
    this.setupEventHandlers();

    try {
      await this.hubConnection.start();
      this.connectionState.set(HubConnectionState.Connected);
      this.isConnected.set(true);
      this.connectionError.set(null);
      this.reconnectAttempts = 0;
      console.log('SignalR connected successfully');
    } catch (error) {
      console.error('Error connecting to SignalR:', error);
      this.connectionState.set(HubConnectionState.Disconnected);
      this.isConnected.set(false);
      this.connectionError.set(error instanceof Error ? error.message : 'Connection failed');
      
      // Attempt reconnect after delay
      if (this.reconnectAttempts < this.maxReconnectAttempts) {
        this.reconnectAttempts++;
        const delay = Math.min(1000 * Math.pow(2, this.reconnectAttempts), 30000);
        console.log(`Attempting to reconnect in ${delay}ms (attempt ${this.reconnectAttempts}/${this.maxReconnectAttempts})`);
        setTimeout(() => this.connect(), delay);
      }
    }
  }

  /**
   * Disconnect from SignalR hub
   */
  public async disconnect(): Promise<void> {
    if (this.hubConnection) {
      try {
        await this.hubConnection.stop();
        console.log('SignalR disconnected');
      } catch (error) {
        console.error('Error disconnecting from SignalR:', error);
      }
      this.connectionState.set(HubConnectionState.Disconnected);
      this.isConnected.set(false);
    }
  }

  /**
   * Set up SignalR event handlers
   */
  private setupEventHandlers(): void {
    if (!this.hubConnection) return;

    // Handle sensor data updates
    this.hubConnection.on('SensorDataUpdate', (payload: any) => {
      const timestamp = parseUtcDate(payload.timestamp);
      const normalized: SensorDataUpdate = {
        sensorId: payload.sensorId,
        sensorName: payload.sensorName,
        value: payload.value,
        unit: payload.unit ?? null,
        timestamp,
        isAlert: payload.isAlert,
        machineId: payload.machineId,
        productionLineId: payload.productionLineId ?? null
      };

      console.log('Received sensor data update (UTC):', {
        ...normalized,
        timestampISO: normalized.timestamp.toISOString(),
        timestampMs: normalized.timestamp.getTime()
      });

      this.sensorDataSubject.next(normalized);
    });

    // Handle connection lifecycle events
    this.hubConnection.onclose((error) => {
      console.log('SignalR connection closed', error);
      this.connectionState.set(HubConnectionState.Disconnected);
      this.isConnected.set(false);
      if (error) {
        this.connectionError.set(error.message);
      }
    });

    this.hubConnection.onreconnecting((error) => {
      console.log('SignalR reconnecting...', error);
      this.connectionState.set(HubConnectionState.Reconnecting);
      this.isConnected.set(false);
      if (error) {
        this.connectionError.set(error.message);
      }
    });

    this.hubConnection.onreconnected((connectionId) => {
      console.log('SignalR reconnected with connection ID:', connectionId);
      this.connectionState.set(HubConnectionState.Connected);
      this.isConnected.set(true);
      this.connectionError.set(null);
      this.reconnectAttempts = 0;
      
      // Re-subscribe to groups after reconnection
      this.resubscribeToGroups();
    });
  }

  /**
   * Subscribe to updates for a specific production line
   */
  public async subscribeToProductionLine(productionLineId: number): Promise<void> {
    if (!this.hubConnection || this.hubConnection.state !== HubConnectionState.Connected) {
      console.warn('Cannot subscribe to production line - not connected');
      return;
    }

    try {
      await this.hubConnection.invoke('SubscribeToProductionLine', productionLineId);
      console.log(`Subscribed to production line ${productionLineId}`);
    } catch (error) {
      console.error(`Error subscribing to production line ${productionLineId}:`, error);
    }
  }

  /**
   * Unsubscribe from updates for a specific production line
   */
  public async unsubscribeFromProductionLine(productionLineId: number): Promise<void> {
    if (!this.hubConnection || this.hubConnection.state !== HubConnectionState.Connected) {
      return;
    }

    try {
      await this.hubConnection.invoke('UnsubscribeFromProductionLine', productionLineId);
      console.log(`Unsubscribed from production line ${productionLineId}`);
    } catch (error) {
      console.error(`Error unsubscribing from production line ${productionLineId}:`, error);
    }
  }

  /**
   * Subscribe to updates for a specific machine
   */
  public async subscribeToMachine(machineId: number): Promise<void> {
    if (!this.hubConnection || this.hubConnection.state !== HubConnectionState.Connected) {
      console.warn('Cannot subscribe to machine - not connected');
      return;
    }

    try {
      await this.hubConnection.invoke('SubscribeToMachine', machineId);
      console.log(`Subscribed to machine ${machineId}`);
    } catch (error) {
      console.error(`Error subscribing to machine ${machineId}:`, error);
    }
  }

  /**
   * Unsubscribe from updates for a specific machine
   */
  public async unsubscribeFromMachine(machineId: number): Promise<void> {
    if (!this.hubConnection || this.hubConnection.state !== HubConnectionState.Connected) {
      return;
    }

    try {
      await this.hubConnection.invoke('UnsubscribeFromMachine', machineId);
      console.log(`Unsubscribed from machine ${machineId}`);
    } catch (error) {
      console.error(`Error unsubscribing from machine ${machineId}:`, error);
    }
  }

  /**
   * Subscribe to updates for a specific sensor
   */
  public async subscribeToSensor(sensorId: number): Promise<void> {
    if (!this.hubConnection || this.hubConnection.state !== HubConnectionState.Connected) {
      console.warn('Cannot subscribe to sensor - not connected');
      return;
    }

    try {
      await this.hubConnection.invoke('SubscribeToSensor', sensorId);
      console.log(`Subscribed to sensor ${sensorId}`);
    } catch (error) {
      console.error(`Error subscribing to sensor ${sensorId}:`, error);
    }
  }

  /**
   * Unsubscribe from updates for a specific sensor
   */
  public async unsubscribeFromSensor(sensorId: number): Promise<void> {
    if (!this.hubConnection || this.hubConnection.state !== HubConnectionState.Connected) {
      return;
    }

    try {
      await this.hubConnection.invoke('UnsubscribeFromSensor', sensorId);
      console.log(`Unsubscribed from sensor ${sensorId}`);
    } catch (error) {
      console.error(`Error unsubscribing from sensor ${sensorId}:`, error);
    }
  }

  /**
   * Re-subscribe to all groups after reconnection
   * Override this method in components if they need to maintain subscriptions
   */
  private resubscribeToGroups(): void {
    console.log('Resubscribing to groups after reconnection...');
    // Components should listen to reconnection events and resubscribe as needed
  }

  /**
   * Get current connection state
   */
  public getConnectionState(): HubConnectionState {
    return this.hubConnection?.state ?? HubConnectionState.Disconnected;
  }
}
