import { ChangeDetectionStrategy, Component } from '@angular/core';

@Component({
  selector: 'svg-seguridad',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './icon.css',
  template: `
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 3 5 6v5c0 4.4 3 8.3 7 10 4-1.7 7-5.6 7-10V6l-7-3Z" stroke-linejoin="round" />
      <path d="m9 12 2 2 4-4" stroke-linecap="round" stroke-linejoin="round" />
    </svg>
  `,
})
export class SeguridadIconComponent {}
