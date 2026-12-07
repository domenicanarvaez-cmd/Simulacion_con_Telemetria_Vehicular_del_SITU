/**
 * Escenarios de simulación con Deshacer y Rehacer (ESC-2, issue #43).
 *
 * Permite cambiar la configuración de la simulación y revertir o reaplicar
 * cambios mediante dos pilas LIFO (`pilaDeshacer` y `pilaRehacer`):
 *  - aplicar:  apila el cambio en `pilaDeshacer` y vacía `pilaRehacer`.
 *  - deshacer: mueve de `pilaDeshacer` a `pilaRehacer` y restaura el anterior.
 *  - rehacer:  mueve de `pilaRehacer` a `pilaDeshacer` y reaplica el nuevo.
 */
import { Pila } from './Pila.js';

/**
 * Clona un snapshot de escenario de simulación asegurando inmutabilidad.
 * @param {{
 *   rutasActivas?: Array|Object,
 *   zonasActivas?: Array|Object,
 *   numeroBuses?: number,
 *   horaSimulada?: number|string|Date
 * }} escenario
 */
function clonarEscenario(escenario = {}) {
  return {
    rutasActivas: structuredClone(escenario.rutasActivas ?? []),
    zonasActivas: structuredClone(escenario.zonasActivas ?? []),
    numeroBuses: escenario.numeroBuses ?? 0,
    horaSimulada: escenario.horaSimulada instanceof Date
      ? new Date(escenario.horaSimulada.getTime())
      : (escenario.horaSimulada ?? 0),
  };
}

export class GestorEscenarios {
  /**
   * @param {Function} [aplicarCambio]
   *        Callback ejecutado al aplicar, deshacer o rehacer.
   *        - Para cambios de línea: `(lineaId, nodos) => void`
   *        - Para escenarios completos: `(estadoEscenario) => void`
   * @param {() => number} [reloj=Date.now]  Fuente de tiempo para timestamps.
   * @param {object} [escenarioInicial]      Configuración inicial de la simulación.
   */
  constructor(aplicarCambio = () => {}, reloj = Date.now, escenarioInicial = null) {
    this.cambiarRuta = aplicarCambio;
    this.reloj = reloj;
    this.pilaDeshacer = new Pila();
    this.pilaRehacer = new Pila();
    this.escenarioActual = escenarioInicial ? clonarEscenario(escenarioInicial) : null;
  }

  /**
   * Aplica un nuevo escenario completo de simulación (`rutasActivas`, `zonasActivas`,
   * `numeroBuses`, `horaSimulada`), guarda el estado anterior en `pilaDeshacer`
   * y vacía `pilaRehacer`.
   *
   * @param {{
   *   rutasActivas: Array|Object,
   *   zonasActivas: Array|Object,
   *   numeroBuses: number,
   *   horaSimulada: number|string|Date
   * }} nuevoEscenario
   * @param {string} [descripcion='Cambio de escenario']
   */
  aplicarEscenario(nuevoEscenario, descripcion = 'Cambio de escenario') {
    const anterior = this.escenarioActual ? clonarEscenario(this.escenarioActual) : null;
    const nuevo = clonarEscenario(nuevoEscenario);

    const comando = {
      tipo: 'escenario',
      anterior,
      nuevo,
      descripcion,
      ts: this.reloj(),
    };

    this.escenarioActual = clonarEscenario(nuevo);
    this.cambiarRuta(clonarEscenario(nuevo));
    this.pilaDeshacer.push(comando);
    this.pilaRehacer.vaciar();
    return comando;
  }

  /**
   * Aplica un nuevo recorrido a una línea (compatibilidad con el servidor).
   * @param {number} lineaId
   * @param {number[]} anterior  Recorrido vigente.
   * @param {number[]} nuevo     Recorrido a aplicar.
   * @param {string} descripcion
   */
  aplicar(lineaId, anterior, nuevo, descripcion) {
    const comando = {
      tipo: 'ruta',
      lineaId,
      anterior: [...anterior],
      nuevo: [...nuevo],
      descripcion,
      ts: this.reloj(),
    };
    this.cambiarRuta(lineaId, comando.nuevo);
    this.pilaDeshacer.push(comando);
    this.pilaRehacer.vaciar();
    return comando;
  }

  /** Revierte el último cambio (saca de `pilaDeshacer` y lo pone en `pilaRehacer`). */
  deshacer() {
    const comando = this.pilaDeshacer.pop();
    if (comando === null) return null;

    if (comando.tipo === 'escenario') {
      this.escenarioActual = comando.anterior ? clonarEscenario(comando.anterior) : null;
      this.cambiarRuta(this.escenarioActual ? clonarEscenario(this.escenarioActual) : null);
    } else {
      this.cambiarRuta(comando.lineaId, comando.anterior);
    }

    this.pilaRehacer.push(comando);
    return comando;
  }

  /** Vuelve a aplicar el último cambio revertido (saca de `pilaRehacer` y lo pone en `pilaDeshacer`). */
  rehacer() {
    const comando = this.pilaRehacer.pop();
    if (comando === null) return null;

    if (comando.tipo === 'escenario') {
      this.escenarioActual = clonarEscenario(comando.nuevo);
      this.cambiarRuta(clonarEscenario(this.escenarioActual));
    } else {
      this.cambiarRuta(comando.lineaId, comando.nuevo);
    }

    this.pilaDeshacer.push(comando);
    return comando;
  }

  /** Estado resumido para el dashboard. */
  estado() {
    const resumir = (c) => ({
      lineaId: c.lineaId ?? null,
      descripcion: c.descripcion,
      ts: c.ts,
    });
    return {
      puedeDeshacer: !this.pilaDeshacer.estaVacia(),
      puedeRehacer: !this.pilaRehacer.estaVacia(),
      historial: this.pilaDeshacer.aArreglo().map(resumir),
      rehacer: this.pilaRehacer.aArreglo().map(resumir),
      escenarioActual: this.escenarioActual ? clonarEscenario(this.escenarioActual) : null,
    };
  }
}