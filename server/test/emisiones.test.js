import { test } from 'node:test';
import assert from 'node:assert/strict';
import { litrosEstimados, kgCO2Estimados, factoresEmision, kgCO2PorRecorrido, sumar } from '../src/rutas/emisiones.js';
import { config } from '../src/config.js';

const factores = { consumoLporKm: 0.4, consumoRalentiLporH: 2.5, factorKgCO2porL: 2.68 };

test('litros por distancia y por tiempo detenido', () => {
  // 10 km × 0,4 L/km + 0,5 h × 2,5 L/h = 4 + 1,25
  assert.equal(litrosEstimados(10, 1800, factores), 5.25);
});

test('kg de CO₂ por litro de diésel', () => {
  assert.equal(kgCO2Estimados(10, factores), 26.8);
});

test('las funciones son puras: no modifican sus argumentos', () => {
  const copia = { ...factores };
  const lista = [{ km: 1 }, { km: 2 }];
  litrosEstimados(5, 60, factores);
  assert.equal(sumar(lista, (x) => x.km), 3);
  assert.deepEqual(factores, copia);
  assert.deepEqual(lista, [{ km: 1 }, { km: 2 }]);
});


test('factores directos: kg de CO₂ por km y por minuto detenido (RUT-7)', () => {
  const fe = factoresEmision(factores);
  // 0,4 L/km × 2,68 kg/L = 1,072 kg/km; 2,5 L/h ÷ 60 × 2,68 kg/L ≈ 0,1117 kg/min
  assert.ok(Math.abs(fe.kgCO2porKm - 1.072) < 1e-9);
  assert.ok(Math.abs(fe.kgCO2porMinDetenido - (2.5 / 60) * 2.68) < 1e-9);
});

test('km × factor_km + minutos detenido × factor_ralentí da lo mismo que pasar por litros', () => {
  const fe = factoresEmision(factores);
  const directo = kgCO2PorRecorrido(10, 30, fe);
  const porLitros = kgCO2Estimados(litrosEstimados(10, 30 * 60, factores), factores);
  assert.ok(Math.abs(directo - porLitros) < 1e-9);
});

test('los factores de config.js coinciden con las fuentes de docs/emisiones.md', () => {
  const fe = factoresEmision(config.factores);
  assert.ok(Math.abs(fe.kgCO2porKm - 1.31) < 0.01, `factor_km = ${fe.kgCO2porKm}`);
  assert.ok(Math.abs(fe.kgCO2porMinDetenido - 0.165) < 0.001, `factor_ralentí = ${fe.kgCO2porMinDetenido}`);
});
