import { Component, OnDestroy, OnInit, inject } from '@angular/core';
import { Store } from '@ngrx/store';
import { Subscription } from 'rxjs';
import {
  ImportCommitResponseDTO,
  ImportPreviewResponseDTO,
  MallDTO,
} from '@mallcity/shared';
import { ToastrService } from 'ngx-toastr';
import { ImportService } from '../../../../core/services/import.service';
import { getAdminMallList } from '../../../../shared/store/mall/mall.actions';
import { selectAdminMalls } from '../../../../shared/store/mall/mall.selectors';
import { getAdminPagedShops, getAdminShopList, getShopList } from '../../../../shared/store/shop/shop.actions';

@Component({
  selector: 'app-import',
  templateUrl: './import.component.html',
  styleUrls: ['./import.component.scss'],
})
export class ImportComponent implements OnInit, OnDestroy {
  private store = inject(Store);
  private importService = inject(ImportService);
  private toastr = inject(ToastrService);
  private subs = new Subscription();

  malls: MallDTO[] = [];
  selectedMallId = '';
  selectedFile: File | null = null;
  preview: ImportPreviewResponseDTO | null = null;
  commitResult: ImportCommitResponseDTO | null = null;
  errorBanner: string | null = null;
  loading = false;

  displayedColumns: string[] = [
    'rowNumber',
    'externalKey',
    'name',
    'floorCodes',
    'audiences',
    'status',
    'errors',
  ];

  ngOnInit(): void {
    this.store.dispatch(getAdminMallList());
    this.subs.add(
      this.store.select(selectAdminMalls).subscribe((malls) => {
        this.malls = malls || [];
      }),
    );
  }

  onMallChange(): void {
    this.preview = null;
    this.commitResult = null;
    this.errorBanner = null;
  }

  onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement | null;
    const file = input?.files?.[0] || null;
    this.selectedFile = file;
    this.preview = null;
    this.commitResult = null;
    this.errorBanner = null;
  }

  downloadTemplate(format: 'csv' | 'xlsx'): void {
    if (!this.selectedMallId) {
      this.errorBanner = 'Select a target mall first to download its template.';
      return;
    }
    this.errorBanner = null;
    const mall = this.malls.find((m) => (m.id || m._id) === this.selectedMallId);
    const slug = mall?.slug || 'mall';

    this.importService.downloadTemplate(this.selectedMallId, format).subscribe({
      next: (blob) => {
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `${slug}-outlets-template.${format}`;
        link.click();
        URL.revokeObjectURL(url);
        this.toastr.success(`Downloaded ${format.toUpperCase()} template.`, 'Template Ready');
      },
      error: (err) => {
        this.errorBanner = err.error?.message || 'Failed to download template';
      },
    });
  }

  runPreview(): void {
    if (!this.selectedMallId || !this.selectedFile) {
      this.errorBanner = 'Choose a target mall and a .csv or .xlsx file first.';
      return;
    }
    this.loading = true;
    this.errorBanner = null;
    this.commitResult = null;

    this.importService.previewImport(this.selectedMallId, this.selectedFile).subscribe({
      next: (res) => {
        this.preview = res;
        this.loading = false;
      },
      error: (err) => {
        this.errorBanner = err.error?.message || 'Preview validation failed';
        this.loading = false;
      },
    });
  }

  commitImport(): void {
    if (!this.selectedMallId || !this.selectedFile) return;
    this.loading = true;
    this.errorBanner = null;

    this.importService.commitImport(this.selectedMallId, this.selectedFile).subscribe({
      next: (res) => {
        this.commitResult = res;
        this.loading = false;
        this.store.dispatch(getAdminShopList());
        this.store.dispatch(getAdminPagedShops({ filters: { includeUnpublished: true } }));
        this.store.dispatch(getShopList({}));
        this.toastr.success(
          `Imported ${res.createdCount} new and ${res.updatedCount} updated outlets.`,
          'Import Committed',
        );
      },
      error: (err) => {
        this.errorBanner = err.error?.message || 'Import commit failed';
        this.loading = false;
      },
    });
  }

  exportIssuesCsv(): void {
    if (!this.preview || this.preview.issues.length === 0) return;
    const header = 'rowNumber,field,message';
    const lines = this.preview.issues.map((i) => {
      const msg = `"${(i.message || '').replace(/"/g, '""')}"`;
      return `${i.rowNumber},${i.field || ''},${msg}`;
    });
    const blob = new Blob([[header, ...lines].join('\r\n')], {
      type: 'text/csv;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${this.preview.mallName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-import-errors.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  ngOnDestroy(): void {
    this.subs.unsubscribe();
  }
}
