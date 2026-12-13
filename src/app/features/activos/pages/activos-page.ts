import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../../core/auth/auth.service';
import { Problem } from '../../../shared/models/api';
import { AssetsApi } from '../data-access/assets-api';
import { ASSET_STATUS_LABELS, Asset, AssetStatus } from '../models/asset';
import { ResponsiveTable } from '../../../shared/ui/responsive-table';

type LoadState = 'loading' | 'ready' | 'error';

@Component({
  selector: 'app-activos-page',
  imports: [ResponsiveTable, ReactiveFormsModule, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './activos-page.html',
})
export class ActivosPage {
  private readonly api = inject(AssetsApi);
  private readonly auth = inject(AuthService);
  private readonly fb = inject(NonNullableFormBuilder);

  protected readonly statusLabels = ASSET_STATUS_LABELS;
  protected readonly statuses = Object.keys(ASSET_STATUS_LABELS) as AssetStatus[];
  protected readonly canManage = computed(() => this.auth.hasRole('ADMIN'));

  protected readonly state = signal<LoadState>('loading');
  protected readonly assets = signal<Asset[]>([]);
  protected readonly total = signal(0);
  protected readonly loadError = signal<Problem | null>(null);
  protected readonly formError = signal<Problem | null>(null);
  protected readonly saving = signal(false);
  protected readonly showForm = signal(false);
  protected readonly deactivating = signal<Asset | null>(null);

  protected readonly search = this.fb.control('');
  protected readonly statusFilter = this.fb.control<AssetStatus | ''>('');
  protected readonly form = this.fb.group({
    assetCode: ['', [Validators.required, Validators.maxLength(30)]],
    name: ['', [Validators.required, Validators.maxLength(120)]],
    model: ['', [Validators.required, Validators.maxLength(120)]],
    status: this.fb.control<AssetStatus>('OPERATIONAL'),
  });
  protected readonly reason = this.fb.control('', [Validators.required, Validators.minLength(5)]);

  constructor() {
    this.load();
  }

  protected load(): void {
    this.state.set('loading');
    this.api
      .list({
        q: this.search.value.trim() || undefined,
        status: this.statusFilter.value || undefined,
      })
      .subscribe({
        next: (page) => {
          this.assets.set(page.items);
          this.total.set(page.total);
          this.state.set('ready');
        },
        error: (problem: Problem) => {
          this.loadError.set(problem);
          this.state.set('error');
        },
      });
  }

  protected create(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.saving.set(true);
    this.formError.set(null);
    this.api.create(this.form.getRawValue()).subscribe({
      next: () => {
        this.saving.set(false);
        this.form.reset({ assetCode: '', name: '', model: '', status: 'OPERATIONAL' });
        this.showForm.set(false);
        this.load();
      },
      error: (problem: Problem) => {
        this.saving.set(false);
        this.formError.set(problem);
      },
    });
  }

  protected startDeactivate(asset: Asset): void {
    this.reason.reset('');
    this.deactivating.set(asset);
  }

  protected confirmDeactivate(): void {
    const asset = this.deactivating();
    if (!asset || this.reason.invalid) {
      this.reason.markAsTouched();
      return;
    }
    this.api.deactivate(asset.id, this.reason.value.trim()).subscribe({
      next: () => {
        this.deactivating.set(null);
        this.load();
      },
      error: (problem: Problem) => this.formError.set(problem),
    });
  }
}
