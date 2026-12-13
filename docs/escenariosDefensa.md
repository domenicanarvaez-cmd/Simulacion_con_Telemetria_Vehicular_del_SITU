# Guía de Defensa: Módulo de Escenarios de Ruta (Deshacer / Rehacer)

Este documento explica de forma sencilla cómo funciona el cambio de escenarios de ruta en el sistema **Telemetría SITU**, cómo operan internamente las dos pilas para **Deshacer** y **Rehacer**, por qué sus operaciones tienen complejidad constante $O(1)$ y cómo se conectan con el servidor, la simulación y la persistencia en disco.

---

## 1. ¿Qué es un "Escenario de Ruta" en nuestro sistema?

Cuando el evaluador detecta congestión en una línea de bus del SITU, propone un recorrido alternativo (una lista de nodos). Desde el dashboard, el operador puede:

1. **Aplicar** la ruta propuesta (o restaurar la original).
2. **Deshacer** el último cambio si quiere volver al recorrido que estaba antes.
3. **Rehacer** un cambio que acabó de deshacer.

Cada vez que se aplica un cambio, el sistema guarda un **objeto comando** con dos fotos del recorrido:
* `anterior`: la lista de nodos que tenía la línea justo antes del cambio.
* `nuevo`: la lista de nodos a la que cambió la línea.
* Además guarda `lineaId`, `descripcion` y `ts` (marca de tiempo).

---

## 2. ¿Cómo funcionan las dos pilas (Deshacer y Rehacer)?

Para gestionar el historial usamos el patrón **Command (Comando)** apoyado en **dos pilas independientes** (`Pila` en `server/src/escenarios/pila.js`), que siguen el principio **LIFO** (*Last In, First Out* — el último en entrar es el primero en salir):

* **`pilaDeshacer` (Historial activo):** Guarda los cambios que ya están aplicados en la simulación. La cima siempre tiene el cambio más reciente.
* **`pilaRehacer` (Cambios revertidos):** Guarda temporalmente los cambios que el usuario acaba de deshacer, por si decide volver a aplicarlos.

### Reglas de movimiento entre pilas

1. **Al Aplicar un escenario (`aplicar`):**
   * Se reemplaza la ruta de la línea en el sistema con `nuevo`.
   * Se apila (`push`) el comando en `pilaDeshacer`.
   * **Se vacía `pilaRehacer` (`vaciar()`):** al tomar un camino nuevo, la rama futura de cambios deshechos deja de tener sentido (igual que en Word o el navegador).
2. **Al Deshacer (`deshacer`):**
   * Se saca (`pop`) el comando de la cima de `pilaDeshacer`.
   * Se restaura en el sistema el recorrido `anterior` de ese comando.
   * Se apila (`push`) ese mismo comando en `pilaRehacer`.
3. **Al Rehacer (`rehacer`):**
   * Se saca (`pop`) el comando de la cima de `pilaRehacer`.
   * Se vuelve a aplicar en el sistema el recorrido `nuevo` de ese comando.
   * Se apila (`push`) de regreso en `pilaDeshacer`.

---

## 3. Diagrama de secuencia de las operaciones

A continuación se muestra paso a paso qué ocurre en ambas pilas cuando un usuario aplica dos cambios (`C1` y `C2`), luego presiona **Deshacer**, luego **Rehacer**, y finalmente aplica un cambio nuevo (`C3`):

```text
ESTADO INICIAL (Todas las líneas con su recorrido original R0)
  pilaDeshacer: [ vacía ]          pilaRehacer: [ vacía ]          Ruta vigente: R0
         │
         ▼  1. Usuario aplica C1 (R0 → R1)
  pilaDeshacer: [ C1 ]             pilaRehacer: [ vacía ]          Ruta vigente: R1
         │
         ▼  2. Usuario aplica C2 (R1 → R2)
  pilaDeshacer: [ C2 (cima), C1 ]  pilaRehacer: [ vacía ]          Ruta vigente: R2
         │
         ▼  3. Usuario presiona DESHACER (pop de Deshacer → restaura R1 → push a Rehacer)
  pilaDeshacer: [ C1 ]             pilaRehacer: [ C2 ]             Ruta vigente: R1
         │
         ▼  4. Usuario presiona REHACER (pop de Rehacer → reaplica R2 → push a Deshacer)
  pilaDeshacer: [ C2 (cima), C1 ]  pilaRehacer: [ vacía ]          Ruta vigente: R2
         │
         ▼  5. Usuario aplica C3 (R2 → R3) — se vacía pilaRehacer
  pilaDeshacer: [ C3, C2, C1 ]     pilaRehacer: [ vacía ]          Ruta vigente: R3

  ```




**Flujo de comunicación en tiempo**  
```text
real (Dashboard ↔ Servidor ↔ Simulador)
Dashboard (React)                   Servidor (Node + Socket.IO)              Simulador
         │                                        │                                │
         │── emit('escenarios:aplicar' /          │                                │
         │        'cambiarEscenario', lineaId) ──▶│                                │
         │                                        │── GestorEscenarios.aplicar()   │
         │                                        │── push en pilaDeshacer         │
         │                                        │── guardarEscenariosJSON()      │
         │                                        │                                │
         │                                        │── emit('rutas', nuevoRecorrido)▶│ (Reubica buses)
         │◀── emit('escenarios' /                 │                                │
         │         'escenarioActual', estado) ────│                                │
         │◀── emit('red', redPublica) ────────────│        
                                 │

```

4. **¿Por qué push y pop tienen complejidad $O(1)$?**
En la defensa es muy probable que pregunten por el rendimiento de nuestra estructura de datos:
- ¿Cómo está implementada Pila? Internamente utiliza nodos enlazados (o un puntero directo a la cima / tope de la pila) donde cada elemento conoce únicamente al elemento que está debajo de él.
- push(valor) en $O(1)$: Para insertar un nuevo escenario no hay que recorrer los elementos anteriores ni desplazar posiciones en memoria (como pasaría si insertáramos al inicio de un arreglo). Simplemente se crea el nodo, apunta a la cima actual y se actualiza el puntero cima al nuevo nodo. Toma siempre 1 paso, sin importar si hay 5 o 10,000 escenarios guardados.
- pop() en $O(1)$: Para sacar el último escenario tampoco se recorre la estructura. Se toma el dato de cima, se mueve el puntero cima al nodo siguiente (cima.siguiente) y se devuelve el dato. Siempre toma tiempo constante $O(1)$.
- estaVacia() en $O(1)$: Basta con verificar si cima === null (o si el tamaño es 0), lo cual sirve para habilitar o deshabilitar los botones Deshacer y Rehacer en el dashboard sin recorrer la pila.Nota para la defensa: Aunque push y pop son $O(1)$, la operación a
- Arreglo() (usada solo para enviar el resumen visual al dashboard o exportar a JSON) sí es $O(n)$ porque recorre los $n$ comandos apilados para listarlos en pantalla. Como el historial de escenarios de un operador tiene decenas de cambios (no millones), ese recorrido es instantáneo.