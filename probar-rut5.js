/**
 * Prueba manual de RUT-5 (no se sube al repositorio).
 * Pide a OSRM la ruta de la L2 (ida), simula 3 pasadas por tramo en hora pico
 * usando las zonas de congestión de SHA-2 y muestra qué tramos salen congestionados.
 * Uso: node probar-rut5.js
 */
import { RUTAS_SITU } from './shared/rutasSitu.js';
import { zonaEn } from './shared/zonasCongestion.js';
import { ClienteOSRM } from './server/src/rutas/clienteOSRM.js';
import { paradasDeTrayecto, construirRedDesdeOSRM, crearEstructuras } from './server/src/rutas/tramosOSRM.js';
import { EvaluadorRutas } from './server/src/rutas/evaluadorRutas.js';
import { config } from './server/src/config.js';

const HORA = 7.5; // 07:30, hora pico de la mañana

const paradas = paradasDeTrayecto(RUTAS_SITU.L2.trayectos.ida);
const { principal: ruta } = await new ClienteOSRM().obtenerRuta(paradas);
const red = construirRedDesdeOSRM([{ id: 0, nombre: 'Línea 2', color: '#E63946', paradas, ruta }]);
const { grafo, acumulador } = crearEstructuras(red);

// Telemetría simulada: en una zona congestionada el bus va más lento
// (factorVelocidad 0.4 → tarda 1 / 0.4 = 2,5 veces más).
for (const t of red.tramos) {
  const medio = t.coordenadas[Math.floor(t.coordenadas.length / 2)];
  const zona = zonaEn(medio.lat, medio.lng, HORA);
  const factor = zona ? 1 / zona.factorVelocidad : 1.1;
  for (let i = 0; i < 3; i++) acumulador.registrarPasada(t.id, t.duracionLibreS * factor, 0);
}

const evaluador = new EvaluadorRutas(grafo, acumulador, config.factores);
console.log(`Umbral: índice ≥ ${config.congestion.umbralIndice}, mínimo ${config.congestion.pasadasMinimas} pasadas\n`);

console.table(evaluador.evaluarTramos().map((t) => ({
  tramo: `${t.a} → ${t.b}`,
  'seg. sin tráfico': Math.round(t.segundosLibre),
  'seg. reales': Math.round(t.segundosReal),
  indice: t.indice.toFixed(2),
  congestionado: t.congestionado ? 'SÍ' : '',
})));

console.log('Los 5 tramos más lentos:');
evaluador.tramosMasLentos(5).forEach((t, i) => console.log(`  ${i + 1}. ${t.a} → ${t.b}  (índice ${t.indice.toFixed(2)})`));
