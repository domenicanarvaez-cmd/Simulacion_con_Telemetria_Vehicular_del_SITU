// Une tramos de una ruta de OpenStreetMap cuando sus extremos se tocan.
// Los recortes de plataforma (muy cortos) se descartan si hay un recorrido real.
// Un hueco mayor que PUENTE_MAX_M queda como otro tramo: no se inventa calle.

const PUENTE_MAX_M = 150;
const RESTO_MIN_M = 130;

export function distanciaMetros(a, b) {
  const radio = 6371000;
  const aRad = (grados) => grados * Math.PI / 180;
  const dLat = aRad(b[0] - a[0]);
  const dLng = aRad(b[1] - a[1]);
  const lat1 = aRad(a[0]);
  const lat2 = aRad(b[0]);
  const h = Math.sin(dLat / 2) ** 2
    + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;

  return 2 * radio * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function longitudMetros(camino) {
  let metros = 0;

  for (let i = 1; i < camino.length; i += 1) {
    metros += distanciaMetros(camino[i - 1], camino[i]);
  }

  return metros;
}

function extremoMasCercano(cadena, tramo) {
  const inicio = cadena[0];
  const fin = cadena[cadena.length - 1];
  const opciones = [
    { brecha: distanciaMetros(fin, tramo[0]), donde: 'fin', invertir: false },
    { brecha: distanciaMetros(fin, tramo[tramo.length - 1]), donde: 'fin', invertir: true },
    { brecha: distanciaMetros(inicio, tramo[tramo.length - 1]), donde: 'inicio', invertir: false },
    { brecha: distanciaMetros(inicio, tramo[0]), donde: 'inicio', invertir: true }
  ];

  return opciones.reduce((mejor, opcion) => (
    opcion.brecha < mejor.brecha ? opcion : mejor
  ));
}

export function unirRecorrido(caminos) {
  const pendientes = (caminos || [])
    .filter(camino => camino.length >= 2)
    .map(camino => camino.slice());
  const componentes = [];

  while (pendientes.length > 0) {
    let indice = 0;

    for (let i = 1; i < pendientes.length; i += 1) {
      if (longitudMetros(pendientes[i]) > longitudMetros(pendientes[indice])) {
        indice = i;
      }
    }

    let cadena = pendientes.splice(indice, 1)[0];
    let unio = true;

    while (unio) {
      unio = false;
      let elegido = null;

      for (let i = 0; i < pendientes.length; i += 1) {
        const opcion = extremoMasCercano(cadena, pendientes[i]);

        if (!elegido || opcion.brecha < elegido.brecha) {
          elegido = { ...opcion, i };
        }
      }

      if (elegido && elegido.brecha <= PUENTE_MAX_M) {
        const tramo = pendientes.splice(elegido.i, 1)[0];

        if (elegido.invertir) tramo.reverse();

        cadena = elegido.donde === 'fin'
          ? cadena.concat(tramo.slice(1))
          : tramo.concat(cadena.slice(1));
        unio = true;
      }
    }

    componentes.push(cadena);
  }

  const visibles = componentes.filter(camino => longitudMetros(camino) >= RESTO_MIN_M);

  return (visibles.length > 0 ? visibles : componentes)
    .sort((a, b) => longitudMetros(b) - longitudMetros(a));
}
