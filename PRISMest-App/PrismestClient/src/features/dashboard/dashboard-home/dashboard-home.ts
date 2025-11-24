import { Component, computed, inject, OnInit, ViewChild, ElementRef, AfterViewInit, signal, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Chart, ChartConfiguration, registerables } from 'chart.js';
import 'chartjs-adapter-date-fns';
import { ProductionLineService } from '../../../core/services/production-line.service';
import { MachineService } from '../../../core/services/machine.service';
import { SensorService } from '../../../core/services/sensor.service';
import { HistoryService } from '../../../core/services/history.service';
import { SignalRService, SensorDataUpdate } from '../../../core/services/signalr.service';
import { ActivityFeedComponent } from '../../../app/components/activity-feed.component';
import type { ProductionLine } from '../../../models/production-line.model';
import type { Machine } from '../../../models/machine.model';
import type { Sensor } from '../../../models/sensor.model';
import type { SensorReading } from '../../../models/history.model';
import { Subscription } from 'rxjs';

type TimeRange = '1h' | '24h' | '7d' | '30d';

Chart.register(...registerables);

@Component({
  selector: 'app-dashboard-home',
  imports: [CommonModule, ActivityFeedComponent],
  templateUrl: './dashboard-home.html',
  styleUrl: './dashboard-home.css'
})
export class DashboardHome implements OnInit, AfterViewInit, OnDestroy {
  private productionLineService = inject(ProductionLineService);
  private machineService = inject(MachineService);
  private sensorService = inject(SensorService);
  private historyService = inject(HistoryService);
  protected signalRService = inject(SignalRService);

  private signalRSubscription?: Subscription;

  @ViewChild('lineStatusChart', { static: false }) lineStatusChart?: ElementRef<HTMLCanvasElement>;
  @ViewChild('machineStatusChart', { static: false }) machineStatusChart?: ElementRef<HTMLCanvasElement>;
  @ViewChild('sensorTypeChart', { static: false }) sensorTypeChart?: ElementRef<HTMLCanvasElement>;
  @ViewChild('sensorStatusChart', { static: false }) sensorStatusChart?: ElementRef<HTMLCanvasElement>;
  
  private lineStatusChartInstance?: Chart;
  private machineStatusChartInstance?: Chart;
  private sensorTypeChartInstance?: Chart;
  private sensorStatusChartInstance?: Chart;
  private sensorTrendCharts: Map<number, Chart> = new Map();

  protected readonly productionLines = signal<ProductionLine[]>([]);
  protected readonly machines = signal<Machine[]>([]);
  protected readonly sensors = signal<Sensor[]>([]);
  protected readonly allReadings = this.historyService.readings;

  // Sensor chart state tracking
  protected readonly sensorChartState = signal<Map<number, 'loading' | 'loaded' | 'no-data' | 'error'>>(new Map());

  // Navigation state
  protected readonly selectedLine = signal<ProductionLine | null>(null);
  protected readonly selectedMachine = signal<Machine | null>(null);
  protected readonly viewMode = signal<'overview' | 'line' | 'machine'>('overview');

  // Time range state
  protected readonly timeRange = signal<TimeRange>('24h');

  // Computed values
  protected readonly breadcrumbs = computed(() => {
    const trail: Array<{ label: string; action: () => void }> = [
      { label: 'Dashboard', action: () => this.goToOverview() }
    ];
    
    const line = this.selectedLine();
    if (line) {
      trail.push({ 
        label: line.name, 
        action: () => this.goToLine(line) 
      });
    }
    
    const machine = this.selectedMachine();
    if (machine) {
      trail.push({ 
        label: machine.name, 
        action: () => {} 
      });
    }
    
    return trail;
  });

  protected readonly filteredMachines = computed(() => {
    const line = this.selectedLine();
    if (!line) return [];
    return this.machines().filter(m => m.productionLineId === line.id);
  });

  protected readonly filteredSensors = computed(() => {
    const machine = this.selectedMachine();
    if (!machine) return [];
    return this.sensors().filter(s => s.machineId === machine.id);
  });

  protected sensorsInAlert = computed(() => 
    this.sensors().filter(s => s.isActive && s.lastValue !== undefined)
  );

  protected stats = computed(() => {
    const lines = this.productionLines();
    const machines = this.machines();
    const sensors = this.sensors();

    return {
      linhas: {
        total: lines.length,
        ativas: lines.filter(l => l.isActive).length
      },
      maquinas: {
        total: machines.length,
        operacionais: machines.filter(m => m.isActive).length
      },
      sensores: {
        total: sensors.length,
        online: sensors.filter(s => s.isActive).length,
        alerta: sensors.filter(s => !s.isActive).length
      }
    };
  });

  ngOnInit(): void {
    // Load data from API
    this.productionLineService.getProductionLines().subscribe({
      next: (lines) => this.productionLines.set(lines),
      error: (error) => console.error('Error loading production lines:', error)
    });

    this.machineService.getMachines().subscribe({
      next: (machines) => this.machines.set(machines),
      error: (error) => console.error('Error loading machines:', error)
    });

    this.sensorService.getSensors().subscribe({
      next: (sensors) => this.sensors.set(sensors),
      error: (error) => console.error('Error loading sensors:', error)
    });

    // Subscribe to SignalR sensor data updates
    this.subscribeToSignalR();
  }

  ngOnDestroy(): void {
    // Clean up SignalR subscription
    if (this.signalRSubscription) {
      this.signalRSubscription.unsubscribe();
    }
  }

  /**
   * Subscribe to SignalR real-time sensor data updates
   */
  private subscribeToSignalR(): void {
    this.signalRSubscription = this.signalRService.sensorData$.subscribe({
      next: (update: SensorDataUpdate) => {
        this.handleSensorDataUpdate(update);
      },
      error: (error) => {
        console.error('Error receiving SignalR update:', error);
      }
    });
  }

  /**
   * Handle incoming sensor data updates from SignalR
   */
  private handleSensorDataUpdate(update: SensorDataUpdate): void {
    const timestamp = update.timestamp instanceof Date
      ? new Date(update.timestamp.getTime())
      : new Date(update.timestamp);

    console.log('Received sensor update (UTC):', {
      ...update,
      timestampUTC: timestamp.toISOString(),
      timestampMs: timestamp.getTime(),
      localTime: timestamp.toLocaleString()
    });

    const sensors = this.sensors();
    const sensorIndex = sensors.findIndex(s => s.id === update.sensorId);

    let targetSensor: Sensor | undefined;
    if (sensorIndex !== -1) {
      const updatedSensors = [...sensors];
      updatedSensors[sensorIndex] = {
        ...updatedSensors[sensorIndex],
        lastValue: update.value,
        lastReadingAt: timestamp
      };
      this.sensors.set(updatedSensors);
      targetSensor = updatedSensors[sensorIndex];
    } else {
      targetSensor = this.sensors().find(s => s.id === update.sensorId);
    }

    if (targetSensor) {
      const realtimeReading = this.createRealtimeSensorReading(targetSensor, timestamp, update);
      this.historyService.addRealtimeReading(realtimeReading);
    }

    const machine = this.selectedMachine();
    if (machine && machine.id === update.machineId) {
      this.updateSensorChart({ ...update, timestamp });
    }
  }

  /**
   * Update a sensor's chart with new data point
   */
  private updateSensorChart(update: SensorDataUpdate): void {
    const sensor = this.sensors().find(s => s.id === update.sensorId);
    if (!sensor) return;

    let chart = this.sensorTrendCharts.get(update.sensorId);
    if (!chart) {
      chart = this.initializeSensorChart(sensor, update);
      if (!chart) {
        // Canvas might not be ready yet; try again shortly
        setTimeout(() => this.updateSensorChart(update), 100);
        return;
      }
      // Chart freshly created already contains the new data
      chart.update('none');
      return;
    }

    this.setSensorChartState(sensor.id, 'loaded');

    try {
      const rangeMs = this.getTimeRangeInMs();
      const windowEnd = Date.now();
      const windowStart = windowEnd - rangeMs;

      if (!chart.data.labels) {
        chart.data.labels = [];
      }

      const labels = chart.data.labels as Array<Date | number | string>;
      const valueDataset = chart.data.datasets[0];

      if (!Array.isArray(valueDataset.data)) {
        valueDataset.data = [];
      }

      const valueData = valueDataset.data as Array<number | null>;
      const alertDataset = chart.data.datasets.length > 1 ? chart.data.datasets[1] : undefined;
      const alertData = alertDataset && Array.isArray(alertDataset.data)
        ? (alertDataset.data as Array<number | null>)
        : alertDataset
          ? (alertDataset.data = []) as Array<number | null>
          : undefined;

      const minDataset = chart.data.datasets.find(dataset => dataset.label === 'Mínimo');
      const maxDataset = chart.data.datasets.find(dataset => dataset.label === 'Máximo');

      const timestamp = update.timestamp instanceof Date
        ? new Date(update.timestamp.getTime())
        : new Date(update.timestamp);

      const newTime = timestamp.getTime();

      if (newTime < windowStart) {
        // Ignore data outside the current window
        return;
      }

      let insertIndex = labels.length;
      for (let i = 0; i < labels.length; i++) {
        const labelTime = this.getLabelTime(labels[i]);
        if (labelTime === newTime) {
          valueData[i] = update.value;
          if (alertData) {
            alertData[i] = update.isAlert ? update.value : null;
          }
          chart.update('none');
          return;
        }

        if (labelTime > newTime) {
          insertIndex = i;
          break;
        }
      }

      const significantGap = 5 * 60 * 1000; // 5 minutes
      const previousIndex = insertIndex - 1;
      const previousTime = previousIndex >= 0 ? this.getLabelTime(labels[previousIndex]) : undefined;

      if (previousTime !== undefined && newTime - previousTime > significantGap) {
        const breakTime = newTime - 1000;
        labels.splice(insertIndex, 0, breakTime);
        valueData.splice(insertIndex, 0, null);
        if (alertData) {
          alertData.splice(insertIndex, 0, null);
        }
        insertIndex++;
      }

      labels.splice(insertIndex, 0, newTime);
      valueData.splice(insertIndex, 0, update.value);

      if (alertData) {
        alertData.splice(insertIndex, 0, update.isAlert ? update.value : null);
      }

      // Trim data outside selected range window
      while (labels.length > 0 && this.getLabelTime(labels[0]) < windowStart) {
        labels.shift();
        valueData.shift();
        if (alertData) {
          alertData.shift();
        }
      }

      if (minDataset) {
        minDataset.data = labels.map(() => sensor.minValue ?? null);
      }

      if (maxDataset) {
        maxDataset.data = labels.map(() => sensor.maxValue ?? null);
      }

      chart.update('none');
    } catch (error) {
      console.error(`Error updating chart for sensor ${update.sensorId}:`, error);
    }
  }

  private initializeSensorChart(sensor: Sensor, update: SensorDataUpdate): Chart | undefined {
    const canvas = document.getElementById(`sensorChart${sensor.id}`) as HTMLCanvasElement | null;
    if (!canvas) {
      return undefined;
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return undefined;
    }

    let readings = this.getSortedSensorReadings(sensor.id);
    if (readings.length === 0) {
      const timestamp = update.timestamp instanceof Date
        ? new Date(update.timestamp.getTime())
        : new Date(update.timestamp);
      readings = [this.createRealtimeSensorReading(sensor, timestamp, update)];
    }

    this.renderSensorChart(canvas, ctx, sensor, readings);
    this.setSensorChartState(sensor.id, 'loaded');

    return this.sensorTrendCharts.get(sensor.id) ?? undefined;
  }

  private createRealtimeSensorReading(sensor: Sensor, timestamp: Date, update: SensorDataUpdate): SensorReading {
    return {
      id: `rt-${sensor.id}-${timestamp.getTime()}`,
      sensorId: sensor.id.toString(),
      sensorNome: sensor.name,
      sensorTipo: sensor.type,
      maquinaNome: sensor.machineName,
      linhaNome: sensor.productionLineName || '',
      valor: update.value,
      unidadeMedida: sensor.unit || '',
      timestamp,
      emAlerta: update.isAlert,
      alertaMinimo: sensor.minValue,
      alertaMaximo: sensor.maxValue
    };
  }

  private getSortedSensorReadings(sensorId: number): SensorReading[] {
    return this.historyService.readings()
      .filter(r => r.sensorId === sensorId.toString())
      .sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime());
  }

  private setSensorChartState(sensorId: number, state: 'loading' | 'loaded' | 'no-data' | 'error'): void {
    this.sensorChartState.update(existing => {
      const next = new Map(existing);
      next.set(sensorId, state);
      return next;
    });
  }

  private getLabelTime(label: Date | number | string): number {
    if (label instanceof Date) {
      return label.getTime();
    }

    if (typeof label === 'number') {
      return label;
    }

    if (typeof label === 'string') {
      const parsed = new Date(label);
      const value = parsed.getTime();
      return Number.isNaN(value) ? Number.NEGATIVE_INFINITY : value;
    }

    return Number.NEGATIVE_INFINITY;
  }

  ngAfterViewInit(): void {
    setTimeout(() => {
      this.createAllCharts();
    }, 100);
  }

  private createAllCharts(): void {
    this.createLineStatusChart();
    this.createMachineStatusChart();
    this.createSensorTypeChart();
    this.createSensorStatusChart();
  }

  private createLineStatusChart(): void {
    if (!this.lineStatusChart) return;
    this.destroyChart(this.lineStatusChartInstance);
    const lines = this.productionLines();
    const activeCount = lines.filter(l => l.isActive).length;
    const inactiveCount = lines.length - activeCount;
    
    if (lines.length === 0) return;
    const ctx = this.lineStatusChart.nativeElement.getContext('2d');
    if (!ctx) return;
    const config: ChartConfiguration = {
      type: 'doughnut',
      data: {
        labels: ['Ativas', 'Inativas'],
        datasets: [{
          data: [activeCount, inactiveCount],
          backgroundColor: ['rgb(34, 197, 94)', 'rgb(156, 163, 175)'],
          borderWidth: 2,
          borderColor: '#ffffff'
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { position: 'bottom' } }
      }
    };
    this.lineStatusChartInstance = new Chart(ctx, config);
  }

  private createMachineStatusChart(): void {
    if (!this.machineStatusChart) return;
    this.destroyChart(this.machineStatusChartInstance);
    const machines = this.machines();
    const activeCount = machines.filter(m => m.isActive).length;
    const inactiveCount = machines.length - activeCount;
    
    if (machines.length === 0) return;
    const ctx = this.machineStatusChart.nativeElement.getContext('2d');
    if (!ctx) return;
    const config: ChartConfiguration = {
      type: 'doughnut',
      data: {
        labels: ['Ativas', 'Inativas'],
        datasets: [{
          data: [activeCount, inactiveCount],
          backgroundColor: ['rgb(34, 197, 94)', 'rgb(156, 163, 175)'],
          borderWidth: 2,
          borderColor: '#ffffff'
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { position: 'bottom' } }
      }
    };
    this.machineStatusChartInstance = new Chart(ctx, config);
  }

  private createSensorTypeChart(): void {
    if (!this.sensorTypeChart) return;
    this.destroyChart(this.sensorTypeChartInstance);
    const sensors = this.sensors();
    const typeCounts: Record<string, number> = {};
    sensors.forEach(s => {
      typeCounts[s.type] = (typeCounts[s.type] || 0) + 1;
    });
    if (Object.keys(typeCounts).length === 0) return;
    const ctx = this.sensorTypeChart.nativeElement.getContext('2d');
    if (!ctx) return;
    const config: ChartConfiguration = {
      type: 'bar',
      data: {
        labels: Object.keys(typeCounts),
        datasets: [{
          label: 'Quantidade',
          data: Object.values(typeCounts),
          backgroundColor: 'rgba(0, 31, 63, 0.8)',
          borderColor: 'rgb(0, 31, 63)',
          borderWidth: 1
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: {
          y: { beginAtZero: true, ticks: { stepSize: 1 } }
        }
      }
    };
    this.sensorTypeChartInstance = new Chart(ctx, config);
  }

  private createSensorStatusChart(): void {
    if (!this.sensorStatusChart) return;
    this.destroyChart(this.sensorStatusChartInstance);
    const sensors = this.sensors();
    const activeCount = sensors.filter(s => s.isActive).length;
    const inactiveCount = sensors.length - activeCount;
    
    if (sensors.length === 0) return;
    const ctx = this.sensorStatusChart.nativeElement.getContext('2d');
    if (!ctx) return;
    const config: ChartConfiguration = {
      type: 'doughnut',
      data: {
        labels: ['Ativos', 'Inativos'],
        datasets: [{
          data: [activeCount, inactiveCount],
          backgroundColor: ['rgb(34, 197, 94)', 'rgb(156, 163, 175)'],
          borderWidth: 2,
          borderColor: '#ffffff'
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { position: 'bottom' } }
      }
    };
    this.sensorStatusChartInstance = new Chart(ctx, config);
  }

  private destroyChart(chart?: Chart): void {
    if (chart) { chart.destroy(); }
  }

  protected getLineStats(linhaId: number): { maquinas: number; sensores: number } {
    const maquinas = this.machines().filter(m => m.productionLineId === linhaId);
    const sensores = this.sensors().filter(s => s.machineId && 
      this.machines().find(m => m.id === s.machineId)?.productionLineId === linhaId);
    return { maquinas: maquinas.length, sensores: sensores.length };
  }

  protected formatDate(date: Date | undefined): string {
    if (!date) return '-';
    return new Date(date).toLocaleDateString('pt-BR');
  }

  protected formatDateTime(date: Date | undefined): string {
    if (!date) return '-';
    return new Date(date).toLocaleString('pt-BR');
  }

  protected getLinhaStatusClass(isActive: boolean): string {
    return isActive ? 'badge-success' : 'badge-ghost';
  }

  protected getMaquinaStatusClass(isActive: boolean): string {
    return isActive ? 'badge-success' : 'badge-ghost';
  }

  protected getSensorStatusClass(isActive: boolean): string {
    return isActive ? 'badge-success' : 'badge-ghost';
  }

  // Navigation methods
  protected goToOverview(): void {
    this.selectedLine.set(null);
    this.selectedMachine.set(null);
    this.viewMode.set('overview');
    this.destroyAllCharts();
    setTimeout(() => this.createAllCharts(), 50);
  }

  protected goToLine(line: ProductionLine): void {
    this.selectedLine.set(line);
    this.selectedMachine.set(null);
    this.viewMode.set('line');
    this.destroyAllCharts();
    
    // Subscribe to this production line's updates via SignalR
    this.signalRService.subscribeToProductionLine(line.id);
    
    setTimeout(() => this.createMachineCharts(), 50);
  }

  protected goToMachine(machine: Machine): void {
    this.selectedMachine.set(machine);
    this.viewMode.set('machine');
    this.destroyAllCharts();
    
    // Subscribe to this machine's updates via SignalR
    this.signalRService.subscribeToMachine(machine.id);
    
    setTimeout(() => this.createSensorCharts(), 50);
  }

  private destroyAllCharts(): void {
    this.destroyChart(this.lineStatusChartInstance);
    this.destroyChart(this.machineStatusChartInstance);
    this.destroyChart(this.sensorTypeChartInstance);
    this.destroyChart(this.sensorStatusChartInstance);
    // Destroy all sensor trend charts
    this.sensorTrendCharts.forEach(chart => this.destroyChart(chart));
    this.sensorTrendCharts.clear();
  }

  private createMachineCharts(): void {
    // Will be implemented for machine-level charts
    console.log('Creating machine charts for line:', this.selectedLine()?.name);
  }

  private createSensorCharts(): void {
    // Destroy existing sensor charts
    this.sensorTrendCharts.forEach(chart => this.destroyChart(chart));
    this.sensorTrendCharts.clear();
    
    // Clear old sensor readings from history service to prevent memory buildup
    // This will be repopulated as we load each sensor
    
    // Create charts for each sensor after DOM update
    setTimeout(() => {
      const sensors = this.filteredSensors();
      sensors.forEach((sensor, index) => {
        if (index < 6) { // Limit to first 6 sensors for performance
          this.createSensorTrendChart(sensor);
        }
      });
    }, 100);
  }

  private createSensorTrendChart(sensor: Sensor): void {
    try {
      // Set loading state
      this.sensorChartState.update(state => {
        const newState = new Map(state);
        newState.set(sensor.id, 'loading');
        return newState;
      });

      const canvasId = `sensorChart${sensor.id}`;
      const canvas = document.getElementById(canvasId) as HTMLCanvasElement;
      if (!canvas) {
        console.warn(`Canvas not found for sensor ${sensor.id}`);
        return;
      }

      const ctx = canvas.getContext('2d');
      if (!ctx) {
        console.warn(`Could not get 2D context for sensor ${sensor.id}`);
        return;
      }

      // Get time range
      const now = new Date();
      const timeRangeMs = this.getTimeRangeInMs();
      const startDate = new Date(now.getTime() - timeRangeMs);

      // Load real sensor readings from API
      this.historyService.loadSensorReadingsById(sensor.id, startDate, now, 500).subscribe({
        next: () => {
          try {
            // Get the loaded readings from the signal and sort chronologically
            const allReadings = this.historyService.readings();
            const sensorReadings = allReadings
              .filter(r => r.sensorId === sensor.id.toString())
              .sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime());
            
            if (sensorReadings.length === 0) {
              console.warn(`No historical data found for sensor: ${sensor.name}`);
              this.sensorChartState.update(state => {
                const newState = new Map(state);
                newState.set(sensor.id, 'no-data');
                return newState;
              });
              return;
            }

            console.log(`Loaded ${sensorReadings.length} readings for sensor: ${sensor.name}`);
            this.renderSensorChart(canvas, ctx, sensor, sensorReadings);
            this.sensorChartState.update(state => {
              const newState = new Map(state);
              newState.set(sensor.id, 'loaded');
              return newState;
            });
          } catch (renderError) {
            console.error(`Error rendering chart for sensor ${sensor.name}:`, renderError);
            this.sensorChartState.update(state => {
              const newState = new Map(state);
              newState.set(sensor.id, 'error');
              return newState;
            });
          }
        },
        error: (error) => {
          console.error(`Error loading sensor data for ${sensor.name}:`, error);
          this.sensorChartState.update(state => {
            const newState = new Map(state);
            newState.set(sensor.id, 'error');
            return newState;
          });
        }
      });
    } catch (error) {
      console.error(`Fatal error creating chart for sensor ${sensor.name}:`, error);
      // Continue to next sensor - don't let one failure stop all charts
    }
  }

  private renderSensorChart(
    canvas: HTMLCanvasElement,
    ctx: CanvasRenderingContext2D,
    sensor: Sensor,
    sensorReadings: SensorReading[]
  ): void {
    try {
      const timeUnit = this.getTimeUnit();
      const userLocale = navigator.language || 'pt-BR';
      const userTimeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;

      const tooltipFormatter = new Intl.DateTimeFormat(userLocale, {
        timeZone: userTimeZone,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: false
      });

      // Prepare chart data in chronological order
      const sortedReadings = [...sensorReadings].sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime());
      const labels = sortedReadings.map(r => r.timestamp.getTime());
      const values = sortedReadings.map(r => r.valor);
      const alertPoints = sortedReadings.map(r => r.emAlerta ? r.valor : null);

      // Don't create chart if no data
      if (labels.length === 0 || values.length === 0) {
        console.warn(`No data to display for sensor: ${sensor.name}`);
        return;
      }

    // Create datasets
    const datasets: any[] = [
      {
        label: 'Valor',
        data: values,
        borderColor: 'rgb(0, 31, 63)',
        backgroundColor: 'rgba(0, 31, 63, 0.1)',
        borderWidth: 2,
        fill: true,
        tension: 0.4,
        pointRadius: 0,
        pointHoverRadius: 5,
        spanGaps: false, // Don't connect points across gaps
        segment: {
          borderColor: (ctx: any) => {
            // Make line transparent if skipping over null values
            return ctx.p0.skip || ctx.p1.skip ? 'transparent' : 'rgb(0, 31, 63)';
          }
        }
      }
    ];

    // Add alert points
    if (alertPoints.some(p => p !== null)) {
      datasets.push({
        label: 'Alertas',
        data: alertPoints,
        borderColor: 'rgb(239, 68, 68)',
        backgroundColor: 'rgb(239, 68, 68)',
        borderWidth: 0,
        pointRadius: 5,
        pointStyle: 'triangle',
        showLine: false
      });
    }

    // Add threshold lines if defined
    if (sensor.minValue !== undefined) {
      datasets.push({
        label: 'Mínimo',
        data: Array(labels.length).fill(sensor.minValue),
        borderColor: 'rgb(251, 146, 60)',
        borderWidth: 2,
        borderDash: [5, 5],
        pointRadius: 0,
        fill: false
      });
    }

    if (sensor.maxValue !== undefined) {
      datasets.push({
        label: 'Máximo',
        data: Array(labels.length).fill(sensor.maxValue),
        borderColor: 'rgb(251, 146, 60)',
        borderWidth: 2,
        borderDash: [5, 5],
        pointRadius: 0,
        fill: false
      });
    }

    const config: ChartConfiguration = {
      type: 'line',
      data: {
        labels,
        datasets
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: {
          mode: 'index',
          intersect: false,
        },
        plugins: {
          legend: {
            position: 'top',
            labels: {
              usePointStyle: true,
              padding: 10,
              font: { size: 11 }
            }
          },
          tooltip: {
            callbacks: {
              title: (context) => {
                const parsedValue = context[0]?.parsed?.x;
                let timeValue: number | undefined;

                if (typeof parsedValue === 'number' && !Number.isNaN(parsedValue)) {
                  timeValue = parsedValue;
                } else {
                  const rawLabel = context[0]?.chart?.data?.labels?.[context[0].dataIndex] as unknown;
                  const fallback = this.getLabelTime(rawLabel as Date | number | string);
                  timeValue = Number.isFinite(fallback) ? fallback : undefined;
                }

                return timeValue === undefined
                  ? ''
                  : tooltipFormatter.format(new Date(timeValue));
              },
              label: (context) => {
                const label = context.dataset.label || '';
                const value = context.parsed.y?.toFixed(2) || '';
                return `${label}: ${value} ${sensor.unit || ''}`;
              }
            }
          }
        },
        scales: {
          x: {
            type: 'time',
            time: {
              unit: timeUnit,
              displayFormats: {
                hour: 'HH:mm',
                day: 'dd/MM',
                week: 'dd/MM'
              }
            },
            title: {
              display: true,
              text: 'Tempo'
            },
            ticks: {
              source: 'data',
              maxRotation: 45,
              minRotation: 0
            }
          },
          y: {
            title: {
              display: true,
              text: sensor.unit || 'Valor'
            },
            beginAtZero: false
          }
        }
      }
    };

    const chart = new Chart(ctx, config);
    this.sensorTrendCharts.set(sensor.id, chart);
    } catch (error) {
      console.error(`Error rendering chart for sensor ${sensor.name}:`, error);
      // Don't throw - allow other charts to render
    }
  }

  private getTimeRangeInMs(): number {
    const range = this.timeRange();
    switch (range) {
      case '1h': return 60 * 60 * 1000;
      case '24h': return 24 * 60 * 60 * 1000;
      case '7d': return 7 * 24 * 60 * 60 * 1000;
      case '30d': return 30 * 24 * 60 * 60 * 1000;
      default: return 24 * 60 * 60 * 1000;
    }
  }

  private getTimeUnit(): 'hour' | 'day' | 'week' {
    const range = this.timeRange();
    switch (range) {
      case '1h': return 'hour';
      case '24h': return 'hour';
      case '7d': return 'day';
      case '30d': return 'day';
      default: return 'hour';
    }
  }

  // Time range methods
  protected setTimeRange(range: TimeRange): void {
    this.timeRange.set(range);
    // Refresh charts with new time range
    const mode = this.viewMode();
    if (mode === 'overview') {
      this.destroyAllCharts();
      setTimeout(() => this.createAllCharts(), 50);
    } else if (mode === 'line') {
      this.destroyAllCharts();
      setTimeout(() => this.createMachineCharts(), 50);
    } else if (mode === 'machine') {
      this.destroyAllCharts();
      setTimeout(() => this.createSensorCharts(), 50);
    }
  }

  protected getTimeRangeLabel(): string {
    const range = this.timeRange();
    switch (range) {
      case '1h': return 'Última Hora';
      case '24h': return 'Últimas 24 Horas';
      case '7d': return 'Últimos 7 Dias';
      case '30d': return 'Últimos 30 Dias';
      default: return 'Últimas 24 Horas';
    }
  }

  // Helper methods for line cards
  protected getLineEfficiency(line: ProductionLine): number {
    const machines = this.machines().filter(m => m.productionLineId === line.id);
    if (machines.length === 0) return 0;
    const activeMachines = machines.filter(m => m.isActive).length;
    return Math.round((activeMachines / machines.length) * 100);
  }

  protected getLineHealthStatus(line: ProductionLine): 'healthy' | 'warning' | 'critical' | 'offline' {
    if (!line.isActive) return 'offline';
    const efficiency = this.getLineEfficiency(line);
    if (efficiency >= 80) return 'healthy';
    if (efficiency >= 50) return 'warning';
    return 'critical';
  }

  protected getMachineHealthStatus(machine: Machine): 'healthy' | 'warning' | 'critical' | 'offline' {
    if (!machine.isActive) return 'offline';
    const sensors = this.sensors().filter(s => s.machineId === machine.id);
    if (sensors.length === 0) return 'offline';
    const activeSensors = sensors.filter(s => s.isActive).length;
    const efficiency = (activeSensors / sensors.length) * 100;
    if (efficiency >= 80) return 'healthy';
    if (efficiency >= 50) return 'warning';
    return 'critical';
  }

  protected getSensorChartState(sensorId: number): 'loading' | 'loaded' | 'no-data' | 'error' | undefined {
    return this.sensorChartState().get(sensorId);
  }

  protected getActiveSensorCount(machineId: number): number {
    return this.sensors().filter(s => s.machineId === machineId && s.isActive).length;
  }

  protected isSensorInRange(sensor: Sensor): boolean {
    if (!sensor.isActive || sensor.lastValue === undefined) return false;
    const min = sensor.minValue ?? Number.NEGATIVE_INFINITY;
    const max = sensor.maxValue ?? Number.POSITIVE_INFINITY;
    return sensor.lastValue >= min && sensor.lastValue <= max;
  }

  protected isSensorOutOfRange(sensor: Sensor): boolean {
    if (!sensor.isActive || sensor.lastValue === undefined) return false;
    return !this.isSensorInRange(sensor);
  }

  // DEPRECATED: Mock data generation no longer used - showing honest data availability instead
  // private generateSensorTrendData(sensor: Sensor, startDate: Date, endDate: Date): SensorReading[] {
  //   const readings: SensorReading[] = [];
  //   const intervalMs = 5 * 60 * 1000; // 5 minutes
  //   const currentTime = startDate.getTime();
  //   const endTime = endDate.getTime();

  //   // Generate readings at 5-minute intervals
  //   for (let time = currentTime; time <= endTime; time += intervalMs) {
  //     const baseValue = sensor.lastValue ?? ((sensor.minValue ?? 0) + (sensor.maxValue ?? 100)) / 2;
  //     const range = (sensor.maxValue ?? 100) - (sensor.minValue ?? 0);
  //     const variation = (Math.random() - 0.5) * range * 0.3;
  //     const value = baseValue + variation;

  //     const isAlert = (sensor.minValue !== undefined && value < sensor.minValue) ||
  //                     (sensor.maxValue !== undefined && value > sensor.maxValue);

  //     readings.push({
  //       id: `mock-${sensor.id}-${time}`,
  //       sensorId: sensor.id.toString(),
  //       sensorNome: sensor.name,
  //       sensorTipo: sensor.type,
  //       maquinaNome: sensor.machineName || 'Unknown',
  //       linhaNome: sensor.productionLineName || 'Unknown',
  //       valor: value,
  //       unidadeMedida: sensor.unit || '',
  //       timestamp: new Date(time),
  //       emAlerta: isAlert,
  //       alertaMinimo: sensor.minValue,
  //       alertaMaximo: sensor.maxValue
  //     });
  //   }

  //   return readings;
  // }
}
