import { Component, signal, inject, OnInit, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, ActivatedRoute } from '@angular/router';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { DeviceApiService } from '../../../core/services/device.service';
import { SensorService } from '../../../core/services/sensor.service';
import { ProductionLineService } from '../../../core/services/production-line.service';
import { MachineService } from '../../../core/services/machine.service';
import { CreateDeviceRequest, UpdateDeviceRequest, DeviceDetailsDto, DeviceCreatedDto } from '../../../models/device.model';
import { Sensor } from '../../../models/sensor.model';
import { ProductionLine } from '../../../models/production-line.model';
import { Machine } from '../../../models/machine.model';

@Component({
  selector: 'app-device-form',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  styleUrl: './device-form.css',
  templateUrl: './device-form.html'
})
export class DeviceForm implements OnInit {
  private readonly deviceApiService = inject(DeviceApiService);
  private readonly sensorService = inject(SensorService);
  private readonly productionLineService = inject(ProductionLineService);
  private readonly machineService = inject(MachineService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly fb = inject(FormBuilder);

  protected form!: FormGroup;
  protected readonly loading = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly isEditMode = signal(false);
  protected readonly deviceId = signal<number | null>(null);
  protected readonly sensors = signal<Sensor[]>([]);
  protected readonly productionLines = signal<ProductionLine[]>([]);
  protected readonly machines = signal<Machine[]>([]);
  protected readonly selectedSensorIds = signal<number[]>([]);
  protected readonly createdDevice = signal<DeviceCreatedDto | null>(null);
  protected readonly tokenCopied = signal(false);

  // Filters
  protected readonly productionLineFilter = signal<number | null>(null);
  protected readonly machineFilter = signal<number | null>(null);

  // Computed filtered lists
  protected readonly filteredMachines = computed(() => {
    const lineId = this.productionLineFilter();
    if (!lineId) return this.machines();
    return this.machines().filter(m => m.productionLineId === lineId);
  });

  protected readonly filteredSensors = computed(() => {
    let filtered = this.sensors();
    
    const lineId = this.productionLineFilter();
    console.log('Filtering by lineId:', lineId);
    console.log('Total sensors:', filtered.length);
    
    if (lineId) {
      console.log('Before filter:', filtered.map(s => ({ id: s.id, name: s.name, productionLineId: s.productionLineId })));
      filtered = filtered.filter(s => s.productionLineId === lineId);
      console.log('After filter by line:', filtered.length);
    }
    
    const machineId = this.machineFilter();
    if (machineId) {
      filtered = filtered.filter(s => s.machineId === machineId);
      console.log('After filter by machine:', filtered.length);
    }
    
    return filtered;
  });

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('id');
    if (id) {
      this.isEditMode.set(true);
      this.deviceId.set(Number(id));
      this.loadDevice(Number(id));
    }

    this.initForm();
    this.loadProductionLines();
    this.loadMachines();
    this.loadSensors();
  }

  private initForm(): void {
    this.form = this.fb.group({
      name: ['', [Validators.required, Validators.minLength(3), Validators.maxLength(100)]],
      deviceId: ['', this.isEditMode() ? [] : [Validators.required]],
      type: [''],
      description: [''],
      manufacturer: [''],
      model: [''],
      serialNumber: [''],
      firmwareVersion: [''],
      isActive: [true]
    });

    if (this.isEditMode()) {
      this.form.removeControl('deviceId');
    }
  }

  private loadDevice(id: number): void {
    this.loading.set(true);
    this.deviceApiService.getDeviceById(id).subscribe({
      next: (device: DeviceDetailsDto) => {
        this.form.patchValue({
          name: device.name,
          type: device.type,
          description: device.description,
          manufacturer: device.manufacturer,
          model: device.model,
          serialNumber: device.serialNumber,
          firmwareVersion: device.firmwareVersion,
          isActive: device.isActive
        });
        // Set selected sensors
        this.selectedSensorIds.set(device.sensors.map(s => s.id));
        this.loading.set(false);
      },
      error: (err) => {
        console.error('Error loading device:', err);
        this.error.set('Erro ao carregar dispositivo.');
        this.loading.set(false);
      }
    });
  }

  private loadSensors(): void {
    this.sensorService.getSensors().subscribe({
      next: (sensors) => {
        console.log('Sensors loaded:', sensors);
        console.log('Sample sensor productionLineId:', sensors[0]?.productionLineId);
        this.sensors.set(sensors);
      },
      error: (err) => {
        console.error('Error loading sensors:', err);
      }
    });
  }

  private loadProductionLines(): void {
    this.productionLineService.getProductionLines().subscribe({
      next: (lines) => {
        this.productionLines.set(lines);
      },
      error: (err) => {
        console.error('Error loading production lines:', err);
      }
    });
  }

  private loadMachines(): void {
    this.machineService.getMachines().subscribe({
      next: (machines) => {
        this.machines.set(machines);
      },
      error: (err) => {
        console.error('Error loading machines:', err);
      }
    });
  }

  protected onSubmit(): void {
    if (this.form.invalid) {
      return;
    }

    this.loading.set(true);
    this.error.set(null);

    const sensorIds = this.selectedSensorIds().length > 0 ? this.selectedSensorIds() : undefined;

    if (this.isEditMode()) {
      const request: UpdateDeviceRequest = {
        ...this.form.value,
        sensorIds
      };
      this.deviceApiService.updateDevice(this.deviceId()!, request).subscribe({
        next: () => {
          this.router.navigate(['/dispositivos']);
        },
        error: (err) => {
          console.error('Error updating device:', err);
          this.error.set(err.error?.message || 'Erro ao atualizar dispositivo.');
          this.loading.set(false);
        }
      });
    } else {
      const request: CreateDeviceRequest = {
        ...this.form.value,
        sensorIds
      };
      this.deviceApiService.createDevice(request).subscribe({
        next: (response: DeviceCreatedDto) => {
          this.loading.set(false);
          this.createdDevice.set(response);
        },
        error: (err) => {
          console.error('Error creating device:', err);
          this.error.set(err.error?.message || 'Erro ao criar dispositivo.');
          this.loading.set(false);
        }
      });
    }
  }

  protected isSelectedSensor(sensorId: number): boolean {
    return this.selectedSensorIds().includes(sensorId);
  }

  protected toggleSensor(sensorId: number): void {
    const current = this.selectedSensorIds();
    if (current.includes(sensorId)) {
      this.selectedSensorIds.set(current.filter(id => id !== sensorId));
    } else {
      this.selectedSensorIds.set([...current, sensorId]);
    }
  }

  protected clearFilters(): void {
    this.productionLineFilter.set(null);
    this.machineFilter.set(null);
  }

  protected onProductionLineFilterChange(value: string): void {
    this.productionLineFilter.set(value ? Number(value) : null);
    // Clear machine filter when production line changes
    if (this.machineFilter()) {
      const currentMachine = this.machines().find(m => m.id === this.machineFilter());
      if (currentMachine && currentMachine.productionLineId !== this.productionLineFilter()) {
        this.machineFilter.set(null);
      }
    }
  }

  protected onMachineFilterChange(value: string): void {
    this.machineFilter.set(value ? Number(value) : null);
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

  protected closeTokenModal(): void {
    this.createdDevice.set(null);
    this.router.navigate(['/dispositivos']);
  }

  protected cancel(): void {
    this.router.navigate(['/dispositivos']);
  }
}
