import { ChangeDetectionStrategy, Component } from '@angular/core';

@Component({
  selector: 'svg-bitacora',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './icon.css',
  template: `
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <rect x="5" y="3" width="14" height="18" rx="2" />
      <path d="M9 8h6M9 12h6M9 16h4" stroke-linecap="round" />
    </svg>
  `,
})
export class BitacoraIconComponent {}
