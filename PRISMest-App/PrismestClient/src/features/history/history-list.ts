import { Component, signal, computed, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HistoryService } from '../../core/services/history.service';
import { SensorReading, SystemEvent, EventType, EventSeverity, HistoryFilters } from '../../models/history.model';

@Component({
  selector: 'app-history-list',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './history-list.html',
  styleUrl: './history-list.css'
})
export class HistoryList {
  private historyService = inject(HistoryService);

  // Tabs
  protected activeTab = signal<'leituras' | 'eventos'>('eventos');

  // Filtros
  protected dataInicio = signal<string>('');
  protected dataFim = signal<string>('');
  protected tipoEvento = signal<EventType | ''>('');
  protected severidade = signal<EventSeverity | ''>('');
  protected apenasAlertas = signal(false);
  protected apenasNaoResolvidos = signal(true);

  // Paginação
  protected currentPage = signal(1);
  protected itemsPerPage = 50;

  // Dados
  protected readonly allReadings = this.historyService.readings;
  protected readonly allEvents = this.historyService.events;

  // Enums para template
  protected readonly EventType = EventType;
  protected readonly EventSeverity = EventSeverity;

  // Dados filtrados
  protected filteredReadings = computed(() => {
    const filters: HistoryFilters = {
      dataInicio: this.dataInicio() ? new Date(this.dataInicio()) : undefined,
      dataFim: this.dataFim() ? new Date(this.dataFim()) : undefined,
      apenasAlertas: this.apenasAlertas()
    };
    return this.historyService.getFilteredReadings(filters);
  });

  protected filteredEvents = computed(() => {
    const filters: HistoryFilters = {
      dataInicio: this.dataInicio() ? new Date(this.dataInicio()) : undefined,
      dataFim: this.dataFim() ? new Date(this.dataFim()) : undefined,
      tipo: this.tipoEvento() || undefined,
      severidade: this.severidade() || undefined,
      apenasNaoResolvidos: this.apenasNaoResolvidos()
    };
    return this.historyService.getFilteredEvents(filters);
  });

  // Paginação
  protected paginatedReadings = computed(() => {
    const start = (this.currentPage() - 1) * this.itemsPerPage;
    return this.filteredReadings().slice(start, start + this.itemsPerPage);
  });

  protected paginatedEvents = computed(() => {
    const start = (this.currentPage() - 1) * this.itemsPerPage;
    return this.filteredEvents().slice(start, start + this.itemsPerPage);
  });

  protected totalPagesReadings = computed(() => 
    Math.ceil(this.filteredReadings().length / this.itemsPerPage)
  );

  protected totalPagesEvents = computed(() => 
    Math.ceil(this.filteredEvents().length / this.itemsPerPage)
  );

  // Estatísticas
  protected readingsStats = computed(() => {
    const readings = this.filteredReadings();
    const total = readings.length;
    const alertas = readings.filter(r => r.emAlerta).length;
    return { total, alertas, normal: total - alertas };
  });

  protected eventsStats = computed(() => {
    const events = this.filteredEvents();
    const total = events.length;
    const resolvidos = events.filter(e => e.resolvido).length;
    const criticos = events.filter(e => e.severidade === EventSeverity.CRITICO).length;
    return { total, resolvidos, pendentes: total - resolvidos, criticos };
  });

  protected setActiveTab(tab: 'leituras' | 'eventos'): void {
    this.activeTab.set(tab);
    this.currentPage.set(1);
  }

  protected clearFilters(): void {
    this.dataInicio.set('');
    this.dataFim.set('');
    this.tipoEvento.set('');
    this.severidade.set('');
    this.apenasAlertas.set(false);
    this.apenasNaoResolvidos.set(false);
    this.currentPage.set(1);
  }

  protected goToPage(page: number): void {
    this.currentPage.set(page);
  }

  protected formatDateTime(date: Date): string {
    return new Date(date).toLocaleString('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  }

  protected formatDate(date: Date): string {
    return new Date(date).toLocaleDateString('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric'
    });
  }

  protected getSeverityClass(severidade: EventSeverity): string {
    const classes: Record<EventSeverity, string> = {
      [EventSeverity.CRITICO]: 'badge-error',
      [EventSeverity.ALTO]: 'badge-warning',
      [EventSeverity.MEDIO]: 'badge-info',
      [EventSeverity.BAIXO]: 'badge-success',
      [EventSeverity.INFO]: 'badge-ghost'
    };
    return classes[severidade];
  }

  protected getEventTypeClass(tipo: EventType): string {
    const classes: Record<EventType, string> = {
      [EventType.ALERTA]: 'badge-warning',
      [EventType.FALHA]: 'badge-error',
      [EventType.MANUTENCAO]: 'badge-info',
      [EventType.CALIBRACAO]: 'badge-success',
      [EventType.CONFIGURACAO]: 'badge-primary',
      [EventType.SISTEMA]: 'badge-secondary',
      [EventType.USUARIO]: 'badge-accent'
    };
    return classes[tipo];
  }
}
