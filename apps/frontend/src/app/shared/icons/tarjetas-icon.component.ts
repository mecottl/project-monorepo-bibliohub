import { ChangeDetectionStrategy, Component } from '@angular/core';

@Component({
  selector: 'svg-tarjetas',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './icon.css',
  template: `
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <path d="M3 10h18M7 15h4" stroke-linecap="round" />
    </svg>
  `,
})
export class TarjetasIconComponent {}
