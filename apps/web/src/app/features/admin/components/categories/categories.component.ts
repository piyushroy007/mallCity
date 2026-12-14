import { Component, OnInit, inject } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { CategoryDTO, CreateCategoryDTO, UpdateCategoryDTO } from '@mallcity/shared';
import { ToastrService } from 'ngx-toastr';
import { CategoryService } from '../../../../core/services/category.service';

@Component({
  selector: 'app-categories',
  templateUrl: './categories.component.html',
  styleUrls: ['./categories.component.scss'],
})
export class CategoriesComponent implements OnInit {
  private fb = inject(FormBuilder);
  private categoryService = inject(CategoryService);
  private toastr = inject(ToastrService);

  categories: CategoryDTO[] = [];
  filteredCategories: CategoryDTO[] = [];
  nameById = new Map<string, string>();
  searchQuery = '';
  statusFilter: 'ALL' | 'ACTIVE' | 'RETIRED' = 'ALL';

  categoryForm!: FormGroup;
  isEditMode = false;
  editingCategoryId: string | null = null;
  retiringCategory: CategoryDTO | null = null;
  reassignTargetId = '';
  errorBanner: string | null = null;
  loading = false;

  ngOnInit(): void {
    this.categoryForm = this.fb.group({
      name: ['', Validators.required],
      parentId: [''],
      aliasesText: [''],
      slug: [''],
      icon: [''],
    });
    this.loadCategories();
  }

  loadCategories(): void {
    this.loading = true;
    this.categoryService.listCategories({ includeInactive: true }).subscribe({
      next: (list) => {
        this.categories = list || [];
        this.nameById.clear();
        for (const cat of this.categories) {
          const id = cat.id || cat._id;
          if (id) this.nameById.set(id, cat.name);
        }
        this.applyFilter();
        this.loading = false;
      },
      error: (err) => {
        this.loading = false;
        this.toastr.error(err.error?.message || 'Failed to load categories', 'Error');
      },
    });
  }

  get activeCategories(): CategoryDTO[] {
    return this.categories.filter((c) => c.isActive !== false);
  }

  get parentOptions(): CategoryDTO[] {
    return this.activeCategories.filter(
      (c) => (c.id || c._id) !== this.editingCategoryId,
    );
  }

  get reassignmentTargets(): CategoryDTO[] {
    const retiringId = this.retiringCategory?.id || this.retiringCategory?._id;
    return this.activeCategories.filter((c) => (c.id || c._id) !== retiringId);
  }

  applyFilter(): void {
    const q = this.searchQuery.trim().toLowerCase();
    this.filteredCategories = this.categories.filter((cat) => {
      const active = cat.isActive !== false;
      if (this.statusFilter === 'ACTIVE' && !active) return false;
      if (this.statusFilter === 'RETIRED' && active) return false;
      if (!q) return true;
      return (
        cat.name.toLowerCase().includes(q) ||
        cat.slug.toLowerCase().includes(q) ||
        (cat.aliases || []).some((a) => a.toLowerCase().includes(q))
      );
    });
  }

  setStatusFilter(next: 'ALL' | 'ACTIVE' | 'RETIRED'): void {
    this.statusFilter = next;
    this.applyFilter();
  }

  parentNameOf(category: CategoryDTO): string {
    if (!category.parentId) return 'Root family';
    return this.nameById.get(category.parentId) || category.parentId;
  }

  onEdit(category: CategoryDTO): void {
    this.isEditMode = true;
    this.editingCategoryId = category.id || category._id || null;
    this.errorBanner = null;
    this.retiringCategory = null;
    this.categoryForm.patchValue({
      name: category.name,
      parentId: category.parentId || '',
      aliasesText: (category.aliases || []).join(', '),
      slug: category.slug || '',
      icon: category.icon || '',
    });
  }

  resetForm(): void {
    this.isEditMode = false;
    this.editingCategoryId = null;
    this.errorBanner = null;
    this.categoryForm.reset({
      name: '',
      parentId: '',
      aliasesText: '',
      slug: '',
      icon: '',
    });
  }

  onSubmit(): void {
    if (this.categoryForm.invalid) {
      this.categoryForm.markAllAsTouched();
      return;
    }

    const val = this.categoryForm.value;
    const aliases = String(val.aliasesText || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    const parentIdVal = String(val.parentId || '').trim();
    this.errorBanner = null;

    if (this.isEditMode && this.editingCategoryId) {
      const payload: UpdateCategoryDTO = {
        name: String(val.name || '').trim(),
        parentId: parentIdVal || null,
        aliases,
        ...(String(val.slug || '').trim() ? { slug: String(val.slug).trim() } : {}),
        ...(String(val.icon || '').trim() ? { icon: String(val.icon).trim() } : {}),
      };
      this.categoryService.updateCategory(this.editingCategoryId, payload).subscribe({
        next: (res) => {
          this.toastr.success(`Category "${res.data.name}" updated.`, 'Success');
          this.resetForm();
          this.loadCategories();
        },
        error: (err) => {
          this.errorBanner = err.error?.message || 'Error updating category';
          this.toastr.error(this.errorBanner || 'Update failed', 'Error');
        },
      });
    } else {
      const payload: CreateCategoryDTO = {
        name: String(val.name || '').trim(),
        parentId: parentIdVal || null,
        ...(aliases.length ? { aliases } : {}),
        ...(String(val.slug || '').trim() ? { slug: String(val.slug).trim() } : {}),
        ...(String(val.icon || '').trim() ? { icon: String(val.icon).trim() } : {}),
      };
      this.categoryService.createCategory(payload).subscribe({
        next: (res) => {
          this.toastr.success(`Category "${res.data.name}" created.`, 'Success');
          this.resetForm();
          this.loadCategories();
        },
        error: (err) => {
          this.errorBanner = err.error?.message || 'Error creating category';
          this.toastr.error(this.errorBanner || 'Creation failed', 'Error');
        },
      });
    }
  }

  startRetire(category: CategoryDTO): void {
    this.retiringCategory = category;
    this.reassignTargetId = '';
    this.errorBanner = null;
  }

  cancelRetire(): void {
    this.retiringCategory = null;
    this.reassignTargetId = '';
  }

  confirmRetire(): void {
    if (!this.retiringCategory) return;
    const id = this.retiringCategory.id || this.retiringCategory._id;
    if (!id) return;

    this.errorBanner = null;
    this.categoryService
      .retireCategory(id, this.reassignTargetId || undefined)
      .subscribe({
        next: (res) => {
          this.toastr.success(
            `Retired "${res.data.name}" (reassigned ${res.reassignedChildren} child, ${res.reassignedShops} shops).`,
            'Category Retired',
          );
          this.retiringCategory = null;
          this.reassignTargetId = '';
          this.loadCategories();
        },
        error: (err) => {
          this.errorBanner = err.error?.message || 'Cannot retire category without replacement target';
          this.toastr.error(this.errorBanner || 'Retire blocked', 'Retire Blocked');
        },
      });
  }

  onRestore(category: CategoryDTO): void {
    const id = category.id || category._id;
    if (!id) return;
    this.errorBanner = null;
    this.categoryService.restoreCategory(id).subscribe({
      next: (res) => {
        this.toastr.success(`Category "${res.data.name}" restored.`, 'Restored');
        this.loadCategories();
      },
      error: (err) => {
        this.errorBanner = err.error?.message || 'Failed to restore category';
        this.toastr.error(this.errorBanner || 'Restore failed', 'Error');
      },
    });
  }
}
