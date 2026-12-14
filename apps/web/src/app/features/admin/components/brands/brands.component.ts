import { Component, OnInit, inject } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { BrandDTO, CategoryDTO, CreateBrandDTO, UpdateBrandDTO } from '@mallcity/shared';
import { ToastrService } from 'ngx-toastr';
import { BrandService } from '../../../../core/services/brand.service';
import { CategoryService } from '../../../../core/services/category.service';

@Component({
  selector: 'app-brands',
  templateUrl: './brands.component.html',
  styleUrls: ['./brands.component.scss'],
})
export class BrandsComponent implements OnInit {
  private fb = inject(FormBuilder);
  private brandService = inject(BrandService);
  private categoryService = inject(CategoryService);
  private toastr = inject(ToastrService);

  brands: BrandDTO[] = [];
  filteredBrands: BrandDTO[] = [];
  categories: CategoryDTO[] = [];
  categoryNameById = new Map<string, string>();
  searchQuery = '';
  statusFilter: 'ALL' | 'ACTIVE' | 'ARCHIVED' = 'ALL';

  brandForm!: FormGroup;
  isEditMode = false;
  editingBrandId: string | null = null;
  errorBanner: string | null = null;

  ngOnInit(): void {
    this.brandForm = this.fb.group({
      name: ['', Validators.required],
      aliasesText: [''],
      slug: [''],
      logo: [''],
      website: [''],
      description: [''],
      defaultCategoryIds: [[]],
    });
    this.loadCategories();
    this.loadBrands();
  }

  loadCategories(): void {
    this.categoryService.listCategories().subscribe({
      next: (list) => {
        this.categories = list || [];
        this.categoryNameById.clear();
        for (const c of this.categories) {
          const id = c.id || c._id;
          if (id) this.categoryNameById.set(id, c.name);
        }
      },
    });
  }

  loadBrands(): void {
    this.brandService.listBrands({ includeInactive: true }).subscribe({
      next: (list) => {
        this.brands = list || [];
        this.applyFilter();
      },
      error: (err) => {
        this.toastr.error(err.error?.message || 'Failed to load brands', 'Error');
      },
    });
  }

  applyFilter(): void {
    const q = this.searchQuery.trim().toLowerCase();
    this.filteredBrands = this.brands.filter((brand) => {
      const active = brand.isActive !== false;
      if (this.statusFilter === 'ACTIVE' && !active) return false;
      if (this.statusFilter === 'ARCHIVED' && active) return false;
      if (!q) return true;
      return (
        brand.name.toLowerCase().includes(q) ||
        brand.slug.toLowerCase().includes(q) ||
        (brand.aliases || []).some((a) => a.toLowerCase().includes(q))
      );
    });
  }

  setStatusFilter(next: 'ALL' | 'ACTIVE' | 'ARCHIVED'): void {
    this.statusFilter = next;
    this.applyFilter();
  }

  categoryNamesFor(brand: BrandDTO): string[] {
    return (brand.defaultCategoryIds || [])
      .map((id) => this.categoryNameById.get(id) || id)
      .filter(Boolean);
  }

  logoUrl(logo?: string): string {
    return logo || 'assets/images/b2.jpg';
  }

  onLogoError(event: Event): void {
    const img = event.target as HTMLImageElement | null;
    if (img) img.src = 'assets/images/b2.jpg';
  }

  onEdit(brand: BrandDTO): void {
    this.isEditMode = true;
    this.editingBrandId = brand.id || brand._id || null;
    this.errorBanner = null;
    this.brandForm.patchValue({
      name: brand.name,
      aliasesText: (brand.aliases || []).join(', '),
      slug: brand.slug || '',
      logo: brand.logo || '',
      website: brand.website || '',
      description: brand.description || '',
      defaultCategoryIds: brand.defaultCategoryIds || [],
    });
  }

  resetForm(): void {
    this.isEditMode = false;
    this.editingBrandId = null;
    this.errorBanner = null;
    this.brandForm.reset({
      name: '',
      aliasesText: '',
      slug: '',
      logo: '',
      website: '',
      description: '',
      defaultCategoryIds: [],
    });
  }

  onSubmit(): void {
    if (this.brandForm.invalid) {
      this.brandForm.markAllAsTouched();
      return;
    }

    const val = this.brandForm.value;
    const aliases = String(val.aliasesText || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const defaultCategoryIds = Array.isArray(val.defaultCategoryIds) ? val.defaultCategoryIds : [];
    const logo = String(val.logo || '').trim();
    const website = String(val.website || '').trim();
    const description = String(val.description || '').trim();
    const slug = String(val.slug || '').trim();

    this.errorBanner = null;

    if (this.isEditMode && this.editingBrandId) {
      const payload: UpdateBrandDTO = {
        name: String(val.name || '').trim(),
        aliases,
        defaultCategoryIds,
        logo: logo || null,
        website: website || null,
        description: description || null,
        ...(slug ? { slug } : {}),
      };
      this.brandService.updateBrand(this.editingBrandId, payload).subscribe({
        next: (res) => {
          this.toastr.success(`Brand "${res.data.name}" updated.`, 'Success');
          this.resetForm();
          this.loadBrands();
        },
        error: (err) => {
          this.errorBanner = err.error?.message || 'Error updating brand';
          this.toastr.error(this.errorBanner || 'Update failed', 'Error');
        },
      });
    } else {
      const payload: CreateBrandDTO = {
        name: String(val.name || '').trim(),
        ...(aliases.length ? { aliases } : {}),
        ...(slug ? { slug } : {}),
        ...(logo ? { logo } : {}),
        ...(website ? { website } : {}),
        ...(description ? { description } : {}),
        ...(defaultCategoryIds.length ? { defaultCategoryIds } : {}),
      };
      this.brandService.createBrand(payload).subscribe({
        next: (res) => {
          this.toastr.success(`Brand "${res.data.name}" created.`, 'Success');
          this.resetForm();
          this.loadBrands();
        },
        error: (err) => {
          this.errorBanner = err.error?.message || 'Error creating brand';
          this.toastr.error(this.errorBanner || 'Creation failed', 'Error');
        },
      });
    }
  }

  onArchiveToggle(brand: BrandDTO): void {
    const id = brand.id || brand._id;
    if (!id) return;
    const op$ =
      brand.isActive === false
        ? this.brandService.restoreBrand(id)
        : this.brandService.archiveBrand(id);
    op$.subscribe({
      next: (res) => {
        const verb = res.data.isActive === false ? 'archived' : 'restored';
        this.toastr.success(`Brand "${res.data.name}" ${verb}.`, 'Brand Updated');
        this.loadBrands();
      },
      error: (err) => {
        this.errorBanner = err.error?.message || 'Status update failed';
        this.toastr.error(this.errorBanner || 'Action failed', 'Error');
      },
    });
  }
}
