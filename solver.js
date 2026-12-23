/* Solucionador de Pyraminx: BFS con cola desde la pirámide resuelta.
   Un estado es un texto de 36 letras (9 pegatinas por cara, orden F L R D). */
const Solver = (() => {
  const GIROS = ["U", "U'", "L", "L'", "R", "R'", "B", "B'"];
  const inverso = g => g.endsWith("'") ? g[0] : g + "'";

  // perms[giro][i] = de qué posición viene la pegatina que acaba en i
  const aplicar = (estado, perm) => {
    let nuevo = "";
    for (let i = 0; i < 36; i++) nuevo += estado[perm[i]];
    return nuevo;
  };

  // Todos los estados a los que se llega con un giro
  const vecinos = (estado, perms) =>
    GIROS.map(giro => ({ estado: aplicar(estado, perms[giro]), giro }));

  // Cola desde "origen" hasta encontrar "destino"; devuelve los giros para volver
  function buscar(origen, destino, perms) {
    const tabla = new Map([[origen, null]]); // estado -> { padre, giro }
    const cola = [origen];
    let hallado = origen === destino;
    for (let i = 0; i < cola.length && !hallado; i++) {
      for (const { estado, giro } of vecinos(cola[i], perms)) {
        if (tabla.has(estado)) continue; // repetido: no entra en la cola
        tabla.set(estado, { padre: cola[i], giro });
        cola.push(estado);
        if (estado === destino) { hallado = true; break; }
      }
    }
    if (!hallado) return null;
    const pasos = [];
    for (let e = destino; tabla.get(e); e = tabla.get(e).padre)
      pasos.push(inverso(tabla.get(e).giro));
    return pasos;
  }

  /* esquinas: por cada vértice (u l r b), las 3 puntas y las 3 pegatinas del centro,
     en el mismo orden de caras. opuesta = cara que no toca ese vértice. */
  function resolver(estado, perms, esquinas) {
    // 1. Deducir de qué color es cada cara mirando los centros
    const colorCara = esquinas.map(e => {
      const usados = e.centro.map(i => estado[i]);
      const libres = [..."RGBY"].filter(c => !usados.includes(c));
      return libres.length === 1 ? libres[0] : null;
    });
    if (colorCara.includes(null) || new Set(colorCara).size !== 4)
      return { error: "Revisa los centros: cada uno debe tener 3 colores distintos." };
    const meta = Array(36);
    esquinas.forEach((e, k) => meta.fill(colorCara[k], e.opuesta * 9, e.opuesta * 9 + 9));
    const destino = meta.join("");

    // 2. Las puntas giran solas: se alinean con su centro antes de buscar
    const puntas = [];
    for (const e of esquinas) {
      const bien = s => e.punta.every((p, j) => s[p] === s[e.centro[j]]);
      if (bien(estado)) continue;
      const giro = [e.letra, e.letra + "'"].find(g => bien(aplicar(estado, perms[g])));
      if (!giro) return { error: "Hay una punta con colores imposibles." };
      estado = aplicar(estado, perms[giro]);
      puntas.push(giro);
    }

    // 3. Buscar
    const pasos = buscar(destino, estado, perms);
    return pasos
      ? { pasos: puntas.concat(pasos) }
      : { error: "Combinación imposible: revisa algún color." };
  }

  return { GIROS, inverso, aplicar, vecinos, buscar, resolver };
})();
