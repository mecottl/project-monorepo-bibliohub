import { ChangeDetectionStrategy, Component } from '@angular/core';

@Component({
  selector: 'svg-caja',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './icon.css',
  template: `
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <rect x="3" y="6" width="18" height="12" rx="2" />
      <circle cx="12" cy="12" r="2.5" />
      <path d="M6 9.5v.01M18 14.5v.01" stroke-linecap="round" />
    </svg>
  `,
})
export class CajaIconComponent {}
