import { Component, signal, inject } from '@angular/core';
import { RouterOutlet, RouterLink, RouterLinkActive } from '@angular/router';
import { CommonModule } from '@angular/common';
import { AuthService } from '../core/services/auth.service';

interface NavItem {
  label: string;
  path: string;
  icon: string;
}

interface Notification {
  id: number;
  title: string;
  message: string;
  time: string;
}

@Component({
  selector: 'app-layout',
  imports: [CommonModule, RouterOutlet, RouterLink, RouterLinkActive],
  templateUrl: './layout.html',
  styleUrl: './layout.css'
})
export class LayoutComponent {
  private readonly authService = inject(AuthService);
  
  protected readonly isDrawerOpen = signal(false);
  protected readonly title = signal('Prismest');
  protected readonly notifications = signal<Notification[]>([
    {
      id: 1,
      title: 'Sensor com alerta',
      message: 'Temperatura acima do limite na Máquina A',
      time: '5 min atrás'
    },
    {
      id: 2,
      title: 'Manutenção necessária',
      message: 'Máquina B requer manutenção preventiva',
      time: '1 hora atrás'
    },
    {
      id: 3,
      title: 'Linha de produção parada',
      message: 'Linha 2 apresentou falha no sensor principal',
      time: '2 horas atrás'
    }
  ]);

  protected readonly navItems: NavItem[] = [
    { label: 'Dashboard', path: '/dashboard', icon: '📊' },
    { label: 'Linhas de Produção', path: '/linhas', icon: '🏭' },
    { label: 'Máquinas', path: '/maquinas', icon: '⚙️' },
    { label: 'Sensores', path: '/sensores', icon: '📡' },
    { label: 'Dispositivos IoT', path: '/dispositivos', icon: '🔌' },
    { label: 'Histórico', path: '/historico', icon: '📜' },
    { label: 'Usuários', path: '/usuarios', icon: '👥' }
  ];

  protected toggleDrawer(): void {
    this.isDrawerOpen.update(value => !value);
  }

  protected closeDrawer(): void {
    this.isDrawerOpen.set(false);
  }

  protected clearNotifications(): void {
    this.notifications.set([]);
  }

  protected logout(): void {
    this.authService.logout();
  }
}
