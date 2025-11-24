import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { 
  ProductionLine, 
  ProductionLineDetails, 
  CreateProductionLineDto, 
  UpdateProductionLineDto 
} from '../../models/production-line.model';
import { environment } from '../../environments/environment';

@Injectable({
  providedIn: 'root'
})
export class ProductionLineService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = `${environment.apiUrl}/productionlines`;

  getProductionLines(): Observable<ProductionLine[]> {
    return this.http.get<ProductionLine[]>(this.apiUrl);
  }

  getProductionLineById(id: number): Observable<ProductionLineDetails> {
    return this.http.get<ProductionLineDetails>(`${this.apiUrl}/${id}`);
  }

  createProductionLine(dto: CreateProductionLineDto): Observable<ProductionLine> {
    return this.http.post<ProductionLine>(this.apiUrl, dto);
  }

  updateProductionLine(id: number, dto: UpdateProductionLineDto): Observable<ProductionLine> {
    return this.http.put<ProductionLine>(`${this.apiUrl}/${id}`, dto);
  }

  deleteProductionLine(id: number): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/${id}`);
  }
}
