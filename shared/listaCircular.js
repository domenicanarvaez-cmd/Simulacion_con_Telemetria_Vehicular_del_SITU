/**
 * Lista simplemente enlazada circular (`ListaCircular`).
 *
 * Cuándo usar cada estructura de ruta:
 * - Usar `ListaCircular` para **rutas circulares (circuitos cerrados)** donde
 *   el último nodo enlaza directamente con el primero (`cola.siguiente === cabeza`).
 *   Permite que las unidades recorran el circuito de forma continua en O(1)
 *   por paso sin invertir su sentido de marcha.
 * - Usar `ListaDoble` (`shared/listaDoble.js`) para **rutas lineales (ida y vuelta)**
 *   con dos terminales extremos donde el bus debe invertir su dirección al
 *   llegar al final del trayecto.
 */
import { NodoRuta } from './listaDoble.js';

export class ListaCircular {
  constructor() {
    /** @type {NodoRuta|null} */
    this.cabeza = null;
    /** @type {NodoRuta|null} */
    this.cola = null;
    this._tamano = 0;
  }

  /**
   * Inserta un nodo al final del circuito y cierra el enlace hacia `cabeza`. O(1).
   * @param {number} nodoId - Id del nodo en el grafo vial.
   * @returns {NodoRuta} El nodo insertado.
   */
  insertar(nodoId) {
    const nodo = new NodoRuta(nodoId, this._tamano);
    if (this.cabeza === null) {
      this.cabeza = nodo;
      this.cola = nodo;
      nodo.siguiente = nodo; // Apunta a sí mismo al ser el único elemento
    } else {
      nodo.siguiente = this.cabeza;
      this.cola.siguiente = nodo;
      this.cola = nodo;
    }
    this._tamano++;
    return nodo;
  }

  /** Alias de compatibilidad con `ListaDoble.agregarAlFinal`. O(1). */
  agregarAlFinal(nodoId) {
    return this.insertar(nodoId);
  }

  /**
   * Devuelve el nodo siguiente en el circuito (desde `cola` vuelve a `cabeza`). O(1).
   * @param {NodoRuta|null} nodo
   * @returns {NodoRuta|null}
   */
  siguiente(nodo) {
    if (nodo === null || nodo === undefined) return null;
    return nodo.siguiente;
  }

  /**
   * Recorre exactamente una vuelta completa (o `vueltas` vueltas) ejecutando `callback`. O(n * vueltas).
   * Evita bucles infinitos deteniéndose por contador de nodos (`_tamano * vueltas`).
   * @param {(nodo: NodoRuta, paso: number) => void} callback
   * @param {number} [vueltas=1]
   */
  recorrer(callback, vueltas = 1) {
    if (this._tamano === 0 || vueltas <= 0) return;
    const totalPasos = this._tamano * vueltas;
    let actual = this.cabeza;
    for (let paso = 0; paso < totalPasos; paso++) {
      callback(actual, paso);
      actual = actual.siguiente;
    }
  }

  /** Cantidad de nodos en la lista circular. O(1). */
  tamaño() {
    return this._tamano;
  }

  /** Getter de compatibilidad con `ListaDoble.tamano`. */
  get tamano() {
    return this._tamano;
  }

  /**
   * Devuelve los ids de los nodos en una vuelta completa. O(n).
   * @returns {number[]}
   */
  aArreglo() {
    const ids = [];
    this.recorrer((nodo) => ids.push(nodo.nodoId), 1);
    return ids;
  }

  /** Helper de avance continuo en circuito (compatibilidad con `ListaDoble.avanzar`). O(1). */
  static avanzar(nodo) {
    return nodo ? nodo.siguiente : null;
  }

  /** Id del tramo saliente desde `nodo` en el circuito. O(1). */
  static tramoHacia(nodo) {
    return nodo ? nodo.tramoSiguiente : -1;
  }
}