/**
 * Definición de zonas de congestión vehicular en Loja (SHA-2, issue #40).
 *
 * Permite determinar en O(z) (donde z es el número de zonas definidas)
 * si una coordenada y hora caen dentro de un área de tráfico lento.
 */
import { distanciaMetros } from './geo.js';

/**
 * Catálogo de zonas críticas de congestión en Loja.
 * - `area`: círculo definido por centro `{ lat, lon }` y `radioM` en metros.
 * - `factorVelocidad`: multiplicador sobre la velocidad libre (0.4 = 40 % de velocidad).
 * - `horarios`: pares `[inicio, fin]` en horas decimales (ej. 7.5 = 07:30).
 */
export const ZONAS_CONGESTION = [
  {
    id: 'centro-historico',
    nombre: 'Centro Histórico (10 de Agosto y Bolívar)',
    area: { lat: -3.9965, lon: -79.2015, radioM: 450 },
    factorVelocidad: 0.4,
    horarios: [
      [7, 9],       // 07:00 - 09:00
      [12, 14],     // 12:00 - 14:00
      [17.5, 19.5], // 17:30 - 19:30
    ],
  },
  {
    id: 'terminal-terrestre',
    nombre: 'Sector Terminal Terrestre y Av. 8 de Diciembre',
    area: { lat: -3.9818, lon: -79.2036, radioM: 350 },
    factorVelocidad: 0.45,
    horarios: [
      [6.5, 9],     // 06:30 - 09:00
      [12, 14],     // 12:00 - 14:00
      [17, 19.5],   // 17:00 - 19:30
    ],
  },
  {
    id: 'mercado-mayorista',
    nombre: 'Sector Mercado Mayorista y Av. Occidental',
    area: { lat: -3.9922, lon: -79.2125, radioM: 350 },
    factorVelocidad: 0.5,
    horarios: [
      [6, 10],      // 06:00 - 10:00
      [12, 14],     // 12:00 - 14:00
    ],
  },
  {
    id: 'redondel-soldado',
    nombre: 'Redondel El Soldado y Av. Universitaria',
    area: { lat: -4.0068, lon: -79.2022, radioM: 300 },
    factorVelocidad: 0.45,
    horarios: [
      [7, 8.5],     // 07:00 - 08:30
      [12.5, 14],   // 12:30 - 14:00
      [17.5, 19],   // 17:30 - 19:00
    ],
  },
  {
    id: 'sector-la-argelia',
    nombre: 'Acceso Sur / UNL (Sector La Argelia)',
    area: { lat: -4.0305, lon: -79.1995, radioM: 400 },
    factorVelocidad: 0.5,
    horarios: [
      [7, 8.5],     // 07:00 - 08:30
      [12.5, 14],   // 12:30 - 14:00
      [17.5, 19],   // 17:30 - 19:00
    ],
  },
];

/**
 * Normaliza la hora de entrada a un número decimal en el rango [0, 24).
 * Acepta:
 *  - número de hora (ej. 8 o 17.5)
 *  - instancia Date
 *  - timestamp en milisegundos (ej. Date.now(), mayor a 24)
 */
function normalizarHora(hora) {
  if (hora instanceof Date) {
    return hora.getHours() + hora.getMinutes() / 60;
  }
  if (typeof hora === 'number' && Number.isFinite(hora)) {
    if (hora > 24) {
      const fecha = new Date(hora);
      return fecha.getHours() + fecha.getMinutes() / 60;
    }
    return hora;
  }
  return NaN;
}

/**
 * Verifica si una hora decimal está dentro de alguno de los rangos horarios.
 */
function enHorarioPico(horaDecimal, horarios) {
  for (const [inicio, fin] of horarios) {
    if (horaDecimal >= inicio && horaDecimal <= fin) {
      return true;
    }
  }
  return false;
}

/**
 * Determina si una coordenada geográfica se encuentra dentro de una zona
 * de congestión activa a la hora indicada.
 *
 * @param {number} lat - Latitud en grados decimales.
 * @param {number} lon - Longitud en grados decimales.
 * @param {number|Date} hora - Hora del día (0-23.99), objeto Date o timestamp ms.
 * @returns {object|null} Objeto de la zona de congestión más severa aplicable, o null.
 */
export function zonaEn(lat, lon, hora) {
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;

  const horaDecimal = normalizarHora(hora);
  if (!Number.isFinite(horaDecimal) || horaDecimal < 0 || horaDecimal >= 24) {
    return null;
  }

  let zonaActiva = null;

  for (const zona of ZONAS_CONGESTION) {
    if (!enHorarioPico(horaDecimal, zona.horarios)) continue;

    const distancia = distanciaMetros(lat, lon, zona.area.lat, zona.area.lon);
    if (distancia <= zona.area.radioM) {
      // Si hay solapamiento, prevalece la zona con mayor reducción de velocidad
      if (!zonaActiva || zona.factorVelocidad < zonaActiva.factorVelocidad) {
        zonaActiva = zona;
      }
    }
  }

  return zonaActiva;
}