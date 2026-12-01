import { ChangeDetectionStrategy, Component } from '@angular/core';

@Component({
  selector: 'svg-puntos',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './icon.css',
  template: `
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="m12 3 2.7 5.5 6 .9-4.4 4.2 1 6-5.3-2.8-5.3 2.8 1-6L3.3 9.4l6-.9L12 3Z"
        stroke-linejoin="round"
      />
    </svg>
  `,
})
export class PuntosIconComponent {}
