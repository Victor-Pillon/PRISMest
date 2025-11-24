import { Component, signal, computed, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { Router, ActivatedRoute } from '@angular/router';
import { UserService } from '../../../core/services/user.service';
import type { User, CreateUserDto, UpdateUserDto } from '../../../models/user.model';

@Component({
  selector: 'app-user-form',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './user-form.html',
  styleUrl: './user-form.css'
})
export class UserForm implements OnInit {
  private fb = inject(FormBuilder);
  private userService = inject(UserService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);

  protected userForm!: FormGroup;
  protected userId = signal<string | null>(null);
  protected isEditMode = computed(() => this.userId() !== null);
  protected roles = signal<Array<{id: string, name: string}>>([
    { id: 'Admin', name: 'Administrador' },
    { id: 'Operator', name: 'Operador' },
    { id: 'Viewer', name: 'Visualizador' }
  ]);
  protected showPassword = signal(false);
  protected showConfirmPassword = signal(false);
  protected isSubmitting = signal(false);

  ngOnInit(): void {
    this.initForm();
    
    const id = this.route.snapshot.paramMap.get('id');
    if (id) {
      this.userId.set(id);
      this.loadUser(id);
    }
  }

  private initForm(): void {
    this.userForm = this.fb.group({
      username: ['', [Validators.required, Validators.minLength(3)]],
      email: ['', [Validators.required, Validators.email]],
      fullName: [''],
      password: [''],
      confirmPassword: [''],
      roles: ['Operator', Validators.required],
      isActive: [true]
    });

    // Add password validators only for new users
    if (!this.isEditMode()) {
      this.userForm.get('password')?.setValidators([
        Validators.required,
        Validators.minLength(8)
      ]);
      this.userForm.get('confirmPassword')?.setValidators([Validators.required]);
    }

    // Add custom validator for password confirmation
    this.userForm.setValidators(this.passwordMatchValidator);
  }

  private passwordMatchValidator(control: any): { [key: string]: boolean } | null {
    const password = control.get('password')?.value;
    const confirmPassword = control.get('confirmPassword')?.value;
    
    if (password && confirmPassword && password !== confirmPassword) {
      return { passwordMismatch: true };
    }
    return null;
  }

  private loadUser(id: string): void {
    this.userService.getUserById(id).subscribe({
      next: (user) => {
        this.userForm.patchValue({
          username: user.username,
          email: user.email,
          fullName: user.fullName,
          roles: user.roles[0] || 'Operator',
          isActive: user.isActive
        });
      },
      error: (error) => {
        console.error('Error loading user:', error);
        alert('Erro ao carregar usuário.');
        this.router.navigate(['/usuarios']);
      }
    });
  }

  protected togglePasswordVisibility(): void {
    this.showPassword.update(v => !v);
  }

  protected toggleConfirmPasswordVisibility(): void {
    this.showConfirmPassword.update(v => !v);
  }

  protected onSubmit(): void {
    if (this.userForm.invalid) {
      this.userForm.markAllAsTouched();
      return;
    }

    this.isSubmitting.set(true);

    const formValue = this.userForm.value;

    if (this.isEditMode()) {
      const updateDto: UpdateUserDto = {
        email: formValue.email,
        fullName: formValue.fullName,
        roles: [formValue.roles],
        isActive: formValue.isActive
      };

      this.userService.updateUser(this.userId()!, updateDto).subscribe({
        next: () => {
          this.router.navigate(['/usuarios']);
        },
        error: (error) => {
          console.error('Error updating user:', error);
          alert(error.error?.message || 'Erro ao atualizar usuário. Tente novamente.');
          this.isSubmitting.set(false);
        }
      });
    } else {
      const createDto: CreateUserDto = {
        username: formValue.username,
        email: formValue.email,
        password: formValue.password,
        fullName: formValue.fullName,
        roles: [formValue.roles]
      };

      this.userService.createUser(createDto).subscribe({
        next: () => {
          this.router.navigate(['/usuarios']);
        },
        error: (error) => {
          console.error('Error creating user:', error);
          
          // Extract detailed error message
          let errorMessage = 'Erro ao criar usuário. Tente novamente.';
          if (error.error?.errors) {
            // Validation errors from .NET
            const errors = Object.values(error.error.errors).flat();
            errorMessage = errors.join('\n');
          } else if (error.error?.message) {
            errorMessage = error.error.message;
          } else if (error.error) {
            errorMessage = JSON.stringify(error.error);
          }
          
          alert(errorMessage);
          this.isSubmitting.set(false);
        }
      });
    }
  }

  protected onCancel(): void {
    this.router.navigate(['/usuarios']);
  }

  protected hasError(fieldName: string, errorType: string): boolean {
    const field = this.userForm.get(fieldName);
    return !!(field && field.hasError(errorType) && (field.dirty || field.touched));
  }

  protected hasFormError(errorType: string): boolean {
    return !!(this.userForm.hasError(errorType) && 
             (this.userForm.get('password')?.touched || this.userForm.get('confirmPassword')?.touched));
  }
}
