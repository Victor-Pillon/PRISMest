import { Injectable, signal, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, tap } from 'rxjs';
import type { User, CreateUserDto, UpdateUserDto, ChangePasswordDto } from '../../models/user.model';
import { environment } from '../../environments/environment';

@Injectable({
  providedIn: 'root'
})
export class UserService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = `${environment.apiUrl}/users`;

  private users = signal<User[]>([]);
  readonly allUsers = this.users.asReadonly();

  getUsers(): Observable<User[]> {
    return this.http.get<User[]>(this.apiUrl).pipe(
      tap(users => this.users.set(users))
    );
  }

  getUserById(id: string): Observable<User> {
    return this.http.get<User>(`${this.apiUrl}/${id}`);
  }

  getCurrentUser(): Observable<User> {
    return this.http.get<User>(`${this.apiUrl}/me`).pipe(
      tap(user => {
        // Update users list if it exists
        this.users.update(users => {
          const index = users.findIndex(u => u.id === user.id);
          if (index !== -1) {
            const updated = [...users];
            updated[index] = user;
            return updated;
          }
          return users;
        });
      })
    );
  }

  createUser(dto: CreateUserDto): Observable<User> {
    return this.http.post<User>(this.apiUrl, dto).pipe(
      tap(user => this.users.update(users => [...users, user]))
    );
  }

  updateUser(id: string, dto: UpdateUserDto): Observable<User> {
    return this.http.put<User>(`${this.apiUrl}/${id}`, dto).pipe(
      tap(updatedUser => {
        this.users.update(users => {
          const index = users.findIndex(u => u.id === id);
          if (index !== -1) {
            const updated = [...users];
            updated[index] = updatedUser;
            return updated;
          }
          return users;
        });
      })
    );
  }

  deleteUser(id: string): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/${id}`).pipe(
      tap(() => {
        this.users.update(users => users.filter(u => u.id !== id));
      })
    );
  }

  changePassword(dto: ChangePasswordDto): Observable<any> {
    return this.http.post(`${this.apiUrl}/change-password`, dto);
  }
}
