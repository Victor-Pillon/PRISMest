import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { 
  Machine, 
  MachineDetails, 
  CreateMachineDto, 
  UpdateMachineDto 
} from '../../models/machine.model';
import { environment } from '../../environments/environment';

@Injectable({
  providedIn: 'root'
})
export class MachineService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = `${environment.apiUrl}/machines`;

  getMachines(productionLineId?: number): Observable<Machine[]> {
    let params = new HttpParams();
    if (productionLineId) {
      params = params.set('productionLineId', productionLineId.toString());
    }
    return this.http.get<Machine[]>(this.apiUrl, { params });
  }

  getMachineById(id: number): Observable<MachineDetails> {
    return this.http.get<MachineDetails>(`${this.apiUrl}/${id}`);
  }

  createMachine(dto: CreateMachineDto): Observable<Machine> {
    return this.http.post<Machine>(this.apiUrl, dto);
  }

  updateMachine(id: number, dto: UpdateMachineDto): Observable<Machine> {
    return this.http.put<Machine>(`${this.apiUrl}/${id}`, dto);
  }

  deleteMachine(id: number): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/${id}`);
  }
}
