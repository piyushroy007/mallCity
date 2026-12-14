import { Component, Input, OnChanges, OnDestroy, OnInit, SimpleChanges, inject } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { Actions, ofType } from '@ngrx/effects';
import { Store } from '@ngrx/store';
import { Subscription } from 'rxjs';
import {
  MallDTO,
  MallFloorDTO,
  normalizeAndSortFloors,
  normalizeFloorCode,
} from '@mallcity/shared';
import { ToastrService } from 'ngx-toastr';
import {
  getAdminMallList,
  updateMall,
  updateMallFailure,
  updateMallSuccess,
} from '../../../../shared/store/mall/mall.actions';
import { selectAdminMalls } from '../../../../shared/store/mall/mall.selectors';

@Component({
  selector: 'app-floors',
  templateUrl: './floors.component.html',
  styleUrls: ['./floors.component.scss'],
})
export class FloorsComponent implements OnInit, OnChanges, OnDestroy {
  private fb = inject(FormBuilder);
  private store = inject(Store);
  private actions$ = inject(Actions);
  private toastr = inject(ToastrService);
  private subs = new Subscription();

  @Input() preselectedMallId: string | null = null;

  malls: MallDTO[] = [];
  selectedMallId = '';
  draftFloors: MallFloorDTO[] = [];
  saveError: string | null = null;
  isDirty = false;

  addFloorForm!: FormGroup;

  ngOnInit(): void {
    this.addFloorForm = this.fb.group({
      code: ['', [Validators.required, Validators.maxLength(16)]],
      name: ['', [Validators.required, Validators.maxLength(80)]],
      order: [0, [Validators.required]],
    });

    this.store.dispatch(getAdminMallList());

    this.subs.add(
      this.store.select(selectAdminMalls).subscribe((malls) => {
        this.malls = malls || [];
        if (this.preselectedMallId && this.malls.some((m) => (m.id || m._id) === this.preselectedMallId)) {
          this.selectMall(this.preselectedMallId);
        } else if (!this.selectedMallId && this.malls.length > 0) {
          this.selectMall(this.malls[0].id || this.malls[0]._id || '');
        } else if (this.selectedMallId && !this.isDirty) {
          this.syncSelectedMallFloors();
        }
      }),
    );

    this.subs.add(
      this.actions$.pipe(ofType(updateMallSuccess)).subscribe(({ mall }) => {
        if ((mall.id || mall._id) === this.selectedMallId) {
          this.saveError = null;
          this.isDirty = false;
          this.syncSelectedMallFloors(mall);
        }
      }),
    );

    this.subs.add(
      this.actions$.pipe(ofType(updateMallFailure)).subscribe(({ error }) => {
        this.saveError = error;
      }),
    );
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['preselectedMallId'] && this.preselectedMallId) {
      this.selectMall(this.preselectedMallId);
    }
  }

  get selectedMall(): MallDTO | undefined {
    return this.malls.find((m) => (m.id || m._id) === this.selectedMallId);
  }

  selectMall(mallId: string): void {
    this.selectedMallId = mallId;
    this.saveError = null;
    this.isDirty = false;
    this.syncSelectedMallFloors();
  }

  private syncSelectedMallFloors(overrideMall?: MallDTO): void {
    const mall = overrideMall || this.selectedMall;
    if (!mall) {
      this.draftFloors = [];
      return;
    }
    const existing = Array.isArray(mall.floors) ? mall.floors : [];
    const { floors } = normalizeAndSortFloors(existing);
    this.draftFloors = floors;
  }

  addFloor(): void {
    if (this.addFloorForm.invalid) {
      this.addFloorForm.markAllAsTouched();
      return;
    }

    const code = normalizeFloorCode(String(this.addFloorForm.value.code || ''));
    const name = String(this.addFloorForm.value.name || '').trim();
    const order = Number(this.addFloorForm.value.order);

    if (!code || !name || !Number.isInteger(order)) {
      this.toastr.error('Floor code, name, and integer order are required.', 'Validation');
      return;
    }

    if (this.draftFloors.some((f) => normalizeFloorCode(f.code) === code)) {
      this.saveError = `Duplicate floor code "${code}" is not allowed within this mall.`;
      this.toastr.error(this.saveError, 'Duplicate Floor');
      return;
    }

    const { floors } = normalizeAndSortFloors([
      ...this.draftFloors,
      { code, name, order },
    ]);
    this.draftFloors = floors;
    this.saveError = null;
    this.isDirty = true;
    this.addFloorForm.reset({ code: '', name: '', order: order + 1 });
  }

  applyStandardPreset(): void {
    const preset: MallFloorDTO[] = [
      { code: 'LG', name: 'Lower Ground', order: -1 },
      { code: 'G', name: 'Ground Floor', order: 0 },
      { code: 'L1', name: 'First Floor', order: 1 },
      { code: 'L2', name: 'Second Floor', order: 2 },
    ];
    const merged = [...this.draftFloors];
    for (const item of preset) {
      if (!merged.some((f) => normalizeFloorCode(f.code) === item.code)) {
        merged.push(item);
      }
    }
    const { floors } = normalizeAndSortFloors(merged);
    this.draftFloors = floors;
    this.saveError = null;
    this.isDirty = true;
  }

  removeFloor(code: string): void {
    if (this.draftFloors.length <= 1) {
      this.saveError = 'A mall must retain at least one floor.';
      this.toastr.warning(this.saveError, 'Minimum Floors');
      return;
    }
    this.draftFloors = this.draftFloors.filter((f) => f.code !== code);
    this.saveError = null;
    this.isDirty = true;
  }

  discardChanges(): void {
    this.saveError = null;
    this.isDirty = false;
    this.syncSelectedMallFloors();
  }

  saveFloors(): void {
    if (!this.selectedMallId || this.draftFloors.length === 0) return;
    const { floors, duplicateCodes } = normalizeAndSortFloors(this.draftFloors);
    if (duplicateCodes.length > 0) {
      this.saveError = `Duplicate floor codes: ${duplicateCodes.join(', ')}`;
      return;
    }
    this.saveError = null;
    this.store.dispatch(
      updateMall({
        mallId: this.selectedMallId,
        payload: { floors },
      }),
    );
  }

  ngOnDestroy(): void {
    this.subs.unsubscribe();
  }
}
