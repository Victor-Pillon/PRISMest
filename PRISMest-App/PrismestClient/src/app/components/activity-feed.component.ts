import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HistoryService } from '../../core/services/history.service';
import type { SystemEvent } from '../../models/history.model';

@Component({
  selector: 'app-activity-feed',
  imports: [CommonModule],
  template: `
    <div class="card bg-base-100 shadow-xl">
      <div class="card-body p-4">
        <div class="flex justify-between items-center mb-3">
          <h3 class="card-title text-lg">
            <span class="text-xl mr-2">📋</span>
            Atividade Recente
          </h3>
          <button class="btn btn-xs btn-ghost" (click)="refresh()">
            <span class="text-lg">🔄</span>
          </button>
        </div>

        <!-- Loading State -->
        @if (loading()) {
          <div class="flex justify-center items-center py-8">
            <span class="loading loading-spinner loading-md"></span>
          </div>
        }

        <!-- Events List -->
        @if (!loading() && events().length > 0) {
          <div class="space-y-2 max-h-96 overflow-y-auto">
            @for (event of events(); track event.id) {
              <div class="alert py-2 px-3"
                   [class.alert-error]="event.severidade === 'Crítico'"
                   [class.alert-warning]="event.severidade === 'Alto' || event.severidade === 'Médio'"
                   [class.alert-info]="event.severidade === 'Baixo' || event.severidade === 'Informação'"
                   [class.opacity-60]="event.resolvido">
                <div class="flex-1">
                  <div class="flex items-start justify-between gap-2">
                    <div class="flex-1 min-w-0">
                      <div class="flex items-center gap-2 flex-wrap">
                        <span class="font-semibold text-sm">{{ event.titulo }}</span>
                        <span class="badge badge-xs" 
                              [class.badge-error]="event.severidade === 'Crítico'"
                              [class.badge-warning]="event.severidade === 'Alto'"
                              [class.badge-info]="event.severidade === 'Médio' || event.severidade === 'Baixo'"
                              [class.badge-ghost]="event.severidade === 'Informação'">
                          {{ event.severidade }}
                        </span>
                        <span class="badge badge-xs badge-outline">{{ event.tipo }}</span>
                        @if (event.resolvido) {
                          <span class="badge badge-xs badge-success">✓ Resolvido</span>
                        }
                      </div>
                      <p class="text-xs opacity-70 mt-1 truncate">{{ event.descricao }}</p>
                      <div class="flex items-center gap-3 mt-1 text-xs opacity-60">
                        <span>{{ formatTimestamp(event.timestamp) }}</span>
                        @if (event.origemNome) {
                          <span>• {{ event.origemNome }}</span>
                        }
                      </div>
                    </div>
                    @if (!event.resolvido && canResolve()) {
                      <button class="btn btn-xs btn-ghost" 
                              (click)="resolveEvent(event)"
                              title="Marcar como resolvido">
                        ✓
                      </button>
                    }
                  </div>
                </div>
              </div>
            }
          </div>
        }

        <!-- Empty State -->
        @if (!loading() && events().length === 0) {
          <div class="text-center py-8 text-base-content/60">
            <div class="text-4xl mb-2">✅</div>
            <p class="text-sm">Nenhum evento recente</p>
          </div>
        }

        <!-- View All Link -->
        @if (events().length > 0) {
          <div class="mt-3 text-center">
            <a routerLink="/historico" class="link link-primary text-xs">
              Ver todo histórico →
            </a>
          </div>
        }
      </div>
    </div>
  `,
  styles: [`
    :host {
      display: block;
    }
  `]
})
export class ActivityFeedComponent implements OnInit {
  private historyService = inject(HistoryService);
  
  protected readonly loading = signal(false);
  protected readonly events = computed(() => {
    return this.historyService.events().slice(0, 10); // Show last 10 events
  });

  ngOnInit(): void {
    this.loadEvents();
  }

  protected loadEvents(): void {
    this.loading.set(true);
    const endDate = new Date();
    const startDate = new Date(endDate.getTime() - 24 * 60 * 60 * 1000); // Last 24 hours

    this.historyService.loadSystemEvents({
      dataInicio: startDate,
      dataFim: endDate
    }).subscribe({
      next: () => {
        this.loading.set(false);
      },
      error: (error) => {
        console.error('Error loading events:', error);
        this.loading.set(false);
      }
    });
  }

  protected refresh(): void {
    this.loadEvents();
  }

  protected resolveEvent(event: SystemEvent): void {
    const user = 'current-user'; // TODO: Get from auth service
    this.historyService.resolveEvent(event.id, user, 'Resolvido via dashboard').subscribe({
      next: () => {
        console.log('Event resolved:', event.id);
      },
      error: (error) => {
        console.error('Error resolving event:', error);
      }
    });
  }

  protected formatTimestamp(date: Date): string {
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    
    if (diffMins < 1) return 'Agora';
    if (diffMins < 60) return `${diffMins}min atrás`;
    
    const diffHours = Math.floor(diffMins / 60);
    if (diffHours < 24) return `${diffHours}h atrás`;
    
    const diffDays = Math.floor(diffHours / 24);
    if (diffDays < 7) return `${diffDays}d atrás`;
    
    return date.toLocaleDateString('pt-BR');
  }

  protected canResolve(): boolean {
    // TODO: Check user role from auth service
    return true; // For now, allow all users
  }
}
