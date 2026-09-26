import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

// Íconos de trazo (viewBox 24). Cada variante muestra tres fichas apiladas, como el
// "Empty State" de 21st.dev (serafimcloud), adaptado a los tokens del proyecto.
const ICONOS: Record<string, string> = {
  libro:
    'M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5v14ZM6.5 17H20v4H6.5A2.5 2.5 0 0 1 4 19.5',
  marcador: 'M6 3h12v18l-6-4-6 4V3Z',
  buscar: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14ZM21 21l-4.3-4.3',
  carrito: 'M3 4h2l2.4 11h10.2L20 7H6.2M9 19.01V19M17 19.01V19',
  corazon: 'M12 20s-7-4.4-9.5-9A5.5 5.5 0 0 1 12 6a5.5 5.5 0 0 1 9.5 5c-2.5 4.6-9.5 9-9.5 9Z',
  estrella: 'M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9L12 3Z',
  paquete: 'M12 3l8 4.5v9L12 21l-8-4.5v-9L12 3ZM12 12l8-4.5M12 12v9M12 12 4 7.5',
  reloj: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM12 7v5l3 2',
  camion: 'M3 6h11v10H3zM14 9h4l3 3v4h-7M7 19.01V19M17 19.01V19',
  usuarios:
    'M16 20v-1.5a3.5 3.5 0 0 0-3.5-3.5h-5A3.5 3.5 0 0 0 4 18.5V20M10 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM20 20v-1.5a3.5 3.5 0 0 0-2.5-3.35M15.5 5.2a3 3 0 0 1 0 5.6',
  usuario: 'M19 20v-1.5a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4V20M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z',
  archivo: 'M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8l-5-5ZM14 3v5h5M9 13h6M9 17h6',
  lista: 'M8 6h13M8 12h13M8 18h13M3.5 6v.01M3.5 12v.01M3.5 18v.01',
  filtro: 'M3 5h18l-7 8v6l-4-2v-4L3 5Z',
};

// Juegos de tres íconos (izquierda, centro, derecha) por tema.
const JUEGOS: Record<string, [string, string, string]> = {
  libros: ['marcador', 'libro', 'buscar'],
  resultados: ['filtro', 'buscar', 'libro'],
  carrito: ['libro', 'carrito', 'corazon'],
  deseos: ['libro', 'corazon', 'estrella'],
  pedidos: ['reloj', 'paquete', 'camion'],
  personas: ['usuario', 'usuarios', 'estrella'],
  registros: ['lista', 'archivo', 'buscar'],
};

@Component({
  selector: 'app-empty-state',
  templateUrl: './empty-state.component.html',
  styleUrl: './empty-state.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EmptyStateComponent {
  title = input('Sin resultados');
  description = input<string | null>(null);
  /** Juego de íconos: libros, resultados, carrito, deseos, pedidos, personas o registros. */
  icono = input<string>('resultados');

  fichas = computed(() => (JUEGOS[this.icono()] ?? JUEGOS['resultados']).map((n) => ICONOS[n]));
}
