import { Component, computed, signal, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ProductionLineService } from '../../../core/services/production-line.service';
import type { ProductionLine } from '../../../models/production-line.model';
import { ProductionLineFormComponent } from '../production-line-form/production-line-form';

@Component({
  selector: 'app-production-line-list',
  imports: [CommonModule, FormsModule, ProductionLineFormComponent],
  templateUrl: './production-line-list.html',
  styleUrl: './production-line-list.css'
})
export class ProductionLineList implements OnInit {
  private readonly productionLineService = inject(ProductionLineService);
  
  protected readonly productionLines = signal<ProductionLine[]>([]);
  protected readonly searchTerm = signal('');
  protected readonly statusFilter = signal<'TODOS' | 'ACTIVE' | 'INACTIVE'>('TODOS');
  protected readonly selectedLine = signal<ProductionLine | null>(null);
  protected readonly showForm = signal(false);
  protected readonly showDeleteModal = signal(false);
  protected readonly lineToDelete = signal<ProductionLine | null>(null);

  ngOnInit(): void {
    this.loadProductionLines();
  }

  private loadProductionLines(): void {
    this.productionLineService.getProductionLines().subscribe({
      next: (data) => this.productionLines.set(data),
      error: (err) => console.error('Error loading production lines:', err)
    });
  }

  protected readonly filteredLines = computed(() => {
    let filtered = this.productionLines();

    // Filter by search term
    const search = this.searchTerm().toLowerCase();
    if (search) {
      filtered = filtered.filter(pl =>
        pl.name.toLowerCase().includes(search) ||
        (pl.description?.toLowerCase() || '').includes(search)
      );
    }

    // Filter by status
    const status = this.statusFilter();
    if (status === 'ACTIVE') {
      filtered = filtered.filter(pl => pl.isActive);
    } else if (status === 'INACTIVE') {
      filtered = filtered.filter(pl => !pl.isActive);
    }

    return filtered;
  });

  protected readonly stats = computed(() => {
    const lines = this.productionLines();
    return {
      total: lines.length,
      active: lines.filter(pl => pl.isActive).length,
      inactive: lines.filter(pl => !pl.isActive).length
    };
  });

  protected viewDetails(line: ProductionLine): void {
    this.selectedLine.set(line);
  }

  protected closeDetails(): void {
    this.selectedLine.set(null);
  }

  protected openForm(line?: ProductionLine): void {
    if (line) {
      this.selectedLine.set(line);
    }
    this.showForm.set(true);
  }

  protected closeForm(): void {
    this.showForm.set(false);
    this.selectedLine.set(null);
  }

  protected saveLine(dto: any): void {
    const line = this.selectedLine();
    
    console.log('Saving production line with DTO:', dto);
    
    if (line) {
      // Update existing line
      this.productionLineService.updateProductionLine(line.id, dto).subscribe({
        next: () => {
          this.loadProductionLines();
          this.closeForm();
        },
        error: (err) => {
          console.error('Error updating production line:', err);
          console.error('Error details:', err.error);
        }
      });
    } else {
      // Create new line
      this.productionLineService.createProductionLine(dto).subscribe({
        next: () => {
          this.loadProductionLines();
          this.closeForm();
        },
        error: (err) => {
          console.error('Error creating production line:', err);
          console.error('Error details:', err.error);
        }
      });
    }
  }

  protected confirmDelete(line: ProductionLine): void {
    this.lineToDelete.set(line);
    this.showDeleteModal.set(true);
  }

  protected cancelDelete(): void {
    this.showDeleteModal.set(false);
    this.lineToDelete.set(null);
  }

  protected deleteLine(): void {
    const line = this.lineToDelete();
    if (line) {
      this.productionLineService.deleteProductionLine(line.id).subscribe({
        next: () => {
          this.loadProductionLines();
          this.showDeleteModal.set(false);
          this.lineToDelete.set(null);
          if (this.selectedLine()?.id === line.id) {
            this.selectedLine.set(null);
          }
        },
        error: (err) => console.error('Error deleting production line:', err)
      });
    }
  }

  protected getStatusBadgeClass(isActive: boolean): string {
    return isActive ? 'badge-success' : 'badge-ghost';
  }

  protected getStatusLabel(isActive: boolean): string {
    return isActive ? 'Ativa' : 'Inativa';
  }

  protected formatDate(date: Date | undefined): string {
    if (!date) return '-';
    return new Date(date).toLocaleDateString('pt-BR');
  }
}
