import { Component, signal, computed, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { UserService } from '../../../core/services/user.service';
import type { User } from '../../../models/user.model';

@Component({
  selector: 'app-user-list',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './user-list.html',
  styleUrl: './user-list.css'
})
export class UserList {
  private userService = inject(UserService);
  private router = inject(Router);

  protected users = signal<User[]>([]);
  protected searchTerm = signal('');
  protected filterRole = signal<string>('all');
  protected filterStatus = signal<string>('all');
  protected showDeleteModal = signal(false);
  protected userToDelete = signal<User | null>(null);

  protected readonly roles = signal<Array<{id: string, name: string}>>([
    { id: 'Admin', name: 'Administrador' },
    { id: 'Operator', name: 'Operador' },
    { id: 'Viewer', name: 'Visualizador' }
  ]);

  protected readonly filteredUsers = computed(() => {
    let filtered = this.users();
    const search = this.searchTerm().toLowerCase();
    const roleFilter = this.filterRole();
    const statusFilter = this.filterStatus();

    if (search) {
      filtered = filtered.filter(user =>
        user.username.toLowerCase().includes(search) ||
        user.email.toLowerCase().includes(search) ||
        (user.fullName && user.fullName.toLowerCase().includes(search))
      );
    }

    if (roleFilter !== 'all') {
      filtered = filtered.filter(user => user.roles.includes(roleFilter));
    }

    if (statusFilter === 'active') {
      filtered = filtered.filter(user => user.isActive);
    } else if (statusFilter === 'inactive') {
      filtered = filtered.filter(user => !user.isActive);
    }

    return filtered;
  });

  constructor() {
    this.loadUsers();
  }

  protected loadUsers(): void {
    this.userService.getUsers().subscribe({
      next: (users) => this.users.set(users),
      error: (error) => console.error('Error loading users:', error)
    });
  }

  protected onSearchChange(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.searchTerm.set(input.value);
  }

  protected onRoleFilterChange(event: Event): void {
    const select = event.target as HTMLSelectElement;
    this.filterRole.set(select.value);
  }

  protected onStatusFilterChange(event: Event): void {
    const select = event.target as HTMLSelectElement;
    this.filterStatus.set(select.value);
  }

  protected addUser(): void {
    this.router.navigate(['/usuarios/novo']);
  }

  protected editUser(user: User): void {
    this.router.navigate(['/usuarios/editar', user.id]);
  }

  protected confirmDelete(user: User): void {
    this.userToDelete.set(user);
    this.showDeleteModal.set(true);
  }

  protected deleteUser(): void {
    const user = this.userToDelete();
    if (user) {
      this.userService.deleteUser(user.id).subscribe({
        next: () => {
          this.loadUsers();
          this.closeDeleteModal();
        },
        error: (error) => {
          console.error('Error deleting user:', error);
          alert('Erro ao deletar usuário.');
        }
      });
    }
  }

  protected closeDeleteModal(): void {
    this.showDeleteModal.set(false);
    this.userToDelete.set(null);
  }

  protected toggleUserStatus(user: User): void {
    const updateDto = {
      email: user.email,
      fullName: user.fullName,
      isActive: !user.isActive,
      roles: user.roles
    };
    
    this.userService.updateUser(user.id, updateDto).subscribe({
      next: () => this.loadUsers(),
      error: (error) => console.error('Error updating user status:', error)
    });
  }

  protected changePassword(user: User): void {
    this.router.navigate(['/usuarios/senha', user.id]);
  }

  protected getRoleName(roleId: string): string {
    const role = this.roles().find((r: {id: string, name: string}) => r.id === roleId);
    return role?.name || 'N/A';
  }

  protected formatDate(date: Date | undefined): string {
    if (!date) return 'Nunca';
    return new Date(date).toLocaleDateString('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  }
}
