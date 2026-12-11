/**
 * Estructura de datos Pila (LIFO: Last In, First Out) sobre nodos enlazados.
 *
 * Se utiliza en `GestorEscenarios` para gestionar el historial de cambios de
 * ruta (`pilaDeshacer` y `pilaRehacer`). Todas las operaciones principales
 * (`push`, `pop`, `peek`, `estaVacia`, `vaciar`) se ejecutan en tiempo
 * constante O(1) al operar únicamente sobre la referencia a la cima.
 */

/**
 * Nodo interno de la pila.
 * Almacena el valor apilado y la referencia al nodo inmediatamente inferior.
 */
class NodoPila {
  /**
   * @param {*} valor - Dato o comando almacenado en este nivel de la pila.
   * @param {NodoPila|null} debajo - Nodo que queda debajo en la estructura.
   */
  constructor(valor, debajo) {
    this.valor = valor;
    /** @type {NodoPila|null} */
    this.debajo = debajo;
  }
}

export class Pila {
  constructor() {
    /** Referencia al elemento superior de la pila (`null` si está vacía). @type {NodoPila|null} */
    this.cima = null;
    /** Cantidad actual de elementos apilados. @type {number} */
    this.tamano = 0;
  }

  /**
   * Inserta un nuevo elemento en la cima de la pila.
   * Complejidad temporal: O(1).
   * @param {*} valor - Elemento a apilar.
   */
  push(valor) {
    this.cima = new NodoPila(valor, this.cima);
    this.tamano++;
  }

  /**
   * Retira y devuelve el elemento ubicado en la cima de la pila (LIFO).
   * Si la pila está vacía, devuelve `null` sin lanzar error ni alterar el tamaño.
   * Complejidad temporal: O(1).
   * @returns {*|null} El último elemento apilado, o `null` si está vacía.
   */
  pop() {
    if (this.cima === null) return null;
    const { valor } = this.cima;
    this.cima = this.cima.debajo;
    this.tamano--;
    return valor;
  }

  /**
   * Consulta el elemento ubicado en la cima sin retirarlo de la pila.
   * Complejidad temporal: O(1).
   * @returns {*|null} El elemento en la cima, o `null` si la pila está vacía.
   */
  peek() {
    return this.cima === null ? null : this.cima.valor;
  }

  /**
   * Indica si la pila no contiene elementos.
   * Complejidad temporal: O(1).
   * @returns {boolean} `true` si está vacía, `false` en caso contrario.
   */
  estaVacia() {
    return this.cima === null;
  }

  /**
   * Elimina todos los elementos de la pila restableciendo la cima y el contador.
   * Complejidad temporal: O(1).
   */
  vaciar() {
    this.cima = null;
    this.tamano = 0;
  }

  /**
   * Devuelve una copia de los valores en un arreglo, ordenados desde la cima
   * hacia la base de la pila (sin modificar la estructura).
   * Complejidad temporal: O(n).
   * @returns {Array<*>}
   */
  aArreglo() {
    const valores = [];
    for (let n = this.cima; n !== null; n = n.debajo) {
      valores.push(n.valor);
    }
    return valores;
  }
}
