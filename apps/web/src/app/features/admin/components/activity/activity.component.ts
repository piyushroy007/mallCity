import { Component, OnInit, inject } from '@angular/core';
import { AuditAction, AuditEntityType, AuditLogDTO } from '@mallcity/shared';
import { AuditLogService } from '../../../../core/services/audit-log.service';

@Component({
  selector: 'app-activity',
  templateUrl: './activity.component.html',
  styleUrls: ['./activity.component.scss'],
})
export class ActivityComponent implements OnInit {
  private auditLogService = inject(AuditLogService);

  displayedColumns: string[] = ['createdAt', 'entityType', 'action', 'entityName', 'actorEmail', 'summary'];
  logs: AuditLogDTO[] = [];
  total = 0;
  loading = false;
  errorBanner: string | null = null;

  entityFilter: AuditEntityType | '' = '';
  actionFilter: AuditAction | '' = '';
  searchQuery = '';

  entityTypes: AuditEntityType[] = ['City', 'Mall', 'Category', 'Brand', 'Shop', 'Import', 'User'];
  actions: AuditAction[] = [
    'CREATE',
    'UPDATE',
    'MOVE',
    'ARCHIVE',
    'RESTORE',
    'PUBLISH',
    'TEMP_CLOSE',
    'REOPEN',
    'CATEGORY_RETIRE',
    'IMPORT_COMMIT',
  ];

  ngOnInit(): void {
    this.loadLogs();
  }

  loadLogs(): void {
    this.loading = true;
    this.errorBanner = null;
    this.auditLogService
      .listAuditLogs({
        entityType: this.entityFilter,
        action: this.actionFilter,
        q: this.searchQuery,
        limit: 100,
      })
      .subscribe({
        next: (res) => {
          this.logs = res.items || [];
          this.total = res.total ?? this.logs.length;
          this.loading = false;
        },
        error: (err) => {
          this.errorBanner = err.error?.message || 'Unable to load activity history';
          this.loading = false;
        },
      });
  }

  changedFieldNames(entry: AuditLogDTO): string {
    if (!entry.changes) return '';
    return Object.keys(entry.changes).join(', ');
  }

  resetFilters(): void {
    this.entityFilter = '';
    this.actionFilter = '';
    this.searchQuery = '';
    this.loadLogs();
  }
}
