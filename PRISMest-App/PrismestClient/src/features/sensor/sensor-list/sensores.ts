import { Component, computed, signal, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { BaseChartDirective } from 'ng2-charts';
import { ChartConfiguration } from 'chart.js';
import { SensorService } from '../../../core/services/sensor.service';
import type { Sensor, CreateSensorDto, UpdateSensorDto } from '../../../models/sensor.model';
import { SensorForm } from '../sensor-form/sensor-form';

@Component({
  selector: 'app-sensor-list',
  imports: [CommonModule, FormsModule, SensorForm, BaseChartDirective],
  templateUrl: './sensor-list.html',
  styleUrl: './sensor-list.css'
})
export class SensorList implements OnInit {
  private readonly sensorService = inject(SensorService);
  
  protected readonly sensors = signal<Sensor[]>([]);
  protected readonly searchTerm = signal('');
  protected readonly statusFilter = signal<'TODOS' | 'ACTIVE' | 'INACTIVE'>('TODOS');
  protected readonly typeFilter = signal<string>('TODOS');
  protected readonly selectedSensor = signal<Sensor | null>(null);
  protected readonly showForm = signal(false);
  protected readonly showDeleteModal = signal(false);
  protected readonly sensorToDelete = signal<Sensor | null>(null);

  ngOnInit(): void {
    this.loadSensors();
  }

  private loadSensors(): void {
    this.sensorService.getSensors().subscribe({
      next: (data) => this.sensors.set(data),
      error: (err) => console.error('Error loading sensors:', err)
    });
  }

  protected readonly filteredSensors = computed(() => {
    let filtered = this.sensors();

    // Filter by search term
    const search = this.searchTerm().toLowerCase();
    if (search) {
      filtered = filtered.filter(s =>
        s.name.toLowerCase().includes(search) ||
        s.machineName.toLowerCase().includes(search) ||
        s.type.toLowerCase().includes(search)
      );
    }

    // Filter by status
    const status = this.statusFilter();
    if (status === 'ACTIVE') {
      filtered = filtered.filter(s => s.isActive);
    } else if (status === 'INACTIVE') {
      filtered = filtered.filter(s => !s.isActive);
    }

    // Filter by type
    const type = this.typeFilter();
    if (type !== 'TODOS') {
      filtered = filtered.filter(s => s.type === type);
    }

    return filtered;
  });

  protected readonly stats = computed(() => {
    const sensors = this.sensors();
    return {
      total: sensors.length,
      active: sensors.filter(s => s.isActive).length,
      inactive: sensors.filter(s => !s.isActive).length,
      withAlerts: sensors.filter(s => s.lastValue && s.minValue && s.maxValue && 
        (s.lastValue < s.minValue || s.lastValue > s.maxValue)).length
    };
  });

  protected viewDetails(sensor: Sensor): void {
    this.selectedSensor.set(sensor);
  }

  protected closeDetails(): void {
    this.selectedSensor.set(null);
  }

  protected openForm(sensor?: Sensor): void {
    if (sensor) {
      this.selectedSensor.set(sensor);
    }
    this.showForm.set(true);
  }

  protected closeForm(): void {
    this.showForm.set(false);
    this.selectedSensor.set(null);
  }

  protected saveSensor(sensorData: CreateSensorDto | UpdateSensorDto): void {
    if (this.selectedSensor()) {
      this.sensorService.updateSensor(this.selectedSensor()!.id, sensorData as UpdateSensorDto).subscribe({
        next: () => {
          this.loadSensors();
          this.closeForm();
        },
        error: (err) => console.error('Error updating sensor:', err)
      });
    } else {
      this.sensorService.createSensor(sensorData as CreateSensorDto).subscribe({
        next: () => {
          this.loadSensors();
          this.closeForm();
        },
        error: (err) => console.error('Error creating sensor:', err)
      });
    }
  }

  protected confirmDelete(sensor: Sensor): void {
    this.sensorToDelete.set(sensor);
    this.showDeleteModal.set(true);
  }

  protected cancelDelete(): void {
    this.showDeleteModal.set(false);
    this.sensorToDelete.set(null);
  }

  protected deleteSensor(): void {
    const sensor = this.sensorToDelete();
    if (sensor) {
      this.sensorService.deleteSensor(sensor.id).subscribe({
        next: () => {
          this.loadSensors();
          this.showDeleteModal.set(false);
          this.sensorToDelete.set(null);
          if (this.selectedSensor()?.id === sensor.id) {
            this.selectedSensor.set(null);
          }
        },
        error: (err) => console.error('Error deleting sensor:', err)
      });
    }
  }

  protected getStatusBadgeClass(isActive: boolean): string {
    return isActive ? 'badge-success' : 'badge-ghost';
  }

  protected getStatusLabel(isActive: boolean): string {
    return isActive ? 'Ativo' : 'Inativo';
  }

  protected getTypeLabel(type: string): string {
    // Simple label formatting
    return type.charAt(0).toUpperCase() + type.slice(1).toLowerCase();
  }

  protected getTypeIcon(type: string): string {
    const icons: Record<string, string> = {
      'temperature': '🌡️',
      'pressure': '💨',
      'vibration': '〰️',
      'speed': '⚡',
      'humidity': '💧',
      'current': '⚡',
      'voltage': '🔌',
      'level': '📊',
      'flow': '🌊',
      'proximity': '📡',
      'weight': '⚖️',
      'torque': '🔧'
    };
    return icons[type.toLowerCase()] || '📡';
  }

  protected formatDate(date: Date | undefined): string {
    if (!date) return '-';
    return new Date(date).toLocaleDateString('pt-BR');
  }

  protected formatDateTime(date: Date | undefined): string {
    if (!date) return '-';
    return new Date(date).toLocaleString('pt-BR');
  }

  protected isValueInAlert(sensor: Sensor): boolean {
    if (!sensor.lastValue || !sensor.minValue || !sensor.maxValue) return false;
    return sensor.lastValue < sensor.minValue || sensor.lastValue > sensor.maxValue;
  }

  // Chart configuration for sensor history
  protected readonly chartData = computed<ChartConfiguration['data']>(() => {
    const sensor = this.selectedSensor();
    if (!sensor) {
      return {
        datasets: [],
        labels: []
      };
    }

    // Generate mock historical data (últimas 24 horas)
    const historicalData = this.generateHistoricalData(sensor);
    
    return {
      datasets: [
        {
          label: `${sensor.name} (${sensor.unit || ''})`,
          data: historicalData.values,
          borderColor: '#001f3f',
          backgroundColor: 'rgba(0, 31, 63, 0.1)',
          borderWidth: 2,
          fill: true,
          tension: 0.4,
          pointBackgroundColor: historicalData.colors,
          pointBorderColor: historicalData.colors,
          pointRadius: 4,
          pointHoverRadius: 6
        },
        ...(sensor.maxValue !== undefined && sensor.maxValue !== null ? [{
          label: 'Máximo',
          data: historicalData.timestamps.map(() => sensor.maxValue ?? null),
          borderColor: '#ef4444',
          borderWidth: 2,
          borderDash: [5, 5],
          fill: false,
          pointRadius: 0,
          pointHoverRadius: 0
        }] : []),
        ...(sensor.minValue !== undefined && sensor.minValue !== null ? [{
          label: 'Mínimo',
          data: historicalData.timestamps.map(() => sensor.minValue ?? null),
          borderColor: '#f59e0b',
          borderWidth: 2,
          borderDash: [5, 5],
          fill: false,
          pointRadius: 0,
          pointHoverRadius: 0
        }] : [])
      ],
      labels: historicalData.timestamps
    };
  });

  protected readonly chartOptions: ChartConfiguration['options'] = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        display: true,
        position: 'top',
        labels: {
          color: '#1f2937',
          font: {
            size: 12
          }
        }
      },
      tooltip: {
        mode: 'index',
        intersect: false,
        backgroundColor: '#1f2937',
        titleColor: '#ffffff',
        bodyColor: '#ffffff',
        borderColor: '#001f3f',
        borderWidth: 1
      }
    },
    scales: {
      y: {
        beginAtZero: false,
        title: {
          display: true,
          text: 'Valor',
          color: '#1f2937',
          font: {
            size: 14,
            weight: 'bold'
          }
        },
        ticks: {
          color: '#6b7280'
        },
        grid: {
          color: '#e5e7eb'
        }
      },
      x: {
        title: {
          display: true,
          text: 'Horário',
          color: '#1f2937',
          font: {
            size: 14,
            weight: 'bold'
          }
        },
        ticks: {
          color: '#6b7280'
        },
        grid: {
          color: '#e5e7eb'
        }
      }
    }
  };

  private generateHistoricalData(sensor: Sensor): {
    timestamps: string[];
    values: (number | null)[];
    colors: string[];
  } {
    const now = new Date();
    const timestamps: string[] = [];
    const values: (number | null)[] = [];
    const colors: string[] = [];
    
    // Generate data points for the last 24 hours (one point every hour)
    for (let i = 23; i >= 0; i--) {
      const time = new Date(now.getTime() - i * 60 * 60 * 1000);
      timestamps.push(time.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }));
      
      // Generate realistic values around the current value
      let value: number;
      if (sensor.lastValue !== undefined && sensor.lastValue !== null) {
        const range = (sensor.maxValue || 100) - (sensor.minValue || 0);
        const variation = range * 0.1;
        value = sensor.lastValue + (Math.random() - 0.5) * variation;
      } else {
        const min = sensor.minValue || 0;
        const max = sensor.maxValue || 100;
        value = min + Math.random() * (max - min);
      }
      
      // Round to 2 decimals
      value = Math.round(value * 100) / 100;
      values.push(value);
      
      // Determine point color based on alert range
      if (sensor.minValue && sensor.maxValue) {
        if (value < sensor.minValue || value > sensor.maxValue) {
          colors.push('#ef4444'); // Red for out of range
        } else if (
          value < sensor.minValue + (sensor.maxValue - sensor.minValue) * 0.1 ||
          value > sensor.maxValue - (sensor.maxValue - sensor.minValue) * 0.1
        ) {
          colors.push('#f59e0b'); // Orange for near limits
        } else {
          colors.push('#10b981'); // Green for normal
        }
      } else {
        colors.push('#10b981');
      }
    }
    
    return { timestamps, values, colors };
  }
}
