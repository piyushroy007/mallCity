import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import {
  CategoryDTO,
  CreateCategoryDTO,
  MutationResponseDTO,
  UpdateCategoryDTO,
} from '@mallcity/shared';
import { API_BASEURL, APIS } from '../../constant/app.constant';

export interface CategoryRetireResponseDTO extends MutationResponseDTO<CategoryDTO> {
  reassignedChildren: number;
  reassignedShops: number;
}

@Injectable({
  providedIn: 'root',
})
export class CategoryService {
  private baseUrl = `${API_BASEURL}${APIS.CATEGORY}`;

  constructor(private http: HttpClient) {}

  listCategories(
    options: { q?: string; parentId?: string; includeInactive?: boolean } = {},
  ): Observable<CategoryDTO[]> {
    let params = new HttpParams();
    if (options.q) params = params.set('q', options.q);
    if (options.parentId) params = params.set('parentId', options.parentId);
    if (options.includeInactive) params = params.set('includeInactive', 'true');
    return this.http.get<CategoryDTO[]>(this.baseUrl, { params });
  }

  createCategory(input: CreateCategoryDTO): Observable<MutationResponseDTO<CategoryDTO>> {
    return this.http.post<MutationResponseDTO<CategoryDTO>>(this.baseUrl, input);
  }

  updateCategory(
    categoryId: string,
    input: UpdateCategoryDTO,
  ): Observable<MutationResponseDTO<CategoryDTO>> {
    return this.http.put<MutationResponseDTO<CategoryDTO>>(`${this.baseUrl}/${categoryId}`, input);
  }

  retireCategory(
    categoryId: string,
    reassignToCategoryId?: string,
  ): Observable<CategoryRetireResponseDTO> {
    return this.http.post<CategoryRetireResponseDTO>(
      `${this.baseUrl}/${categoryId}/archive`,
      reassignToCategoryId ? { reassignToCategoryId } : {},
    );
  }

  restoreCategory(categoryId: string): Observable<MutationResponseDTO<CategoryDTO>> {
    return this.http.post<MutationResponseDTO<CategoryDTO>>(
      `${this.baseUrl}/${categoryId}/restore`,
      {},
    );
  }
}
