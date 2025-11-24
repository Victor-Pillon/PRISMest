import { Component, signal, inject, computed, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { DeviceApiService } from '../../../core/services/device.service';
import { DeviceDto, DeviceStatusEnum } from '../../../models/device.model';
import { FormsModule } from '@angular/forms';

@Component({
  selector: 'app-device-list',
  templateUrl: './device-list.html',
  styleUrl: './device-list.css',
  standalone: true,
  imports: [CommonModule, FormsModule],
})
export class DeviceList implements OnInit {
  private readonly deviceApiService = inject(DeviceApiService);
  private readonly router = inject(Router);

  protected readonly devices = signal<DeviceDto[]>([]);
  protected readonly loading = signal(false);
  protected readonly error = signal<string | null>(null);

  protected readonly searchTerm = signal('');
  protected readonly statusFilter = signal<string>('ALL');
  protected readonly activeFilter = signal<'ALL' | 'ACTIVE' | 'INACTIVE'>('ALL');

  protected readonly DeviceStatus = DeviceStatusEnum;

  protected readonly filteredDevices = computed(() => {
    let filtered = this.devices();

    // Filter by status
    const statusValue = this.statusFilter();
    if (statusValue !== 'ALL') {
      filtered = filtered.filter(d => d.status === statusValue);
    }

    // Filter by active state
    const activeValue = this.activeFilter();
    if (activeValue === 'ACTIVE') {
      filtered = filtered.filter(d => d.isActive);
    } else if (activeValue === 'INACTIVE') {
      filtered = filtered.filter(d => !d.isActive);
    }

    // Filter by search term
    const search = this.searchTerm().toLowerCase();
    if (search) {
      filtered = filtered.filter(
        d =>
          d.name.toLowerCase().includes(search) ||
          d.deviceId.toLowerCase().includes(search) ||
          d.sensorNames.some(name => name.toLowerCase().includes(search)) ||
          d.type?.toLowerCase().includes(search)
      );
    }

    return filtered;
  });

  protected readonly stats = computed(() => ({
    total: this.devices().length,
    online: this.devices().filter(d => d.status === DeviceStatusEnum.ONLINE).length,
    offline: this.devices().filter(d => d.status === DeviceStatusEnum.OFFLINE).length,
    error: this.devices().filter(d => d.status === DeviceStatusEnum.ERROR).length,
    maintenance: this.devices().filter(d => d.status === DeviceStatusEnum.MAINTENANCE).length,
    active: this.devices().filter(d => d.isActive).length
  }));

  ngOnInit(): void {
    this.loadDevices();
  }

  protected loadDevices(status?: string): void {
    this.loading.set(true);
    this.error.set(null);

    this.deviceApiService.getDevices(status).subscribe({
      next: (devices) => {
        this.devices.set(devices);
        this.loading.set(false);
      },
      error: (err) => {
        console.error('Error loading devices:', err);
        this.error.set('Erro ao carregar dispositivos. Tente novamente.');
        this.loading.set(false);
      }
    });
  }

  protected createDevice(): void {
    this.router.navigate(['/dispositivos/novo']);
  }

  protected viewDevice(device: DeviceDto): void {
    this.router.navigate(['/dispositivos/detalhes', device.id]);
  }

  protected editDevice(device: DeviceDto): void {
    this.router.navigate(['/dispositivos/editar', device.id]);
  }

  protected deleteDevice(device: DeviceDto): void {
    if (confirm(`Tem certeza que deseja excluir o dispositivo "${device.name}"?`)) {
      this.deviceApiService.deleteDevice(device.id).subscribe({
        next: () => {
          this.loadDevices();
        },
        error: (err) => {
          console.error('Error deleting device:', err);
          alert('Erro ao excluir dispositivo. Tente novamente.');
        }
      });
    }
  }

  protected updateStatus(device: DeviceDto, newStatus: string): void {
    this.deviceApiService.updateDeviceStatus(device.id, { status: newStatus }).subscribe({
      next: () => {
        this.loadDevices();
      },
      error: (err) => {
        console.error('Error updating device status:', err);
        alert('Erro ao atualizar status do dispositivo.');
      }
    });
  }

  protected associateSensor(device: DeviceDto): void {
    this.router.navigate(['/dispositivos/editar', device.id]);
  }

  protected sendHeartbeat(device: DeviceDto): void {
    this.deviceApiService.sendHeartbeat(device.id).subscribe({
      next: () => {
        this.loadDevices();
      },
      error: (err) => {
        console.error('Error sending heartbeat:', err);
        alert('Erro ao enviar heartbeat.');
      }
    });
  }

  protected getStatusClass(status: string): string {
    switch (status) {
      case DeviceStatusEnum.ONLINE:
        return 'badge-success';
      case DeviceStatusEnum.OFFLINE:
        return 'badge-error';
      case DeviceStatusEnum.ERROR:
        return 'badge-error';
      case DeviceStatusEnum.MAINTENANCE:
        return 'badge-warning';
      default:
        return 'badge-ghost';
    }
  }

  protected getStatusText(status: string): string {
    switch (status) {
      case DeviceStatusEnum.ONLINE:
        return 'Online';
      case DeviceStatusEnum.OFFLINE:
        return 'Offline';
      case DeviceStatusEnum.ERROR:
        return 'Erro';
      case DeviceStatusEnum.MAINTENANCE:
        return 'Manutenção';
      default:
        return 'Desconhecido';
    }
  }

  protected formatDate(date?: Date): string {
    if (!date) return '-';
    const d = new Date(date);
    return new Intl.DateTimeFormat('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    }).format(d);
  }

  protected getTimeSince(date?: Date): string {
    if (!date) return 'Nunca';

    const now = Date.now();
    const then = new Date(date).getTime();
    const diff = now - then;
    const minutes = Math.floor(diff / 60000);

    if (minutes < 1) return 'Agora';
    if (minutes === 1) return '1 minuto atrás';
    if (minutes < 60) return `${minutes} minutos atrás`;

    const hours = Math.floor(minutes / 60);
    if (hours === 1) return '1 hora atrás';
    if (hours < 24) return `${hours} horas atrás`;

    const days = Math.floor(hours / 24);
    if (days === 1) return '1 dia atrás';
    return `${days} dias atrás`;
  }

  protected refreshDevices(): void {
    this.loadDevices();
  }
}
