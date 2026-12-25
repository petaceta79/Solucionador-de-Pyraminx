# Solucionador de Pyraminx

Aplicación web que resuelve el Pyraminx (la pirámide de Rubik): introduces los colores y te enseña los giros en 3D. HTML, CSS y JavaScript sin librerías 3D. Abre `solucionador_de_pyraminx_3d.html` con `solver.js` en la misma carpeta.

---

## 1. Representación 3D

No hay Three.js ni WebGL. JavaScript calcula dónde cae cada punto en la pantalla y el `canvas` 2D solo rellena polígonos.

```
4 vértices → 36 triángulos → giro de capa → giro de vista → perspectiva → relleno
```

### 1.1 El modelo

El origen está en el centro. `x` va a la derecha, `y` arriba y `z` hacia ti. `R = 1.05` es el tamaño.

| Vértice | x | y | z |
|---|---|---|---|
| Arriba | 0 | R | 0 |
| Frente izquierda | -0.94 R | -0.33 R | 0.54 R |
| Frente derecha | 0.94 R | -0.33 R | 0.54 R |
| Atrás | 0 | -0.33 R | -1.08 R |

Con 4 puntos salen las 4 caras, cada una con 3 esquinas `A`, `B`, `C`:

| Cara | A | B | C |
|---|---|---|---|
| `F` frente | Arriba | Frente izq. | Frente der. |
| `L` izquierda | Atrás | Arriba | Frente izq. |
| `R` derecha | Arriba | Atrás | Frente der. |
| `D` abajo | Frente izq. | Frente der. | Atrás |

### 1.2 Las pegatinas: coordenadas baricéntricas

Cualquier punto de un triángulo es una mezcla de sus esquinas: `P = u·A + v·B + w·C`, con `u + v + w = 1`. Para partir cada lado en 3 se usa una fila `r` (0 a 3) y una columna `c` (0 a `r`):

```
u = 1 - r/3      v = (r - c)/3      w = c/3
```

```
            (0,0) = A
             /  \
         (1,0)--(1,1)
          /  \  /  \
      (2,0)--(2,1)--(2,2)
       /  \  /  \  /  \
  (3,0)--(3,1)--(3,2)--(3,3)
   = B                   = C
```

Ejemplo: el punto `(1,0)` de `F` es ⅔ de Arriba más ⅓ de Frente izquierda, es decir `(-0.33, 0.58, 0.19)`.

En cada fila se forman triángulos `(r,c) (r+1,c) (r+1,c+1)` y, si `c < r`, el invertido `(r,c) (r+1,c+1) (r,c+1)`. Salen 1 + 3 + 5 = 9 por cara.

El orden de generación da el **índice** de cada pegatina (0 a 8). En `F` las filas van de `A` hacia abajo; en `L`, `R` y `D`, al revés. La red 2D usa la misma función, así que `F[5]` es la misma pegatina en el plano y en 3D.

### 1.3 Cómo se asignan los colores

La forma y el color van separados. Los colores viven en una tabla:

```js
stickers.F[0..8], stickers.L[0..8], stickers.R[0..8], stickers.D[0..8]   // "R" "G" "B" "Y" o null
```

Al dibujar la pegatina `i` se consulta `stickers[cara][i]`:

| `R` | `G` | `B` | `Y` | sin pintar |
|---|---|---|---|---|
| `#ff6b7a` | `#35d0a0` | `#5b9dff` | `#ffd166` | `#4a507f` |

Es un color plano: no hay luces ni degradados. La tabla se llena de dos formas.

**A mano:** un clic selecciona la casilla (borde blanco) y un botón de color la pinta y salta a la siguiente vacía.

**Con cámara o foto:**

1. La imagen se dibuja en un lienzo oculto de 800×600, recortada igual que se ve en pantalla.
2. En el centro de cada pegatina de la guía se leen 18×18 píxeles.
3. Se toma la **mediana** de rojo, verde y azul, para que un brillo o un borde negro no influyan.
4. Se convierte a HSV. Con saturación menor que 0.3 o brillo menor que 0.2 se deja vacía.
5. Si no, decide el tono: de 320° a 20° rojo, 20° a 72° amarillo, 72° a 180° verde, 180° a 265° azul. El resto queda vacío.

### 1.4 Las líneas negras y la sombra

Primero se rellena cada cara en casi negro (`#0d0e1c`) y encima cada pegatina encogida al 82 % (`centro + (punto - centro) × 0.82`). El hueco parece una línea.

La sombra **no se calcula**: es una elipse fija, negra al 35 %, dibujada antes que la pirámide. Su centro está a media anchura y al 85 % de la altura, con radios de 0.30 y 0.055 veces el lado menor del lienzo.

### 1.5 Girar la vista

Arrastrar cambia `rotY` (horizontal) y `rotX` (vertical, limitado a ±1.1 rad). Cada punto se rota primero en Y y luego en X:

```
x1 =  x·cos(rotY) + z·sin(rotY)
z1 = -x·sin(rotY) + z·cos(rotY)
y2 =  y·cos(rotX) - z1·sin(rotX)
z2 =  y·sin(rotX) + z1·cos(rotX)
```

### 1.6 Perspectiva

La cámara está en `z = 3.2`. Cuanto más cerca está un punto, mayor es su factor.

```
factor    = 3.2 / (3.2 - z)
escala    = min(ancho, alto) × 0.44
pantallaX = ancho/2 + x × escala × factor
pantallaY = alto/2  - y × escala × factor + 10
```

Ejemplo con el vértice de arriba, la vista inicial (`rotY = -0.36`, `rotX = 0.22`) y un lienzo de 400×300:

```
tras rotar:  x = 0, y = 1.025, z = 0.229
factor    =  3.2 / (3.2 - 0.229) = 1.077
pantalla  =  (200, 14)
```

### 1.7 Qué se ve y qué queda tapado

La pirámide se divide en dos piezas: la capa que gira y el resto.

- **Caras ocultas:** con un producto vectorial se calcula la normal de cada polígono, orientada hacia fuera. Si no mira a la cámara, no se dibuja.
- **Algoritmo del pintor:** se pinta primero la pieza más lejana y encima la más cercana.

### 1.8 Animación de los giros

**Qué se mueve.** Cada vértice tiene un eje `k` desde el centro `G` hasta él, a distancia `H`. Una pegatina pertenece a la capa si `(centro - G) · k > H × corte`. El corte es 1/9 en las capas (`U L R B`, 12 pegatinas) y 5/9 en las puntas (`u l r b`, 3 pegatinas).

**Rotación.** Se usa la fórmula de Rodrigues sobre `v = p - G`:

```
p' = G + v·cos(a) + (k × v)·sin(a) + k·(k·v)·(1 - cos(a))
```

Visto desde la punta, el sentido horario (`U`) es -120° y el antihorario (`U'`) +120°.

**Tiempo.** Dura 800 ms. `requestAnimationFrame` redibuja en cada refresco de pantalla:

```js
const k = Math.min(1, (t - t0) / 800);
anim.angle = total * (1 - Math.cos(Math.PI * k)) / 2;   // arranca y frena suave
```

| Tiempo | 0 ms | 200 ms | 400 ms | 600 ms | 800 ms |
|---|---|---|---|---|---|
| Ángulo | 0° | 18° | 60° | 102° | 120° |

**Final.** La geometría vuelve a 0° y los colores cambian de casilla a la vez. Para saber dónde acaba cada una, se rota su centro 120° y se busca la posición más cercana. Como la forma girada es idéntica, no se nota el salto ni se acumulan errores.

---

## 2. Algoritmo

**Programación dinámica bottom-up** sobre el grafo de estados, evaluada en orden BFS. Está en `solver.js`.

### 2.1 Formulación

Sea `G = (S, E)` el grafo donde `S` son las configuraciones del puzle y hay una arista por cada giro. Todo giro tiene inverso, así que el grafo es no dirigido en la práctica y con aristas de coste 1.

El subproblema es `d(s)`: el mínimo número de giros entre el estado resuelto `s₀` y `s`.

```
d(s₀) = 0
d(s)  = 1 + min { d(v) : v vecino de s }
```

- **Subestructura óptima:** si un camino mínimo hasta `s` pasa por `v`, su tramo hasta `v` también es mínimo.
- **Subproblemas solapados:** muchas secuencias de giros llegan al mismo estado, que se resuelve una sola vez.
- **Orden de evaluación:** el grafo tiene ciclos, así que la recurrencia no se puede evaluar con recursión directa. El BFS calcula los estados en orden creciente de `d`, de modo que cada valor ya es definitivo cuando se usa.
- **Memorización:** la tabla guarda para cada `s` la decisión óptima (`padre`, `giro`). `d(s)` queda implícita en la longitud de esa cadena.

La evaluación se detiene al calcular el estado buscado; no rellena la tabla entera.

### 2.2 El estado

Un texto de 36 letras: 9 por cara, en orden `F L R D`.

```
"BBBBBBBBB GGGGGGGGG RRRRRRRRR YYYYYYYYY"     (resuelto; los espacios son solo para leerlo)
```

### 2.3 Un giro es una permutación

Girar no crea colores, solo los cambia de sitio. `perm[i]` dice de qué posición viene la letra que acaba en `i`:

```js
for (let i = 0; i < 36; i++) nuevo += estado[perm[i]];
```

Ejemplo reducido: con el estado `"abc"` y `perm = [2, 0, 1]` sale `"cab"`.

Las permutaciones se calculan al cargar la página: se numeran las pegatinas de 0 a 35, se giran con la geometría 3D y se apunta dónde cae cada número. Así animación y solucionador coinciden siempre.

### 2.4 Preparar la búsqueda

**Saber cuál es el estado resuelto.** El centro de cada vértice muestra 3 colores. El que falta es el de la cara opuesta. Si las 4 caras no salen distintas, hay un color mal puesto.

**Resolver las puntas.** Cada punta gira sola sin mover nada más. Se alinea con su centro (como mucho un giro cada una) y se olvida. Las 4 puntas tienen 81 combinaciones, que así no multiplican la búsqueda.

### 2.5 Vecinos

`vecinos(estado)` devuelve los 8 estados a un giro: `U U' L L' R R' B B'`.

### 2.6 La búsqueda

Se usan dos estructuras:

- **Cola:** los estados pendientes de explorar, por orden de llegada.
- **Tabla (`Map`):** para cada estado visto, su **padre** y el **giro** usado desde él.

```js
const tabla = new Map([[resuelto, null]]);
const cola = [resuelto];
let hallado = resuelto === tuEstado;

for (let i = 0; i < cola.length && !hallado; i++) {
  for (const { estado, giro } of vecinos(cola[i])) {
    if (tabla.has(estado)) continue;              // repetido: se descarta
    tabla.set(estado, { padre: cola[i], giro });  // memorizar
    cola.push(estado);
    if (estado === tuEstado) { hallado = true; break; }
  }
}
```

Como la cola respeta el orden de llegada, primero salen todos los estados a 1 giro, luego los de 2, y así:

```
nivel 0:  resuelto                    1 estado
nivel 1:  U  U'  L  L' ...            8 estados
nivel 2:  UL  UL'  UR ...            48 estados
nivel 3:                            288 estados
```

En el nivel 2 no aparece `U U'` (vuelve al resuelto) ni `U U` (es `U'`): ya estaban en la tabla. Al descartar un estado se poda **toda la rama** que colgaría de él.

### 2.7 Reconstruir la solución

Se sigue la cadena de padres desde tu estado hasta el resuelto, invirtiendo cada giro:

```
búsqueda:   resuelto --R--> X --U'--> tu estado
solución:   tu estado --U--> X --R'--> resuelto
```

A la solución se le ponen delante los giros de las puntas.

### 2.8 Por qué es la más corta

Los estados se descubren por distancia creciente. La primera vez que aparece uno es por el camino más corto, y esa es la única que se guarda.

### 2.9 Coste

Sin puntas hay **933.120** estados y ninguno necesita más de **11** giros.

| Método | Trabajo |
|---|---|
| Probar todas las secuencias | 8¹¹ ≈ 8.590 millones |
| BFS con tabla | como máximo 933.120 × 8 ≈ 7,5 millones |

En una prueba con 15 mezclas, la más lenta tardó unos 3 segundos. Unos colores imposibles tardan más (unos 7 segundos), porque hay que explorarlo todo. Mientras busca, la página se congela.
