import { Component, Input, Output, EventEmitter, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { Sensor, CreateSensorDto, UpdateSensorDto } from '../../../models/sensor.model';
import { MachineService } from '../../../core/services/machine.service';

@Component({
  selector: 'app-sensor-form',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './sensor-form.html',
  styleUrl: './sensor-form.css'
})
export class SensorForm implements OnInit {
  @Input() sensor?: Sensor;
  @Output() save = new EventEmitter<CreateSensorDto | UpdateSensorDto>();
  @Output() cancel = new EventEmitter<void>();

  private fb = inject(FormBuilder);
  private machineService = inject(MachineService);

  protected form!: FormGroup;
  protected readonly machines = signal<any[]>([]);
  
  ngOnInit(): void {
    this.initForm();
    this.loadMachines();
  }

  private initForm(): void {
    this.form = this.fb.group({
      name: [this.sensor?.name || '', [Validators.required, Validators.minLength(3)]],
      type: [this.sensor?.type || '', Validators.required],
      machineId: [this.sensor?.machineId || '', Validators.required],
      isActive: [this.sensor?.isActive ?? true],
      unit: [this.sensor?.unit || ''],
      minValue: [this.sensor?.minValue ?? null],
      maxValue: [this.sensor?.maxValue ?? null],
      description: [this.sensor?.description || '']
    });
  }

  private loadMachines(): void {
    this.machineService.getMachines().subscribe({
      next: (machines) => {
        this.machines.set(machines);
      },
      error: (error) => {
        console.error('Error loading machines:', error);
      }
    });
  }

  protected onSubmit(): void {
    if (this.form.valid) {
      const formValue = this.form.value;
      
      if (this.sensor) {
        // Update existing sensor
        const updateDto: UpdateSensorDto = {
          name: formValue.name,
          machineId: formValue.machineId,
          isActive: formValue.isActive,
          type: formValue.type || undefined,
          unit: formValue.unit || undefined,
          minValue: formValue.minValue !== null ? formValue.minValue : undefined,
          maxValue: formValue.maxValue !== null ? formValue.maxValue : undefined,
          description: formValue.description || undefined
        };
        this.save.emit(updateDto);
      } else {
        // Create new sensor
        const createDto: CreateSensorDto = {
          name: formValue.name,
          machineId: formValue.machineId,
          isActive: formValue.isActive,
          type: formValue.type || undefined,
          unit: formValue.unit || undefined,
          minValue: formValue.minValue !== null ? formValue.minValue : undefined,
          maxValue: formValue.maxValue !== null ? formValue.maxValue : undefined,
          description: formValue.description || undefined
        };
        this.save.emit(createDto);
      }
    }
  }

  protected onCancel(): void {
    this.cancel.emit();
  }
}
