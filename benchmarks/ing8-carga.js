/**
 * Prueba de carga ING-8: 10, 50, 100 y 200 buses a 10 Hz.
 *
 * Levanta un servidor por caso, conecta un dashboard y ejecuta el simulador.
 * Guarda los resultados en benchmarks/resultados-carga.csv.
 *
 * Ejecutar: node benchmarks/ing8-carga.js
 */

import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { io } from 'socket.io-client';

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const RUTA_CSV = resolve(RAIZ, 'benchmarks/resultados-carga.csv');
const CASOS = [10, 50, 100, 200];
const HZ = 10;
const DURACION_S = 10;
const PUERTO_BASE = 3100;

const esperar = (ms) => new Promise((resolveEspera) => setTimeout(resolveEspera, ms));

function promedio(valores) {
  return valores.length === 0 ? 0 : valores.reduce((a, b) => a + b, 0) / valores.length;
}

function capturarSalida(hijo) {
  let salida = '';
  let error = '';
  hijo.stdout.on('data', (dato) => { salida += dato.toString(); });
  hijo.stderr.on('data', (dato) => { error += dato.toString(); });
  return {
    salida: () => salida,
    error: () => error,
  };
}

async function conectarDashboard(url) {
  const socket = io(url, {
    query: { rol: 'dashboard' },
    reconnection: true,
    reconnectionAttempts: 50,
    reconnectionDelay: 100,
    transports: ['websocket'],
  });

  try {
    await Promise.race([
      once(socket, 'connect'),
      esperar(5000).then(() => { throw new Error(`No se pudo conectar al servidor ${url}`); }),
    ]);
  } catch (err) {
    socket.disconnect();
    throw err;
  }

  return socket;
}

async function detenerProceso(hijo) {
  if (hijo.exitCode !== null) return;
  hijo.kill('SIGTERM');
  await Promise.race([
    once(hijo, 'exit'),
    esperar(3000),
  ]);
  if (hijo.exitCode === null) hijo.kill('SIGKILL');
}

async function ejecutarCaso(buses, indice) {
  const puerto = PUERTO_BASE + indice;
  const url = `http://localhost:${puerto}`;
  const servidor = spawn(process.execPath, ['server/src/index.js'], {
    cwd: RAIZ,
    env: {
      ...process.env,
      PUERTO: String(puerto),
      CAPACIDAD: '10000',
      CONSUMO_MS: '100',
      INTERVALO_MS: '1000',
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  const salidaServidor = capturarSalida(servidor);

  let dashboard;
  let simulador;
  try {
    dashboard = await conectarDashboard(url);
    const metricas = [];
    dashboard.on('metricas', (dato) => metricas.push(dato));

    const inicioCarga = Date.now();
    simulador = spawn(
      process.execPath,
      [
        'simulator/index.js',
        '--unidades', String(buses),
        '--hz', String(HZ),
        '--duracion', String(DURACION_S),
        '--invalidas', '0',
        '--url', url,
      ],
      {
        cwd: RAIZ,
        stdio: ['ignore', 'pipe', 'pipe'],
      },
    );
    const salidaSimulador = capturarSalida(simulador);

    const [codigo] = await once(simulador, 'exit');
    if (codigo !== 0) {
      throw new Error(`Simulador terminó con código ${codigo}: ${salidaSimulador.error()}`);
    }

    await esperar(1200);
    const finCarga = Date.now();
    const muestras = metricas.filter((m) => m.ts >= inicioCarga && m.ts <= finCarga);
    const activas = muestras.filter((m) => m.tramasPorSegundo > 0);
    if (activas.length === 0) {
      throw new Error(`No se recibieron métricas de carga para ${buses} buses`);
    }

    const coincidencia = salidaSimulador.salida().match(
      /Fin: (\d+) tramas válidas y (\d+) inválidas enviadas/,
    );
    if (!coincidencia) {
      throw new Error(`No se pudo leer el total enviado: ${salidaSimulador.salida()}`);
    }

    const ultima = activas.at(-1);
    const latencias = activas
      .filter((m) => m.latenciaPromedio > 0)
      .map((m) => m.latenciaPromedio);

    return {
      buses,
      hz: HZ,
      duracionS: DURACION_S,
      tramasEnviadas: Number(coincidencia[1]),
      tramasProcesadas: ultima.recibidasTotal,
      tramasPorSegundo: promedio(activas.map((m) => m.tramasPorSegundo)),
      latenciaPromedioMs: promedio(latencias),
      heapPromedioBytes: promedio(activas.map((m) => m.heapUsed)),
      tramasPerdidas: ultima.perdidas,
    };
  } finally {
    dashboard?.disconnect();
    if (simulador) await detenerProceso(simulador);
    await detenerProceso(servidor);
    if (servidor.exitCode !== 0 && servidor.exitCode !== null) {
      throw new Error(`Servidor terminó con código ${servidor.exitCode}: ${salidaServidor.error()}`);
    }
  }
}

async function main() {
  const resultados = [];
  for (let i = 0; i < CASOS.length; i++) {
    console.log(`Ejecutando carga: ${CASOS[i]} buses...`);
    resultados.push(await ejecutarCaso(CASOS[i], i));
  }

  const encabezado = [
    'buses',
    'hz',
    'duracion_s',
    'tramas_enviadas',
    'tramas_procesadas',
    'tramas_por_segundo',
    'latencia_promedio_ms',
    'heap_promedio_bytes',
    'tramas_perdidas',
  ];
  const filas = resultados.map((r) => [
    r.buses,
    r.hz,
    r.duracionS,
    r.tramasEnviadas,
    r.tramasProcesadas,
    r.tramasPorSegundo.toFixed(2),
    r.latenciaPromedioMs.toFixed(2),
    r.heapPromedioBytes.toFixed(0),
    r.tramasPerdidas,
  ].join(','));

  writeFileSync(RUTA_CSV, `${encabezado.join(',')}\n${filas.join('\n')}\n`, 'utf8');
  console.log(`\nResultados guardados en ${RUTA_CSV}`);
  console.table(resultados);
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
