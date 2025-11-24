import { Component, computed, signal, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MachineService } from '../../../core/services/machine.service';
import type { Machine } from '../../../models/machine.model';
import { MachineForm } from '../machine-form/machine-form';

@Component({
  selector: 'app-machine-list',
  imports: [CommonModule, FormsModule, MachineForm],
  templateUrl: './machine-list.html',
  styleUrl: './machine-list.css'
})
export class MachineList implements OnInit {
  private readonly machineService = inject(MachineService);
  
  protected readonly machines = signal<Machine[]>([]);
  protected readonly searchTerm = signal('');
  protected readonly statusFilter = signal<'TODOS' | 'ACTIVE' | 'INACTIVE'>('TODOS');
  protected readonly selectedMachine = signal<Machine | null>(null);
  protected readonly showForm = signal(false);
  protected readonly showDeleteModal = signal(false);
  protected readonly machineToDelete = signal<Machine | null>(null);

  ngOnInit(): void {
    this.loadMachines();
  }

  private loadMachines(): void {
    this.machineService.getMachines().subscribe({
      next: (data) => this.machines.set(data),
      error: (err) => console.error('Error loading machines:', err)
    });
  }

  protected readonly filteredMachines = computed(() => {
    let filtered = this.machines();

    // Filter by search term
    const search = this.searchTerm().toLowerCase();
    if (search) {
      filtered = filtered.filter(m =>
        m.name.toLowerCase().includes(search) ||
        m.productionLineName.toLowerCase().includes(search) ||
        (m.manufacturer?.toLowerCase() || '').includes(search) ||
        (m.model?.toLowerCase() || '').includes(search)
      );
    }

    // Filter by status
    const status = this.statusFilter();
    if (status === 'ACTIVE') {
      filtered = filtered.filter(m => m.isActive);
    } else if (status === 'INACTIVE') {
      filtered = filtered.filter(m => !m.isActive);
    }

    return filtered;
  });

  protected readonly stats = computed(() => {
    const machines = this.machines();
    return {
      total: machines.length,
      active: machines.filter(m => m.isActive).length,
      inactive: machines.filter(m => !m.isActive).length
    };
  });

  protected viewDetails(machine: Machine): void {
    this.selectedMachine.set(machine);
  }

  protected closeDetails(): void {
    this.selectedMachine.set(null);
  }

  protected openForm(machine?: Machine): void {
    if (machine) {
      this.selectedMachine.set(machine);
    }
    this.showForm.set(true);
  }

  protected closeForm(): void {
    this.showForm.set(false);
    this.selectedMachine.set(null);
  }

  protected saveMachine(dto: any): void {
    const machine = this.selectedMachine();
    
    if (machine) {
      // Update existing machine
      this.machineService.updateMachine(machine.id, dto).subscribe({
        next: () => {
          this.loadMachines();
          this.closeForm();
        },
        error: (err) => console.error('Error updating machine:', err)
      });
    } else {
      // Create new machine
      this.machineService.createMachine(dto).subscribe({
        next: () => {
          this.loadMachines();
          this.closeForm();
        },
        error: (err) => console.error('Error creating machine:', err)
      });
    }
  }

  protected confirmDelete(machine: Machine): void {
    this.machineToDelete.set(machine);
    this.showDeleteModal.set(true);
  }

  protected cancelDelete(): void {
    this.showDeleteModal.set(false);
    this.machineToDelete.set(null);
  }

  protected deleteMachine(): void {
    const machine = this.machineToDelete();
    if (machine) {
      this.machineService.deleteMachine(machine.id).subscribe({
        next: () => {
          this.loadMachines();
          this.showDeleteModal.set(false);
          this.machineToDelete.set(null);
          if (this.selectedMachine()?.id === machine.id) {
            this.selectedMachine.set(null);
          }
        },
        error: (err) => console.error('Error deleting machine:', err)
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
