/**
 * Servidor de ingesta y evaluación de rutas del SITU.
 *
 * Flujo:
 *   simulador ──telemetria──▶ validación ──▶ BufferCircular
 *   consumidor (cada 100 ms): buffer → métricas de latencia → índice BST → seguimiento de flota → acumulador de tramos
 *   cada 1 s: eventos metricas y flota al dashboard
 *   cada 5 s: evaluación de líneas y propuesta de rutas (evento evaluacion)
 *   escenarios: el dashboard aplica la ruta propuesta de una línea y puede
 *   deshacer o rehacer el cambio; el simulador recibe el recorrido vigente.
 *
 * Uso: node src/index.js
 */
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { Server } from 'socket.io';
import { ZONAS_CONGESTION } from '../../shared/zonasCongestion.js';
import { BufferCircular } from './bufferCircular.js';
import { Metricas } from './metricas.js';
import { esTramaValida } from './validacion.js';
import { config } from './config.js';
import { crearProcesador, crearConsumidor } from './ingesta.js';
import { Grafo } from './rutas/grafo.js';
import { AcumuladorTramos } from './rutas/acumuladorTramos.js';
import { EvaluadorRutas } from './rutas/evaluadorRutas.js';
import { construirLinea, construirLineas } from './rutas/lineas.js';
import { SeguimientoFlota } from './flota/seguimientoFlota.js';
import { GestorEscenarios } from './escenarios/gestorEscenarios.js';
import {
  guardarEscenariosJSON,
  cargarEscenariosJSON,
} from './escenarios/persistenciaEscenarios.js';
import { construirRedLoja, paradasDeRecorrido } from '../../shared/redLoja.js';
import { LISTA_RUTAS_SITU } from '../../shared/rutasSitu.js';
import { ClienteOSRM } from './rutas/clienteOSRM.js';
import { paradasDeTrayecto } from './rutas/tramosOSRM.js';
import { recomendarRuta } from './rutas/rutaMenorEmision.js';
import { IndiceUnidades } from './arbol/indiceUnidades.js';

const RUTA_ESCENARIOS = join(
  dirname(fileURLToPath(import.meta.url)),
  '../data/escenarios.json',
);

// Estructuras creadas una sola vez al iniciar.
const red = construirRedLoja();
const grafo = Grafo.desdeRed(red);
const lineas = construirLineas(grafo, red.lineas);
const acumulador = new AcumuladorTramos(grafo.numTramos);
const flota = new SeguimientoFlota(grafo, lineas, acumulador, config);
const evaluador = new EvaluadorRutas(grafo, acumulador, config.factores);
const buffer = new BufferCircular(config.capacidad);
const metricas = new Metricas();
const indiceUnidades = new IndiceUnidades();

const procesarTrama = crearProcesador({ buffer, metricas, validar: esTramaValida });
const consumir = crearConsumidor({
  buffer,
  metricas,
  flota,
  reloj: Date.now,
  indiceUnidades,
});

// Recorridos originales, para comparar contra los escenarios aplicados.
const recorridosOriginales = red.lineas.map((l) => [...l.nodos]);

/** Zonas cuyo horario pico está activo en este momento. */
function zonasActivasAhora() {
  const ahora = new Date();
  const hora = ahora.getHours() + ahora.getMinutes() / 60;
  return ZONAS_CONGESTION
    .filter((zona) => zona.horarios.some(([inicio, fin]) => hora >= inicio && hora <= fin))
    .map((zona) => ({
      id: zona.id,
      nombre: zona.nombre,
      lat: zona.area.lat,
      lon: zona.area.lon,
      radioM: zona.area.radioM,
      factorVelocidad: zona.factorVelocidad,
    }));
}

// Datos estáticos de la red para dibujar el mapa (sin el factor de congestión).
const redPublica = {
  nodos: red.nodos,
  tramos: red.tramos.map(({ id, a, b, km }) => ({ id, a, b, km })),
  lineas: red.lineas.map(({ id, nombre, color, nodos, paradas }) => ({ id, nombre, color, nodos, paradas })),
};

const io = new Server(config.puerto, { cors: { origin: '*' } });
let ultimaEvaluacion = null;

let zonasActivas = [];

const IDS_ZONAS = new Set(
  ZONAS_CONGESTION.map((zona) => zona.id)
);

/** Recorrido vigente de una línea en el formato del evento `rutas`. */
const recorridoVigente = (i) => ({ lineaId: i, nodos: redPublica.lineas[i].nodos, paradas: redPublica.lineas[i].paradas });

/**
 * Reemplaza el recorrido de una línea en todo el sistema: ListaDoble del
 * servidor, seguimiento de sus unidades, datos del mapa y simulador.
 */
function cambiarRuta(i, nodos) {
  const paradas = paradasDeRecorrido(nodos);
  lineas[i].ruta = construirLinea(grafo, { ...red.lineas[i], nodos, paradas }).ruta;
  const reiniciadas = flota.reiniciarLinea(i);
  redPublica.lineas[i] = { ...redPublica.lineas[i], nodos, paradas };

  io.to('simulador').emit('rutas', recorridoVigente(i));
  io.to('dashboard').emit('red', redPublica);
  console.log(`[escenario] ${lineas[i].nombre}: ${nodos.length} nodos, ${reiniciadas} unidades reubicadas`);
}

const escenarios = new GestorEscenarios(cambiarRuta);

// Restaura escenarios y recorridos vigentes desde disco si existe un archivo guardado.
const escenariosGuardados = cargarEscenariosJSON(RUTA_ESCENARIOS);
if (escenariosGuardados) {
  escenarios.importar(escenariosGuardados);
  console.log(`[escenario] Historial restaurado desde ${RUTA_ESCENARIOS}`);
}

// Ruta de menor emisión por trayecto real del SITU (RUT-8, para DASH-8).
const clienteOSRM = new ClienteOSRM();
/** Recomendaciones ya calculadas por "trayecto@hora", para no repetir peticiones a OSRM. */
const recomendaciones = new Map();

/** Busca un trayecto real por su id, por ejemplo "L2_Ida". */
function trayectoPorId(trayectoId) {
  const clave = String(trayectoId).toUpperCase();
  for (const ruta of LISTA_RUTAS_SITU) {
    for (const t of Object.values(ruta.trayectos)) if (String(t.id).toUpperCase() === clave) return t;
  }
  return null;
}

/**
 * Calcula (o toma de la caché) la ruta recomendada de un trayecto y la envía
 * al socket que la pidió. Hora por defecto: la hora actual.
 */
async function enviarRecomendacion(socket, { trayectoId, hora } = {}) {
  const trayecto = trayectoPorId(trayectoId);
  if (!trayecto || trayecto.paradas.length < 2) {
    socket.emit('recomendacion:error', `Trayecto inexistente o sin paradas: ${trayectoId}`);
    return;
  }
  const ahora = new Date();
  const h = Number.isFinite(hora) ? hora : ahora.getHours() + ahora.getMinutes() / 60;
  const clave = `${trayecto.id}@${Math.floor(h * 2) / 2}`; // misma media hora = mismo resultado
  if (!recomendaciones.has(clave)) {
    // Se guarda la promesa: si dos dashboards piden lo mismo a la vez, OSRM se consulta una vez.
    recomendaciones.set(clave, recomendarRuta(clienteOSRM, paradasDeTrayecto(trayecto), { hora: h }));
  }
  try {
    const resultado = await recomendaciones.get(clave);
    socket.emit('recomendacion', { trayectoId: trayecto.id, ...resultado });
  } catch (err) {
    recomendaciones.delete(clave); // permite reintentar si OSRM falló
    console.error('[error] recomendación:', err.message);
    socket.emit('recomendacion:error', err.message);
  }
}

function evaluar() {
  ultimaEvaluacion = {
    ts: Date.now(),
    lineas: lineas.map((l, i) => evaluador.evaluarLinea(l, recorridosOriginales[i])),
    velocidadTramos: evaluador.velocidadesPorTramo(),
  };
  io.to('dashboard').emit('evaluacion', ultimaEvaluacion);
}

/** Ejecuta una acción de escenario y publica el resultado. */
function accionEscenario(socket, accion) {
  try {
    const resultado = accion();
    if (resultado === null) {
      socket.emit('escenarios:error', 'No hay cambios para esta acción.');
      return;
    }
    guardarEscenariosJSON(RUTA_ESCENARIOS, escenarios.exportar());
    evaluar();
    const estadoActual = escenarios.estado();
    io.to('dashboard').emit('escenarios', estadoActual);
    io.to('dashboard').emit('escenarioActual', estadoActual);
  } catch (err) {
    console.error('[error] escenario:', err.message);
    socket.emit('escenarios:error', err.message);
  }
}

io.on('connection', (socket) => {
  const rol = socket.handshake.query.rol ?? 'desconocido';
  console.log(`[conexión] ${rol} ${socket.id}`);

  if (rol === 'simulador') {
    socket.join('simulador');
    // Si el simulador se reinicia, recibe los recorridos vigentes.
    lineas.forEach((_, i) => socket.emit('rutas', recorridoVigente(i)));
    socket.on('zonas', (datos) => {
      if (!Array.isArray(datos)) return;

      const zonasValidas = new Map();

      for (const zona of datos) {
        if (!zona || typeof zona !== 'object') continue;
        if (!IDS_ZONAS.has(zona.id)) continue;

        if (!Number.isInteger(zona.unidades) || zona.unidades <= 0) continue;
        if (!Number.isFinite(zona.velocidadPromedio) || zona.velocidadPromedio < 0) continue;
        if (!Number.isInteger(zona.detenidas) ||
            zona.detenidas < 0 ||
            zona.detenidas > zona.unidades) continue;

        if (!['baja', 'media', 'alta'].includes(zona.intensidad)) continue;

        zonasValidas.set(zona.id, {
          id: zona.id,
          unidades: zona.unidades,
          velocidadPromedio: zona.velocidadPromedio,
          detenidas: zona.detenidas,
          intensidad: zona.intensidad
        });
      }

      zonasActivas = [...zonasValidas.values()];

      io.to('dashboard').emit('zonas', zonasActivas);
    });

    socket.on('disconnect', () => {
      zonasActivas = [];
      io.to('dashboard').emit('zonas', zonasActivas);
    });
  }

  if (rol === 'dashboard') {
    socket.join('dashboard');
    socket.emit('red', redPublica);
    socket.emit('zonas', zonasActivas);
    socket.emit('escenarios', escenarios.estado());
    socket.emit('escenarioActual', escenarios.estado());
    if (ultimaEvaluacion) socket.emit('evaluacion', ultimaEvaluacion);

    socket.on('escenarios:aplicar', (lineaId) => accionEscenario(socket, () => {
      const i = lineas.findIndex((l) => l.id === lineaId);
      if (i < 0) throw new Error(`Línea inexistente: ${lineaId}`);
      const evaluacion = evaluador.evaluarLinea(lineas[i]);
      if (!evaluacion.propuesta || evaluacion.mismaRuta) return null;
      return escenarios.aplicar(i, evaluacion.nodos, evaluacion.propuesta.nodos, `${lineas[i].nombre}: ruta propuesta`);
    }));
    socket.on('escenarios:restaurar', (lineaId) => accionEscenario(socket, () => {
      const i = lineas.findIndex((l) => l.id === lineaId);
      if (i < 0) throw new Error(`Línea inexistente: ${lineaId}`);
      const vigente = lineas[i].ruta.aArreglo();
      if (vigente.join() === recorridosOriginales[i].join()) return null;
      return escenarios.aplicar(i, vigente, recorridosOriginales[i], `${lineas[i].nombre}: ruta original`);
    }));
    socket.on('escenarios:deshacer', () => accionEscenario(socket, () => escenarios.deshacer()));
    socket.on('escenarios:rehacer', () => accionEscenario(socket, () => escenarios.rehacer()));
    socket.on('recomendacion:pedir', (pedido) => enviarRecomendacion(socket, pedido));
  }

  // Alias requeridos por ESC-4 (compatibilidad con DASH-7)
  const aplicarPorLinea = (payload) => accionEscenario(socket, () => {
    const lineaId = typeof payload === 'object' && payload !== null ? payload.lineaId : payload;
    const i = lineas.findIndex((l) => l.id === lineaId);
    if (i < 0) throw new Error(`Línea inexistente: ${lineaId}`);
    const evaluacion = evaluador.evaluarLinea(lineas[i]);
    if (!evaluacion.propuesta || evaluacion.mismaRuta) return null;
    return escenarios.aplicar(
      i,
      evaluacion.nodos,
      evaluacion.propuesta.nodos,
      payload?.descripcion ?? `${lineas[i].nombre}: ruta propuesta`,
    );
  });

  socket.on('escenarios:aplicar', aplicarPorLinea);
  socket.on('cambiarEscenario', aplicarPorLinea);

  socket.on('escenarios:restaurar', (lineaId) => accionEscenario(socket, () => {
    const i = lineas.findIndex((l) => l.id === lineaId);
    if (i < 0) throw new Error(`Línea inexistente: ${lineaId}`);
    const vigente = lineas[i].ruta.aArreglo();
    if (vigente.join() === recorridosOriginales[i].join()) return null;
    return escenarios.aplicar(i, vigente, recorridosOriginales[i], `${lineas[i].nombre}: ruta original`);
  }));

  const ejecutarDeshacer = () => accionEscenario(socket, () => escenarios.deshacer());
  const ejecutarRehacer = () => accionEscenario(socket, () => escenarios.rehacer());

  socket.on('escenarios:deshacer', ejecutarDeshacer);
  socket.on('deshacer', ejecutarDeshacer);

  socket.on('escenarios:rehacer', ejecutarRehacer);
  socket.on('rehacer', ejecutarRehacer);

  // Consultas al índice BST de unidades (AA1-U3 / Issue #103)
  socket.on('unidades:buscar', (datos) => {
    const id = datos?.id;
    socket.emit('unidades:encontrada', {
      id: id ?? null,
      unidad: indiceUnidades.buscarUnidad(id),
    });
  });

  socket.on('unidades:rango', (datos) => {
    const { min, max } = datos ?? {};
    socket.emit('unidades:rango:resultado', {
      min: min ?? null,
      max: max ?? null,
      unidades: indiceUnidades.unidadesEnRango(min, max),
    });
  });

  socket.on('unidades:ordenadas', () => {
    socket.emit('unidades:ordenadas:resultado', {
      total: indiceUnidades.totalUnidades,
      unidades: indiceUnidades.listarOrdenadas(),
    });
  });

  // Camino crítico: validar y escribir en O(1), sin crear objetos.
  socket.on('telemetria', (trama) => {
    try {
      procesarTrama(trama);
    } catch (err) {
      metricas.registrarInvalida();
      console.error('[error] trama no procesada:', err.message);
    }
  });

  socket.on('disconnect', (motivo) => console.log(`[desconexión] ${rol} ${socket.id} (${motivo})`));
});

// Consumidor: vacía el buffer en orden FIFO (RF-07).
setInterval(() => {
  try {
    consumir();
  } catch (err) {
    console.error('[error] consumidor:', err.message);
  }
}, config.intervaloConsumoMs);

// Métricas y posición de la flota (RF-11, RF-12).
setInterval(() => {
  try {
    const datos = metricas.resumen(buffer);
    datos.unidadesActivas = flota.unidadesActivas;
    datos.pasadasRegistradas = acumulador.totalPasadas();
    io.to('dashboard').emit('metricas', datos);
    const instantanea = flota.instantanea();
    io.to('dashboard').emit('flota', instantanea);
    io.to('dashboard').emit('posiciones', instantanea);
    io.to('dashboard').emit('zonas', zonasActivasAhora());

    console.log(
      `[métricas] λ=${datos.tramasPorSegundo} tramas/s · L=${datos.latenciaPromedio} ms · ` +
      `heap=${(datos.heapUsed / 1048576).toFixed(1)} MiB · unidades=${datos.unidadesActivas} · ` +
      `pasadas=${datos.pasadasRegistradas} · pérdidas=${datos.perdidas} · inválidas=${datos.invalidas}`
    );
  } catch (err) {
    console.error('[error] métricas:', err.message);
  }
}, config.intervaloMetricasMs);

// Evaluación de líneas y propuesta de rutas (RF-09, RF-10).
setInterval(() => {
  try {
    evaluar();
  } catch (err) {
    console.error('[error] evaluación:', err.message);
  }
}, config.intervaloEvaluacionMs);

console.log(
  `Servidor en http://localhost:${config.puerto} · C=${config.capacidad} ` +
  `(${(buffer.bytesReservados / 1024).toFixed(0)} KiB) · red: ${grafo.numNodos} nodos, ` +
  `${grafo.numTramos} tramos, ${lineas.length} líneas`
);