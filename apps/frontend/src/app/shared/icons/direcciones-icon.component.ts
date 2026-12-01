import { ChangeDetectionStrategy, Component } from '@angular/core';

@Component({
  selector: 'svg-direcciones',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './icon.css',
  template: `
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 21s7-6.2 7-11a7 7 0 1 0-14 0c0 4.8 7 11 7 11Z" stroke-linejoin="round" />
      <circle cx="12" cy="10" r="2.5" />
    </svg>
  `,
})
export class DireccionesIconComponent {}
