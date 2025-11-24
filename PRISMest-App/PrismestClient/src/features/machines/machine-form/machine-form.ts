import { Component, effect, input, output, signal, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MachineService } from '../../../core/services/machine.service';
import { ProductionLineService } from '../../../core/services/production-line.service';
import { Machine, CreateMachineDto, UpdateMachineDto } from '../../../models/machine.model';

@Component({
  selector: 'app-machine-form',
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './machine-form.html',
  styleUrl: './machine-form.css'
})
export class MachineForm {
  private readonly fb = inject(FormBuilder);
  private readonly machineService = inject(MachineService);
  private readonly productionLineService = inject(ProductionLineService);

  machine = input<Machine | null>(null);
  onClose = output<void>();
  onSave = output<CreateMachineDto | UpdateMachineDto>();

  protected readonly machineForm: FormGroup;
  protected readonly productionLines = signal<any[]>([]);
  protected readonly isSubmitting = signal(false);

  constructor() {
    this.machineForm = this.fb.group({
      name: ['', [Validators.required, Validators.minLength(3)]],
      productionLineId: ['', Validators.required],
      isActive: [true],
      manufacturer: [''],
      model: [''],
      description: ['']
    });

    // Load production lines
    this.productionLineService.getProductionLines().subscribe({
      next: (lines) => {
        this.productionLines.set(lines);
      },
      error: (error) => {
        console.error('Error loading production lines:', error);
      }
    });

    // Effect to populate form when machine input changes
    effect(() => {
      const machine = this.machine();
      if (machine) {
        this.machineForm.patchValue({
          name: machine.name,
          productionLineId: machine.productionLineId,
          isActive: machine.isActive,
          manufacturer: machine.manufacturer || '',
          model: machine.model || '',
          description: machine.description || ''
        });
      }
    });
  }

  protected onSubmit(): void {
    if (this.machineForm.invalid) {
      this.machineForm.markAllAsTouched();
      return;
    }

    this.isSubmitting.set(true);
    const formValue = this.machineForm.value;

    if (this.machine()) {
      // Update existing machine
      const updateDto: UpdateMachineDto = {
        name: formValue.name,
        productionLineId: formValue.productionLineId,
        isActive: formValue.isActive,
        manufacturer: formValue.manufacturer || undefined,
        model: formValue.model || undefined,
        description: formValue.description || undefined
      };
      this.onSave.emit(updateDto);
    } else {
      // Create new machine
      const createDto: CreateMachineDto = {
        name: formValue.name,
        productionLineId: formValue.productionLineId,
        isActive: formValue.isActive,
        manufacturer: formValue.manufacturer || undefined,
        model: formValue.model || undefined,
        description: formValue.description || undefined
      };
      this.onSave.emit(createDto);
    }

    this.isSubmitting.set(false);
  }

  protected cancel(): void {
    this.onClose.emit();
  }
}
