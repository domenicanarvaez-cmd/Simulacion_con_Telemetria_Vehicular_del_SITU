import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { dirname } from 'node:path';

/**
 * Guarda el estado completo de escenarios (pilas y rutas vigentes) en JSON.
 * @param {string} rutaArchivo
 * @param {{ deshacer: object[], rehacer: object[], rutasVigentes: Record<number, number[]> }} datos
 */
export function guardarEscenariosJSON(rutaArchivo, datos) {
  mkdirSync(dirname(rutaArchivo), { recursive: true });
  writeFileSync(rutaArchivo, JSON.stringify(datos, null, 2), 'utf8');
}

/**
 * Carga el estado de escenarios desde disco.
 * Devuelve null si el archivo no existe o si su contenido es inválido.
 * @param {string} rutaArchivo
 */
export function cargarEscenariosJSON(rutaArchivo) {
  if (!existsSync(rutaArchivo)) return null;
  try {
    const contenido = readFileSync(rutaArchivo, 'utf8');
    const datos = JSON.parse(contenido);
    if (!datos || !Array.isArray(datos.deshacer) || !Array.isArray(datos.rehacer)) {
      return null;
    }
    return datos;
  } catch {
    return null;
  }
}