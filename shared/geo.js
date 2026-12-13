/**
 * Utilidades geográficas.
 */

const RADIO_TIERRA_M = 6371000;
const RAD = Math.PI / 180;

/**
 * Distancia entre dos coordenadas con la fórmula de Haversine.
 * @returns {number} Distancia en metros.
 */
export function distanciaMetros(lat1, lng1, lat2, lng2) {
  const dLat = (lat2 - lat1) * RAD;
  const dLng = (lng2 - lng1) * RAD;
  const a = Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1 * RAD) * Math.cos(lat2 * RAD) * Math.sin(dLng / 2) ** 2;
  return 2 * RADIO_TIERRA_M * Math.asin(Math.sqrt(a));
}

/**
 * Distancia de un punto P al segmento AB y posición de su proyección dentro
 * del segmento (t = 0 en A, t = 1 en B).
 *
 * Usa una proyección plana local alrededor de P (equirectangular): en
 * distancias de una ciudad el error frente a Haversine es de centímetros.
 * @param {number} lat  Latitud de P.
 * @param {number} lng  Longitud de P.
 * @param {{lat:number, lng:number}} a
 * @param {{lat:number, lng:number}} b
 * @returns {{distanciaM:number, t:number}}
 */
export function distanciaPuntoSegmento(lat, lng, a, b) {
  const kx = Math.cos(lat * RAD) * RAD * RADIO_TIERRA_M;
  const ky = RAD * RADIO_TIERRA_M;
  const ax = (a.lng - lng) * kx, ay = (a.lat - lat) * ky;
  const bx = (b.lng - lng) * kx, by = (b.lat - lat) * ky;
  const dx = bx - ax, dy = by - ay;
  const largo2 = dx * dx + dy * dy;
  let t = largo2 === 0 ? 0 : -(ax * dx + ay * dy) / largo2;
  if (t < 0) t = 0; else if (t > 1) t = 1;
  const px = ax + t * dx, py = ay + t * dy;
  return { distanciaM: Math.sqrt(px * px + py * py), t };
}
