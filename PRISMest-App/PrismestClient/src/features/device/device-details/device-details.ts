import { Component, signal, inject, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, ActivatedRoute } from '@angular/router';
import { DeviceApiService } from '../../../core/services/device.service';
import { DeviceDetailsDto, DeviceStatusEnum, DeviceSensorInfo } from '../../../models/device.model';

@Component({
  selector: 'app-device-details',
  templateUrl: './device-details.html',
  styleUrl: './device-details.css',
  standalone: true,
  imports: [CommonModule]
})
export class DeviceDetails implements OnInit, OnDestroy {
  private readonly deviceApiService = inject(DeviceApiService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  protected device = signal<DeviceDetailsDto | null>(null);
  protected readonly loading = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly tokenVisible = signal(false);
  protected readonly tokenCopied = signal(false);

  private refreshInterval?: number;

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('id');
    if (!id) {
      this.router.navigate(['/dispositivos']);
      return;
    }

    this.loadDevice(Number(id));

    // Auto-refresh every 30 seconds
    this.refreshInterval = window.setInterval(() => {
      this.loadDevice(Number(id));
    }, 30000);
  }

  ngOnDestroy(): void {
    if (this.refreshInterval) {
      clearInterval(this.refreshInterval);
    }
  }

  private loadDevice(id: number): void {
    this.loading.set(true);
    this.error.set(null);

    this.deviceApiService.getDeviceById(id).subscribe({
      next: (device) => {
        this.device.set(device);
        this.loading.set(false);
      },
      error: (err) => {
        console.error('Error loading device:', err);
        this.error.set('Erro ao carregar dispositivo.');
        this.loading.set(false);
      }
    });
  }

  protected updateStatus(newStatus: string): void {
    const id = this.device()?.id;
    if (!id) return;

    this.deviceApiService.updateDeviceStatus(id, { status: newStatus }).subscribe({
      next: () => {
        this.loadDevice(id);
      },
      error: (err) => {
        console.error('Error updating status:', err);
        alert('Erro ao atualizar status.');
      }
    });
  }

  protected associateSensor(): void {
    const id = this.device()?.id;
    if (id) {
      // Navigate to edit page where user can select/deselect sensors
      this.router.navigate(['/dispositivos/editar', id]);
    }
  }

  protected disassociateSensor(sensor: DeviceSensorInfo): void {
    const id = this.device()?.id;
    
    if (!id) return;

    if (confirm(`Deseja desassociar o sensor "${sensor.name}" deste dispositivo?`)) {
      this.deviceApiService.disassociateSensor(id, sensor.id).subscribe({
        next: () => {
          this.loadDevice(id);
        },
        error: (err) => {
          console.error('Error disassociating sensor:', err);
          alert('Erro ao desassociar sensor.');
        }
      });
    }
  }

  protected sendHeartbeat(): void {
    const id = this.device()?.id;
    if (!id) return;

    this.deviceApiService.sendHeartbeat(id).subscribe({
      next: () => {
        this.loadDevice(id);
        alert('Heartbeat enviado com sucesso!');
      },
      error: (err) => {
        console.error('Error sending heartbeat:', err);
        alert('Erro ao enviar heartbeat.');
      }
    });
  }

  protected deleteDevice(): void {
    const device = this.device();
    if (!device) return;

    if (confirm(`Tem certeza que deseja excluir o dispositivo "${device.name}"?`)) {
      this.deviceApiService.deleteDevice(device.id).subscribe({
        next: () => {
          this.router.navigate(['/dispositivos']);
        },
        error: (err) => {
          console.error('Error deleting device:', err);
          alert('Erro ao excluir dispositivo.');
        }
      });
    }
  }

  protected editDevice(): void {
    const id = this.device()?.id;
    if (id) {
      this.router.navigate(['/dispositivos/editar', id]);
    }
  }

  protected refresh(): void {
    const id = this.device()?.id;
    if (id) {
      this.loadDevice(id);
    }
  }

  protected goBack(): void {
    this.router.navigate(['/dispositivos']);
  }

  protected toggleTokenVisibility(): void {
    this.tokenVisible.set(!this.tokenVisible());
  }

  protected copyToken(token: string): void {
    navigator.clipboard.writeText(token).then(() => {
      this.tokenCopied.set(true);
      setTimeout(() => {
        this.tokenCopied.set(false);
      }, 3000);
    }).catch(err => {
      console.error('Failed to copy token:', err);
      alert('Erro ao copiar token. Por favor, copie manualmente.');
    });
  }

  protected refreshToken(): void {
    const device = this.device();
    if (!device) return;

    if (confirm(`⚠️ Atenção!\n\nAo regenerar o token, o token atual será invalidado e você precisará atualizar a configuração do dispositivo.\n\nTem certeza que deseja continuar?`)) {
      this.deviceApiService.refreshToken(device.id).subscribe({
        next: (response) => {
          alert(`✅ Token regenerado com sucesso!\n\nNovo token: ${response.authToken}\n\n⚠️ Copie e atualize seu dispositivo agora!`);
          this.loadDevice(device.id);
          this.tokenVisible.set(true);
        },
        error: (err) => {
          console.error('Error refreshing token:', err);
          alert('Erro ao regenerar token.');
        }
      });
    }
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
    return status;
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
}
