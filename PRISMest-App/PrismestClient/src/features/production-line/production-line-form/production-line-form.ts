import { Component, effect, input, output, signal, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ProductionLineService } from '../../../core/services/production-line.service';
import { ProductionLine, CreateProductionLineDto, UpdateProductionLineDto } from '../../../models/production-line.model';

@Component({
  selector: 'app-production-line-form',
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './production-line-form.html',
  styleUrl: './production-line-form.css'
})
export class ProductionLineFormComponent {
  private readonly fb = inject(FormBuilder);
  private readonly productionLineService = inject(ProductionLineService);

  line = input<ProductionLine | null>(null);
  onClose = output<void>();
  onSave = output<CreateProductionLineDto | UpdateProductionLineDto>();

  protected readonly lineForm: FormGroup;
  protected readonly isSubmitting = signal(false);

  constructor() {
    this.lineForm = this.fb.group({
      name: ['', [Validators.required, Validators.minLength(3)]],
      description: [''],
      isActive: [true]
    });

    // Effect to populate form when line input changes
    effect(() => {
      const line = this.line();
      if (line) {
        this.lineForm.patchValue({
          name: line.name,
          description: line.description || '',
          isActive: line.isActive
        });
      }
    });
  }

  protected onSubmit(): void {
    if (this.lineForm.invalid) {
      this.lineForm.markAllAsTouched();
      return;
    }

    this.isSubmitting.set(true);
    const formValue = this.lineForm.value;

    if (this.line()) {
      // Update existing production line
      const updateDto: UpdateProductionLineDto = {
        name: formValue.name,
        isActive: formValue.isActive,
        description: formValue.description || undefined
      };
      this.onSave.emit(updateDto);
    } else {
      // Create new production line
      const createDto: CreateProductionLineDto = {
        name: formValue.name,
        isActive: formValue.isActive,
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
