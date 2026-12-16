/**
 * Índice en memoria de la última trama de telemetría por unidad,
 * respaldado por un Árbol Binario de Búsqueda (BST) ordenado por unidadId.
 */

import { ArbolBinarioBusqueda } from './arbolBinarioBusqueda.js';

export class IndiceUnidades {
  #arbol;

  constructor() {
    this.#arbol = new ArbolBinarioBusqueda();
  }

  /**
   * Inserta o actualiza la última trama conocida de una unidad.
   * Clona la trama porque el BufferCircular reutiliza el objeto de salida.
   *
   * @param {object} trama - Trama validada de telemetría
   */
  actualizar(trama) {
    if (!trama || trama.unidadId === undefined || trama.unidadId === null) return;
    this.#arbol.insertar(trama.unidadId, { ...trama });
  }

  /**
   * Busca la última trama registrada para un ID de unidad en O(log n).
   *
   * @param {number|string} id - Identificador de la unidad
   * @returns {object|null} Última trama de la unidad o null si no existe
   */
  buscarUnidad(id) {
    if (id === undefined || id === null || id === '') return null;
    return this.#arbol.buscar(id);
  }

  /**
   * Devuelve todas las unidades cuyo unidadId esté dentro de [min, max],
   * ordenadas ascendentemente por unidadId.
   *
   * @param {number|string} min - Límite inferior inclusivo
   * @param {number|string} max - Límite superior inclusivo
   * @returns {Array<object>} Lista de tramas dentro del rango
   */
  unidadesEnRango(min, max) {
    if (min === undefined || min === null || max === undefined || max === null) {
      return [];
    }
    return this.#arbol.rango(min, max);
  }

  /**
   * Devuelve todas las unidades activas ordenadas ascendentemente por unidadId.
   *
   * @returns {Array<object>} Lista ordenada de últimas tramas
   */
  listarOrdenadas() {
    return this.#arbol.enOrden();
  }

  /**
   * Cantidad total de unidades únicas indexadas actualmente.
   *
   * @returns {number}
   */
  get totalUnidades() {
    return this.#arbol.tamanio;
  }
}