# Changelog

Todas las fechas están en formato local (GMT-6).

---

## [2026-08-21 20:10] — Modelos 3D de Fab en las armas (opcionales)

### Añadido
- **Carga de modelos `.glb` para 3 de las 5 armas** (PISTOLA, AK-7 y FRANCOTIRADOR) desde `assets/weapons/`, usando `GLTFLoader` de three.js vía CDN. El LANZAMISILES y el PRL-412 siguen siendo procedurales (el pack no trae lanzacohetes ni armas sci-fi).
- **Ninguna espera al arrancar**: las armas se crean procedurales al instante y los modelos las sustituyen cuando llegan. El juego es jugable desde el primer fotograma.
- **Fallback silencioso**: si el `.glb` falta, da error o el modelo es inválido, el arma conserva su versión procedural. Un asset roto no puede tumbar el juego.
- **Normalización automática de cada modelo**: se orienta, se centra en su origen y se escala a una longitud máxima en unidades del mundo, así un revólver y un francotirador ocupan lo mismo en pantalla sea cual sea su tamaño original.
- **Entorno PBR** (`RoomEnvironment` + `PMREMGenerator`) asignado solo a los modelos externos: sin un mapa de entorno, los metales de un `.glb` se ven negros. `envMapIntensity` contenido a 0.6 para no reiluminar la escena, que es una mazmorra oscura a propósito.
- **Ajustes por arma** en `WEAPON_MODEL_CFG` (`js/weapons.js`): rotación, tamaño y encuadre se tocan en datos, sin tocar código.
- `assets/CREDITS.md` con el asset, editor, licencia y condiciones de uso.

### Mejorado
- `server.js`: MIME de `.glb`, `.gltf`, `.bin`, `.webp` y `.ktx2` (sin el MIME correcto `GLTFLoader` rechaza el archivo).
- `index.html`: `three/addons/` añadido al `importmap`.
- Los modelos del viewmodel se cargan con `castShadow = false` y `frustumCulled = false`: cuelgan de la cámara y proyectarlos en el mapa de sombras es una pasada extra por fotograma.

### Archivos modificados
- `js/weapons.js` (`WEAPON_MODELS`, `WEAPON_MODEL_CFG`, `createWeaponLoader`, `createMetalEnvironment`, `loadWeaponModel`, `prepareWeaponModel`)
- `js/game.js` (`loadWeaponModels`, `swapWeaponModel`)
- `index.html` (importmap), `server.js` (MIME)
- `assets/CREDITS.md`, `assets/weapons/README.md`

### Nota
Modelos usados del pack **Weapons FREE - Low Poly 3D Models Pack** (Fab Standard License; uso comercial permitido, sin atribución obligatoria, no limitado a Unreal):

| Archivo | Arma | Triángulos |
| --- | --- | --- |
| `pistol_001.glb` | PISTOLA | 1.575 |
| `rifle_001.glb` | AK-7 | 1.530 |
| `sniper_rifle_001.glb` | FRANCOTIRADOR | 1.708 |

El pack trae las texturas **embebidas** en cada `.glb` (ya vienen en metros y con el cañón en el eje X, de ahí el `rot: [0, 58, 0]`: 90° para mirarlas al frente más unos −32° de ángulo 3/4). Los tres modelos rondan 1.500-1.700 triángulos, muy por debajo del presupuesto, así que no afectan al rendimiento.

Los `.glb` de Fab **no deben subirse al repositorio** (la licencia permite usarlos en el juego, no redistribuirlos); conviene tenerlos en `.gitignore` o distribuirlos aparte.

---

## [2026-08-21 19:05] — Arreglado: los misiles atravesaban el suelo

### Arreglado
- **Los misiles del lanzacohetes no colisionaban con el suelo**: al disparar hacia abajo pasaban de largo y seguían su trayectoria por debajo del nivel hasta que se acababa su tiempo de vida. La causa es que `updateRockets()` solo comprobaba `collides()`, que trabaja en 2D sobre el array `walls` (muros verticales) y **no contiene el suelo**. Ahora se comprueba también la altura: el misil explota al tocar el suelo y, en los niveles con techo, también al llegar al techo (`WALL_H`).
  - Verificado con el arnés de pruebas: disparo hacia abajo explode a los ~0.12 s, hacia arriba contra el techo a los ~0.20 s, y en el nivel 2 (sin techo) sigue subiendo y expira por tiempo de vida como antes.
  - Las flechas y los proyectiles de los brujos no tenían el problema: vuelan a altura fija (`y = 1.35`), así que nunca alcanzan el suelo.

### Archivos modificados
- `js/game.js` (`ROCKET_RADIUS`, `hasCeiling`, colisión de suelo/techo en `updateRockets`, importa `WALL_H`)

---

## [2026-08-21 18:20] — Rendimiento: sin tirones ni saltos de resolución

### Añadido
- **Pool fijo de luces puntuales** (`TORCH_LIGHTS = 6`, `EXPLOSION_LIGHTS = 3`): el número de luces de la escena ya nunca cambia, así que three.js no recompila shaders a mitad de partida. Las antorchas y lámparas solo conservan su llama animada; el pool se reasigna cada fotograma a las 6 más cercanas al jugador, y el fogonazo de las explosiones recycle ranuras del pool en vez de crear y destruir `PointLight`.
- **Resolución adaptativa**: se mide el FPS real y se ajusta el `pixelRatio` entre 0.5 y el límite del dispositivo (pasos de −0.1 por debajo de 45 FPS, +0.05 por encima de 58, con histéresis). En pantallas con DPR 2 el juego ya no dibuja 4x más píxeles de los que el equipo puede sostener.
- **Rejilla espacial para las colisiones**: `collides()` consultaba los ~93 muros del mapa en cada llamada, y la invocan todos los enemigos (hasta 8 veces por fotograma cada uno) y todos los proyectiles. Ahora usa una rejilla uniforme de 4x4 unidades construida al cargar el nivel.

### Mejorado
- **Muros en una sola llamada de dibujo**: los ~93 muros del mapa eran `Mesh` independientes con la misma geometría y material. Ahora se dibujan todos con un `InstancedMesh` (1 draw call).
- **Recursos liberados al cambiar de nivel**: `buildLevel()` devuelve la lista de geometrías, materiales y texturas que creó y `clearLevel()` la libera. Antes se quitaban de la escena sin liberar nada, y los buffers huérfanos hacían que el rendimiento se degradara partida a partida.
- **Geometrías compartidas**: enemigos, ruinas, antorchas y lámparas reutilizan geometrías cacheadas por dimensiones en lugar de crear las suyas. Los ~56 enemigos de una partida pasaron de 520 geometrías distintas a 60.
- **Texturas de ruido cacheadas** por color y repetición: cada carga de nivel generaba tres canvases de 256x256 desde cero.
- **Materiales compartidos en las antorchas y lámparas** (antes cada una creaba los suyos: ~150 recursos duplicados en el nivel 1).
- **Coste de DOM por fotograma**: la cara clásica y el radar (canvas 2D) se redibujan solo cuando cambian, el radar se limita a 30 Hz y `classList.toggle` del cursor y del modo de radar ya no se ejecutan en cada fotograma.
- **Sombras más baratas**: `PCFSoftShadowMap` → `PCFShadowMap` y mapa de 2048 → 1024.
- **Intensidad hemisférica del nivel 1** de 0.45 a 0.62 para compensar que ahora solo 6 antorchas iluminan de verdad (ese nivel no tiene sol). Es el ajuste a tocar si se ve demasiado oscuro o demasiado claro.

### Arreglado
- **Los "breaks" y congelaciones al disparar y al cargar el nivel**: la causa era crear y destruir `PointLight` en tiempo de ejecución (cada bola de fuego, cada cohete y cada explosión). En three.js eso cambia el número de luces de la escena y obliga a **recompilar los shaders de todos los materiales**, lo que bloqueaba la imagen durante varios fotogramas. El aliento del dragón soltaba 7 orbes de golpe = 7 recompilaciones seguidas. Con el pool de luces fijo el número de luces es constante y desaparecen.

### Medido
Con un arnés de pruebas sin navegador (three.js simulado), comparando contra `HEAD`:

| Métrica | Antes | Ahora |
| --- | --- | --- |
| `buildLevel()` nivel 1 | 7.40 ms | 0.57 ms (x13) |
| Objetos en escena (nivel 1) | 232 | 114 |
| Luces puntuales (nivel 1) | 26 | 6 (+3 pool de explosiones) |
| Geometrías distintas (nivel 1) | 85 | 13 |
| `collides()` x 5.000.000 | 1003 ms | 170 ms (x5.9) |
| Geometrías de ~56 enemigos | 520 | 60 |

Las 5.000.000 de consultas de colisión devuelven **exactamente** el mismo resultado que el escaneo lineal original.

### Archivos modificados
- `js/game.js` (pools de luces, `updateTorches`, `acquireExplosionLight`, `buildWallGrid`, `collides`, `disposeLevelResources`, `adaptResolution`, `onResize`, throttle de radar/carita)
- `js/level.js` (muros instanciados, antorchas y lámparas sin luz propia con recursos compartidos, caché de cajas, `disposables`)
- `js/enemies.js` (caché de geometrías)
- `js/textures.js` (caché de texturas)

---

## [2026-08-21 04:40] — Móvil: inicio en pantalla horizontal

### Añadido
- **Orientación horizontal al jugar en móvil**:
  - Al pulsar `JUGAR` en un dispositivo táctil se pide **pantalla completa + bloqueo landscape** (`screen.orientation.lock`, funciona en Android).
  - Si el navegador no lo permite (iOS/Safari), un **aviso a pantalla completa** (`#rotateHint`) con icono animado pide girar el dispositivo — visible solo cuando hay toque + orientación vertical; desaparece solo al girar.

### Archivos modificados
- `js/game.js` (`tryLandscape` llamado desde `startGame`)
- `index.html` (`#rotateHint`)
- `style.css` (reglas del aviso, media query de orientación)

---

## [2026-08-21 04:00] — Soporte móvil: controles táctiles e interfaz responsive

### Añadido
- **Detección automática de dispositivo táctil** (`ontouchstart`/`maxTouchPoints`): en móviles/tablets se muestra una interfaz propia y se omite el pointer lock (no existe ahí).
- **Joystick virtual** (mitad izquierda de la pantalla): aparece donde tocas, con base y perilla; alimenta el movimiento con magnitud analógica.
- **Mirar arrastrando**: arrastrar el dedo por la mitad derecha rota la cámara.
- **Botones táctiles**: `FUEGO` (mantiene para automáticas y carga del PRL), `SALTO`, `ARMA` (cicla armas), `MIRA` (zoom del francotirador) y `II` pausa — necesaria porque no hay tecla Esc en móvil.
- **HUD responsive**: media queries para pantallas pequeñas — radar y cara reducidos/reubicados, barra superior compacta, log reubicado sobre los controles, hint oculto, mensajes y consola escalados. Anti-zoom (`user-scalable=no`) y `touch-action: none`.

### Archivos modificados
- `js/game.js` (detección táctil, `bindTouchControls`, `firePress`/`fireRelease`/`pauseGame` compartidos, joystick en `updatePlayer`)
- `index.html` (meta viewport, `#touchUI`)
- `style.css` (joystick, botones `.tbtn`, media queries)

---

## [2026-08-21 03:00] — Ataque del dragón mejorado: ráfagas, arco y serpenteo

### Mejorado
- **Ráfagas escalonadas**: los orbes ya no salen todos de golpe; ahora se lanzan uno tras otro cada ~150 ms desde la posición actual del dragón (cola procesada en el loop, segura en pausa y si el jefe muere a mitad de ráfaga).
- **Descenso gradual en arco**: los orbes descienden poco a poco desde que nacen (altura según distancia al jugador, arco cuadrático) en vez de planear plano y caer de golpe al final.
- **Vuelo serpenteante**: los orbes homing ondulan lateralmente (±1.2 unidades) perpendicular a su trayectoria base — más difíciles de reventar con el francotirador y se ven vivos. Fase propia (`fireballPhase`) para que no avance en pausa.

### Archivos modificados
- `js/game.js` (`dragonBreath` con cola, `updateFireballs`, `shootFireball`, `orbQueue`/`fireballPhase`)

---

## [2026-08-21 02:30] — Arreglo: los orbes del dragón se veían como uno solo

### Arreglado
- **Orbes separados en abanico**: antes todos los orbes nacían del mismo punto con un ángulo mínimo y, al ser teledirigidos, convergían en una sola bola. Ahora cada orbe sale desde su propio punto lateral (separación de 1.1 unidades en el dragón, 0.85 en el ogro) formando una fila/abanico visible.
- Aplicado al **dragón** (5 orbes normal, 7 enrage) y también al **ogro** enrage (5), que tenía el mismo defecto visual.

### Archivos modificados
- `js/game.js` (`dragonBreath`, `ogreOrbs`)

---

## [2026-08-21 02:00] — Arreglo: cursor visible tras usar la mira

### Arreglado
- **Cursor "flecha" que aparecía al soltar la mira**: cuando el navegador perdía el *pointer lock* (alternar clic derecho/izquierdo rápido), Chrome impone ~1 s de enfriamiento y el re-bloqueo fallaba en silencio, dejando el juego "playing" sin lock (cursor visible y vista errática hasta pausar manualmente).
  - Ahora **cualquier clic durante el juego sin lock vuelve a bloquear el puntero** automáticamente.
  - Si `requestPointerLock` falla, se **reintenta solo** a los 1.3 s (`pointerlockerror`).
  - El cursor del sistema se **oculta por CSS** mientras se juega (seguro aunque falte el lock) y reaparece en menús/pausa.

### Archivos modificados
- `js/game.js` (re-lock en clic, reintento con `pointerlockerror`, clase `hide-cursor`)
- `style.css` (`body.hide-cursor`)

---

## [2026-08-21 01:30] — Nueva arma: rifle de francotirador con mira y headshots

### Añadido
- **FRANCOTIRADOR** (5ª arma, rueda del ratón): daño **120** por disparo, cadencia lenta (1.3 s), retroceso fuerte y sonido propio seco/potente (`sfx.sniper`). Modelo nuevo: cañón largo, mira telescópica con lente brillante, bípode y culata de madera.
- **Mira telescópica** con **clic derecho**: zoom real (FOV 75 → 20), overlay de mira circular con cruz roja (gradiente radial, sin tapar la vista), el arma se oculta al apuntar y la sensibilidad del ratón baja. Se cancela al soltar el clic o cambiar de arma. Movimiento más lento apuntando.
- **Headshots**: si la bala da en la cabeza del enemigo hace **×2.5 de daño (300)**, con "ding" característico (`sfx.headshot`) y mensaje `¡TIRO A LA CABEZA!` en el log.

### Archivos modificados
- `js/weapons.js` (`buildSniper`, 5ª arma)
- `js/game.js` (`startAim`/`stopAim`, clic derecho, headshot en `shoot`)
- `js/enemies.js` (cabezas etiquetadas como `'head'` para detectar el impacto)
- `js/sfx.js` (`sniper`, `headshot`)
- `index.html` / `style.css` (overlay `#scope`, hint)

---

## [2026-08-21 00:30] — Sonidos de pasos del jugador

### Añadido
- **Pasos del jugador** (`sfx.step`): golpecito sordo y corto con tono aleatorio para que no se sienta repetitivo.
- Suena solo al **caminar/correr en el suelo**: cadencia más rápida al correr (0.3 s) que caminando (0.42 s), y silencio al estar quieto o en el aire (saltando).

### Archivos modificados
- `js/game.js` (temporizador de pasos en `updatePlayer`)
- `js/sfx.js` (`step`)

---

## [2026-08-20 23:00] — Rendimiento: menos partículas al explotar los orbes

### Mejorado
- **Explosión de orbes diminuta** (`burstAt`): un destello microscópico (escala 0.06) + **1** partícula mínima, vida casi instantánea (~0.1 s). **Sin luz puntual**: con `MeshBasicMaterial` las luces no afectan nada y añadirlas/quitarlas recompila shaders (causaba tirones de FPS al disparar a los orbes).
- **Chispa de daño más ligera** (`sparkAt`): de 5 a **2** chispas.
- **Tope global de partículas (120)**: si ya hay demasiadas activas, las nuevas explosiones no crean partículas extra — evita los bajones de FPS cuando varios orbes explotan a la vez.

### Archivos modificados
- `js/game.js` (`burstAt`, `sparkAt`)

---

## [2026-08-18 12:30] — Combo visual al perder una vida

### Añadido
- **Mensaje grande centrado** `¡HAS CAÍDO!` con `VIDAS RESTANTES: x/3` que aparece, pulsa y se desvanece al perder una vida (respawn).
- **Destello rojo a pantalla completa** al morir.
- **Sonido grave y retumbante** (`sfx.death`).
- **Contador de vidas que pulsa** en la barra superior.

### Archivos modificados
- `js/game.js` (`showLifeLost`, llamada en `onPlayerDeath`)
- `js/sfx.js` (`death`)
- `index.html` (`#deathFlash`, `#deathMsg`)
- `style.css` (`#deathFlash`, `#deathMsg`, `#lives.pulse`)

---

## [2026-08-18 12:00] — Radar circular estilo Halo (con puntos) + 3 modos

### Añadido
- **Radar circular de `<canvas>`** (estilo Halo): círculo oscuro con borde, jugador como flecha en el centro, **enemigos como puntos rojos**, jefe como punto rojo grande parpadeante, botiquines como puntos verdes, **barrido giratorio** y marca del norte.
- **Alcance limitado**: solo se muestran los contactos dentro de ~18 unidades (cortados al borde del círculo), mucho más legible que el ASCII.
- **Tres modos** alternables con la tecla **M** o el comando de consola `radar <ascii|frente|norte>`:
  - `frente` (por defecto): el radar rota con tu vista, el frente siempre arriba.
  - `norte`: el norte siempre arriba, el jugador rota.
  - `ascii`: el radar de caracteres de antes (opcional).
- El `@`/`E`/`V`/`A`/`W`/`!` ASCII se conserva en el modo ASCII.

### Archivos modificados
- `js/game.js` (`renderRadarCircle`, `renderRadarAscii`, `cycleRadar`, tecla `M`, comando `radar`, `updateRadar` por fotograma)
- `index.html` (`<canvas id="radar">` + `<pre id="radarAscii">`)
- `style.css` (estilos del radar circular y del modo ASCII)

---

## [2026-08-18 11:30] — Radar/minimapa mejorado

### Mejorado
- **Flecha de orientación**: el jugador ya no es un `@` fijo, ahora se muestra `^ v < >` según hacia dónde mires (para navegar).
- **Brújula**: el punto cardinal `N` fijo arriba del marco + línea `RUMBO:` con el rumbo actual en 8 direcciones (N, NE, E, SE, S, SO, O, NO).
- **Símbolos por tipo de enemigo**: `!`/`*` jefe, `V` volador, `A` arquero, `W` brujo, `E` demonios cuerpo a cuerpo.
- **Jefe parpadeante**: el marcador del jefe parpadea y todo el radar pulsa en rojo (clase `boss-alert`) mientras el jefe esté vivo.
- Marco corregido (antes era 2 caracteres más ancho que la rejilla) y caja con fondo/borde más visibles.

### Archivos modificados
- `js/game.js` (`updateRadar`, `headingName`)
- `style.css` (`#radar`, `#radar.boss-alert`, `@keyframes radarPulse`)

---

## [2026-08-18 11:00] — Salto con ESPACIO

### Añadido
- **Salto con la tecla ESPACIO** mientras juegas: la cámara sube y baja con gravedad (sin doble salto). Sonido de salto (`sfx.jump`).

### Archivos modificados
- `js/game.js` (estado vertical del jugador, `tryJump`, gravedad en `updatePlayer`, cámara usa `player.y`)
- `js/sfx.js` (`jump`)

---

## [2026-08-18 10:40] — Lanzamisiles mejorado: misil realista con estela de humo

### Añadido
- **Estela de humo** del misil: bocanadas de humo gris que suben, crecen y se desvanecen detrás del misil + **chispas del escape** (naranjas/amarillas) y un **brillo de luz** en la parte trasera.
- **Nueva forma del misil** (`buildRocket`): ojiva cónica roja, cuerpo gris, 3 aletas marrones y tobera oscura (antes era un simple cilindro que parecía un rectángulo).

### Archivos modificados
- `js/game.js` (`buildRocket`, `spawnRocket`, `updateRockets` con estela, `updateParticles` con rama de humo)

---

## [2026-08-18 10:05] — Orbes mucho más fáciles de destruir

### Modificado
- **Puntería contra los orbes muy mejorada**: ahora el impacto de bala se calcula con una **esfera generosa (radio 0.6)** en vez del mesh pequeño, así que basta con disparar cerca del orbe para acertar (antes los disparos fallaban fácilmente y parecía que había que disparar mucho).
- Los orbes se pueden destruir **incluso atravesando muros** (igual que ellos atraviesan paredes), ya que tienen prioridad sobre las paredes en el disparo.
- Vida del orbe: **2 disparos** (dentro del límite de "a lo mucho 3").

### Archivos modificados
- `js/game.js` (impacto de orbes por prueba de esfera con prioridad sobre muros)

---

## [2026-08-18 09:20] — Orbes de los dos bosses destructibles con daño por disparo

### Añadido
- **Los orbes del dragón (boss #2) ahora también se pueden disparar/destruir**, igual que los del ogro.

### Modificado
- Los orbes destructibles tienen **vida (2 disparos)**:
  - **Al recibir daño** (sin destruirse): **chispa pequeña** (`sparkAt`) y sonido suave (`orbHit`).
  - **Al destruirse**: **explosión grande y real** (`burstAt` mejorado: destello mayor, más chispas y luz más fuerte) y sonido `orbPop`.

### Archivos modificados
- `js/game.js` (`hitFireball`, `dragonBreath` con orbes destructibles, `shootFireball` con `hp`, `burstAt` ampliado, `sparkAt` nuevo)
- `js/sfx.js` (`orbHit`)

---

## [2026-08-18 09:00] — Interfaz más clara (quitar atenuado)

### Quitado
- **Efectos CRT que oscurecían la pantalla**: eliminadas las capas de `scanlines`, `vignette`, `bezel` y `crt-flicker` que atenuaban los bordes y la interfaz (el "borde oscurecido" y el parpadeo).
- Eliminado el glitch CRT aleatorio (elemento y su JS en `main.js`).

### Mejorado
- **Estadísticas más visibles**: etiquetas de la barra superior más claras (`#ff7a5a`) y las estadísticas del sistema (FPS/MS/posición/RAM/tiempo) pasan a un tono más claro y un punto más grandes.

### Archivos modificados
- `index.html` (quita capas CRT)
- `style.css` (quita estilos CRT, aclara `.stat` y `#sysstats`)
- `js/main.js` (quita el glitch)

---

## [2026-08-18 08:40] — Ogro (boss #1) rework: solo tierra, enrage con orbes destructibles

### Cambiado
- **El ogro ya no vuela**: eliminado todo el comportamiento aéreo; ahora se mueve siempre por tierra.

### Añadido
- **Modo enrage** (al bajar del 40% de vida): se enfurece (piel rojiza brillante, ojos rojos intensos, ~10% más grande, más rápido) y **dispara orbes homing destructibles** como el dragón (5 orbes, con seguimiento y picada).
- **Embestida**: si estás lejos (>7), ruge y carga en línea recta muy rápido, dañando al contacto; queda recargando unos segundos.
- **Golpe de tierra**: a media distancia se alza un instante y golpea el suelo — sacudida y daño en área (evitable alejándose).
- **Salto aplastante**: salta a tu posición y aterriza causando daño en área con trayectoria parabólica visible (aviso `¡SALTO!`).
- **Zigzag al acercarse** para no caminar en línea recta.
- **Orbes destructibles**: puedes disparar a los orbes del ogro para destruirlos (también funcionan con el PRL-412); al romperse hacen una **pequeña explosión animada** y suenan un "pop". Los orbes del dragón no cambian.

### Archivos modificados
- `js/enemies.js` (`Boss`: quita vuelo, añade `triggerEnrage`, embestida, golpe de tierra, salto)
- `js/game.js` (`ogreOrbs`, `destroyFireball`, `burstAt`, orbes como objetivo de disparo en `shoot`, flag `destructible` en `shootFireball`)
- `js/sfx.js` (`orbPop`)

---

## [2026-08-18 08:05] — PRL-412 con carga estilo RE4

### Añadido
- **Mantén pulsado el botón ~2 segundos para cargar el rayo** (igual que la P.L.R. de Resident Evil 4).
- **Sonido de "listo"** cuando la carga llega al 100% (`sfx.prlReady`, aviso brillante de dos tonos) + mensaje en pantalla y pulso visual del núcleo.
- **Carga completa**: al soltar el botón salen **muchos rayos de luz, uno hacia cada enemigo del nivel**, y todos mueren al instante (rayos que se desvanecen, haz principal, destello y sacudida).
- **Carga parcial** (soltar antes del 100%): rayo dirigido hacia delante que daña solo a lo que apuntas, con daño proporcional a la carga.
- **Visuales de carga en el arma**: el núcleo cian brilla más y las 3 puntas crecen según la carga; al llegar al 100% pulsan.
- **Indicador HUD**: la etiqueta del arma muestra `CARGANDO N%` y `¡LISTA!` al cargar.

### Modificado
- La consola ya no es necesaria para la PRL (se sigue accediendo con la rueda del ratón); `ENTER` abre la consola mientras juegas.

### Archivos modificados
- `js/game.js` (`startPRLCharge`, `updatePRLCharge`, `releasePRL`, `firePRLFull`, `firePRLPartial`, `showPRLBeam`, `spawnPRLRays`, `setPRLChargeHUD`)
- `js/weapons.js` (`buildPRL` guarda núcleo y puntas en `userData`)
- `js/sfx.js` (`prlReady`)
- `js/game.js`/`index.html` (ratón izquierdo = cargar/soltar, atajo ENTER)

---

## [2026-08-18 07:40] — Arma experimental PRL-412 (rayo de luz)

### Añadido
- **PRL-412** (P.L.R., homenaje a Resident Evil 4): arma experimental de rayos de luz disponible como 4ª arma (rueda del ratón o consola `weapon 3` / `weapon prl-412`).
- **Purga total**: el disparo **mata a todos los demonios del nivel de un solo golpe** (incluido el jefe si está presente) y lo cuenta en las estadísticas por arma.
- **Efectos**: rayo de luz aditivo desde el arma a lo largo de la mira (se desvanece en 0.5 s), destello de pantalla blanco-cian, sacudida de cámara y nuevo sonido de láser (`sfx.prl`).
- Modelo de arma futurista: cuerpo blanco metálico con núcleo y 3 puntas luminosas cian.

### Modificado
- `killsByWeapon` pasa a 4 ranuras (constructor y `prepareLevel`).
- Ayuda de consola actualizada (`weapon <0-3 o nombre>`).

### Archivos modificados
- `js/weapons.js` (`buildPRL`, 4ª arma en `buildWeapons`)
- `js/game.js` (`firePRL`, `updatePRLBeam`, haz en `initGun`, rama en `shoot`)
- `js/sfx.js` (`prl`)
- `index.html` (`#lightflash`), `style.css` (animación del destello)

---

## [2026-08-18 07:10] — Orbes del dragón con seguimiento y modo enrage

### Añadido
- **Orbes con seguimiento (homing)**: las bolas de fuego del dragón ahora giran hacia el jugador con predicción de movimiento (usan la velocidad del jugador para apuntar), frenan al acercarse y se **clavan en picada** (descienden a ~1.5 de altura) para impactar de verdad.
- **Modo enrage del dragón**: al bajar del 40% de vida el dragón se enfurece de forma permanente:
  - Vuela más rápido (×1.35) y ataca más seguido (aliento cada 1.3 s, mordisco cada 1 s con 30 de daño).
  - El aliento lanza **7 orbes** (antes 5) en cono más ancho y con **mayor giro de seguimiento**.
  - Apariencia: escamas rojo brillante con resplandor, ojos más intensos y cuerpo ~12% más grande.
  - Aviso en pantalla y rugido de jefe.

### Modificado
- Los orbes con seguimiento ignoran los obstáculos (solo el borde de la arena los detiene) para garantizar que lleguen al jugador; los orbes normales siguen bloqueándose con los muros.
- `updatePlayer` registra la velocidad del jugador (`player.vx/vz`) para el apuntado con predicción.

### Archivos modificados
- `js/enemies.js` (`Dragon.triggerEnrage`, materiales guardados, onUpdate)
- `js/game.js` (`updateFireballs`, `dragonBreath`, `shootFireball`, `updatePlayer`)

---

## [2026-08-18 06:50] — Orbes del dragón: salen de su cuerpo y cruzan los obstáculos

### Corregido
- Las bolas de fuego del dragón (jefe nivel 2) ahora **nacen desde el cuerpo del dragón** (~6.5 de altura) en vez de aparecer a 1.3 del suelo.
- **Dejan de chocar con los obstáculos del mapa**: la colisión de proyectiles ahora considera la altura. Los orbes vuelan por encima de ruinas, bloques, losas, montículos y hasta de las columnas altas (5.6), por lo que llegan a dañar al jugador aunque haya obstáculos en el camino. Solo los muros de borde (8 de alto) los detienen.
- `collides(x, z, r, h)` acepta altura opcional: un proyectil por encima de la altura de un muro lo sobrevuela. Los muros de borde y los obstáculos guardan su altura (`h`).
- Efecto colateral positivo: las bolas de los demonios de fuego (altura 1.3) ya no quedan bloqueadas por los escombros bajos.

### Archivos modificados
- `js/game.js` (`collides`, `shootFireball`, `dragonBreath`, `updateFireballs`)
- `js/level.js` (muros con `h`: borde `WALL_H`, obstáculos con su altura)

---

## [2026-08-18 06:30] — Dragón (jefe nivel 2) desatascado

### Corregido
- El dragón ya no se queda pegado al aparecer: antes quedaba trabado en el centro girando en sí mismo. La causa era el obstáculo `B` (bloque medio) justo al sur del punto de aparición, que bloqueaba el strafe lateral del dragón.
- Se despejó la zona central del mapa de RUINAS AL AMANECER: se retiró el bloque al sur del centro y se reubicó el botiquín que quedaba en el punto exacto de aparición del boss.
- Nuevo método `slideMove` en la clase base `Enemy`: si un enemigo queda atascado en ambos ejes, intenta deslizarse en perpendicular y, si no puede, retrocede. Aplicado al dragón, al ogro demonio (jefe nivel 1) y al demonio volador, para que ningún enemigo grande quede clavado contra ruinas o esquinas.
- Verificado con simulación: el dragón hace strafe, persigue al jugador y escapa de un bloqueo recreado.

### Archivos modificados
- `js/level.js` (mapa nivel 2: filas 9, 10 y 12)
- `js/enemies.js` (`slideMove` + dragón, boss y demonio volador)

---

## [2026-08-18 06:00] — Nivel 2 con más espacio: menos obstáculos

### Modificado
- **Nivel 2 más abierto**: se redujeron los obstáculos de 36 a 16 (6 `b`, 2 `B`, 4 `C`, 2 `S`, 2 `R`) dejando calles amplias y zonas despejadas.
- Objetivo: evitar que los enemigos queden atascados entre obstáculos. Verificado con simulación: los 26 enemigos se mueven sin quedarse pegados.

### Archivos modificados
- `js/level.js`

---

## [2026-08-18 05:35] — Selector de nivel en el menú principal

### Añadido
- **Selector de nivel** en el menú principal: botones `‹` / `›` para navegar entre los niveles con:
  - Nombre del nivel (p. ej. `NIVEL 2 · RUINAS AL AMANECER`).
  - Jefe del nivel y total de enemigos (p. ej. `JEFE: DRAGÓN DEMONÍACO · ENEMIGOS: 30`).
- `JUGAR` arranca la partida en el nivel seleccionado (puedes empezar directamente en el nivel 2).
- La selección persiste al volver al menú.

### Modificado
- `js/game.js`: `selectedLevel`, `updateLevelSelect()`/`prevLevel()`/`nextLevel()`, `startGame()` usa el nivel elegido y `resetGame(idx)`.
- `js/level.js`: helper `countEnemies()` para el resumen del nivel.
- `index.html`: selector en el panel del menú.
- `style.css`: estilos del selector (`‹`/`›` y panel de información).

### Archivos modificados
- `js/game.js`, `js/level.js`, `index.html`, `style.css`

---

## [2026-08-18 05:10] — Nivel 2 rediseñado: ruinas con obstáculos de altura variable

### Añadido
- **Sistema de obstáculos de ruinas** en `level.js`: nuevo tipo de elemento de mapa con 5 clases, todas con colisión (bloquean jugador, enemigos, balas, flechas, rayos y cohetes):
  - `b` — escombros bajos (1 tile, ~0.9 de alto).
  - `B` — bloque de piedra medio (1 tile, ~2.2 de alto).
  - `C` — columna rota alta (1 tile, ~5.6 de alto, rompe la línea de visión).
  - `S` — losa caída tumbada (2 tiles de ancho, ~1.5 de alto).
  - `R` — montículo grande de escombros (2×2 tiles, ~1.1 de alto).
- **Nivel 2 «RUINAS AL AMANECER» rediseñado**: se eliminaron los pasillos de paredes interiores a altura completa; ahora el mapa es un campo abierto salpicado de 36 obstáculos de distintas alturas y tamaños que obligan a esquivar, buscar cobertura y planificar la ruta.
- Los obstáculos usan la textura de piedra del tema con acentos oscuros, proyectan sombra (aprovechando el sol del amanecer) y se limpian correctamente al cambiar de nivel.

### Modificado
- `js/level.js`: `OBSTACLES` + `buildObstacle()`, manejo de las nuevas letras en `buildLevel` y nuevo mapa del nivel 2.

### Archivos modificados
- `js/level.js`

---

## [2026-08-18 04:35] — Barras de vida en enemigos y ventana de nivel superado

### Añadido
- **Barra de vida encima de cada enemigo**: sprite que siempre mira a la cámara, sobre la cabeza; se rellena según `health/maxHealth`. Aparece solo cuando el enemigo recibe daño y se oculta tras 2.5s sin ser golpeado (y al morir). Escala según el tamaño del enemigo (más ancha en boss y dragón).
- **Ventana de fin de nivel**: al derrotar al boss de un nivel (que no sea el último) aparece un panel «NIVEL SUPERADO» con:
  - Título del nivel completado, demonios eliminados y vidas restantes.
  - Nombre del siguiente nivel y botón **CONTINUAR AL SIGUIENTE NIVEL**.
  - Botón para volver al menú principal.
- El paso de nivel ya **no es automático**: al continuar se carga el nivel siguiente conservando la secuencia de arranque DOS (`CARGA DE NIVEL 2: RUINAS AL AMANECER...`) y las estadísticas/vidas acumuladas.

### Modificado
- `js/enemies.js`: `maxHealth` por enemigo, método `buildHealthBar()`/`updateBar()` (sprite con textura de canvas), ocultado de la barra al morir.
- `js/game.js`: `showLevelClear()`/`continueToNextLevel()`; `onBossDefeated()` ya no carga el nivel solo; nuevos botones en `bindEvents`.
- `index.html`: overlay `#levelClear` con el panel y botones.

### Archivos modificados
- `js/enemies.js`, `js/game.js`, `index.html`

---

## [2026-08-18 04:05] — Sistema de vidas (3 pentagramas)

### Añadido
- **3 vidas iniciales**: al morir se consume una vida y el jugador reaparece en el punto de inicio con vida completa y 1.5s de invulnerabilidad (no puede morir justo al reaparecer).
- **HUD de vidas**: pentagramas rojos en la barra superior que se apagan (oscurecen) al perder vidas.
- **Game over real**: al gastar las 3 vidas se pierde la partida con la pantalla «HAS MUERTO».
- Nueva estadística `lives`/`maxLives` (preparada para que futuras mecánicas añadan vidas, con tope en `maxLives`).

### Modificado
- `js/game.js`: `onPlayerDeath()` (consumo de vida + respawn), invulnerabilidad post-respawn, HUD de pentagramas.
- `index.html`: elemento `VIDAS` en la barra superior.
- `style.css`: estilo de los pentagramas con glow rojo.

### Archivos modificados
- `js/game.js`, `index.html`, `style.css`

---

## [2026-08-18 03:40] — Mejoras de interfaz: consola, debriefing, alerta, radar y CRT

### Añadido
- **Consola interactiva** (tecla `~` o `` ` ``):
  - Abre una consola de terminal en la esquina inferior con prompt `DOOM>` e historial.
  - Comandos: `help`, `version`, `god` (inmortalidad), `hp <0-100>`, `weapon <0-2 o nombre>`, `level`, `coords`, `killall`, `boss` y `cls`.
  - Al abrirla pausa el juego y libera el puntero; se reanuda al cerrarla.
- **Debriefing final (informe de misión)**: al ganar, la pantalla de fin muestra un informe tipo terminal con:
  - Tiempo total, demonios eliminados, muertes por arma.
  - Disparos, aciertos y precisión.
  - Daño infligido/recibido y racha de muertes máxima.
- **Alerta de boss a pantalla completa**: banner rojo parpadeante `!!! BOSS DETECTADO !!!` con el nombre del jefe y sacudida de cámara al aparecer cada boss.
- **Boot por nivel**: al pasar al nivel 2 se muestra una mini-secuencia DOS (`CARGA DE NIVEL 2: RUINAS AL AMANECER...`).
- **Cara clásica de DOOM**: carita pixelada en el HUD (panel `ESTADO`, esquina superior izquierda) que refleja la salud (sonrisa >50%, seria 25-50%, ensangrentada y con ojos X <25%) y parpadea en rojo al recibir daño.
- **Mini-radar ASCII**: recuadro en la esquina superior derecha con `@` (jugador), `E` (enemigos), `!` (boss) y `?` (botiquines), actualizado en tiempo real.
- **Sonidos de UI**: beeps al pulsar botones y blips cortos en cada línea del log de eventos.
- **Efectos CRT extra**:
  - **Glitch aleatorio**: distorsión horizontal ocasional que cruza la pantalla.
  - **Aberración cromática**: desdoblamiento rojo/azul sutil en los títulos.

### Modificado
- `js/game.js`: sistema de consola, estadísticas de combate (disparos, aciertos, daño, muertes por arma, racha), alerta de boss, boot por nivel, dibujo de la cara y radar.
- `js/enemies.js`: registro de muertes por arma y racha de muertes.
- `js/main.js`: generador de glitch CRT aleatorio.
- `index.html`: consola, alerta de boss, radar, cara y panel de debriefing.
- `style.css`: estilos de los nuevos elementos y aberración cromática.

### Archivos modificados
- `js/game.js`, `js/enemies.js`, `js/sfx.js`, `js/main.js`, `index.html`, `style.css`

---

## [2026-08-18 03:10] — Interfaz retro CRT estilo terminal roja

### Añadido
- **Interfaz rediseñada al estilo terminal/CRT rojo** (estética "PowerShell del infierno"):
  - Todo el texto en **monospace rojo fósforo** sobre fondo negro, con resplandor (glow).
  - **Arranque tipo DOS**: al abrir el juego se teclean líneas de carga (`DOOM.EXE v2.0 — MEMORIA: 640K OK`, `CARGA DE NIVEL 1...`, `CONECTANDO TERMINAL DEL INFIERNO...`) y luego se muestra el menú. La secuencia se salta en visitas posteriores.
  - **Menú estilo terminal**: título DOOM en rojo con cursor parpadeante `C:\DOOM>_` y botones que se invierten al pasar el ratón.
- **Panel de datos técnicos en el HUD** (se actualiza en tiempo real durante la partida):
  - FPS y milisegundos por frame.
  - Coordenadas X/Z del jugador.
  - Memoria del navegador usada (RAM en MB).
  - Tiempo de partida transcurrido.
- **Log de eventos en vivo** (consola en la esquina inferior izquierda, últimos 7 eventos):
  - Muertes: `> IMP ELIMINADO`, `> BRUJO DEMONÍACO ELIMINADO`, etc.
  - Avisos destacados en rojo: `> -12 VIDA`, `>>> BOSS DETECTADO: OGRO DEMONIO`, `>>> NIVEL 2 CARGADO`, `HAS GANADO`/`HAS MUERTO`.
  - Otros: `+25 VIDA`, `ARMA: AK-7`, `INICIANDO DOOM.EXE`.
- **Efectos CRT**:
  - **Scanlines** horizontales sobre toda la pantalla.
  - **Parpadeo** sutil del fósforo.
  - **Viñeta** oscura en los bordes.
  - **Bezel** de marco de monitor con brillo rojo interior.
- Cruces de mira roja con resplandor, barra de vida del boss con patrón de barras de terminal y HUD con estilo de línea de estado.

### Modificado
- `style.css` reescrito por completo (tipografía monospace, paleta roja, efectos CRT).
- `js/main.js` ahora ejecuta la secuencia de arranque (con `sessionStorage` para omitirla) y expone la instancia del juego en `window.game`.
- `js/game.js` añade `log()`, `updateSysStats()` y enganches de eventos al log.

### Archivos modificados
- `index.html`, `style.css`, `js/main.js`, `js/game.js`, `js/enemies.js`

---

## [2026-08-18 02:45] — Nivel 2: Ruinas al amanecer

### Añadido
- **Segundo nivel "RUINAS AL AMANECER"**: tras derrotar al OGro demonio se carga automáticamente el nivel 2 (con sonido de nivel superado).
  - Arena abierta al aire libre, **sin techo**: cielo despejado de amanecer, niebla cálida y **luz de sol diurna** con sombras.
  - Tema luminoso (luz hemisférica intensa + sol direccional), contrastando con la oscuridad del nivel 1.
  - Pilares de piedra clara y suelo de arena.
  - 20 enemigos regulares (imps, demonios de fuego, voladores, arqueros esqueleto y brujos demoníacos) y 2 botiquines.
- **2 nuevos enemigos**:
  - **Arquero esqueleto**: se mantiene a distancia, se mueve en paralelo y dispara **flechas** veloces (8 de daño). Modelo de hueso con arco, carcaj y ojos brillantes.
  - **Brujo demoníaco**: mantiene distancia media, dispara **rayos de energía** rápidos (12 de daño) y **se teletransporta** si el jugador se acerca demasiado. Modelo con túnica y capucha violetas y orbe verde brillante.
- **Boss final del nivel 2: "Dragón demoníaco"** (diferente al OGro):
  - 800 de vida, vuela alto y merodea en círculos alrededor del jugador.
  - **Aliento de fuego**: cada ~2.2 s escupe un cono de 5 bolas de fuego hacia el jugador.
  - Ataca en picada (22 de daño) si te acercas demasiado y **esquiva balas** en el aire.
  - Modelo de dragón rojo: cuello, cabeza con cuernos, cola con pincho, patas y grandes alas.
- **HUD**: nuevo indicador **NIVEL** en la barra superior.
- **Barra del boss dinámica**: muestra el nombre del jefe actual (OGRO DEMONIO / DRAGÓN DEMONÍACO).
- **Sonidos nuevos**: flecha, rayo de energía, rugido de dragón (con chisporroteo de fuego), teletransporte y melodía de nivel superado.

### Modificado
- **Sistema de niveles**: el código se refactorizó a una lista `LEVELS[]` con tema propio por nivel (cielo, niebla, colores de suelo/muros/techo, iluminación, antorchas y techo o ausencia del mismo).
- **Flujo de victoria**: derrotar al boss del nivel 1 ya no termina el juego; pasa al nivel 2. La partida se gana al derrotar al Dragón demoníaco.
- Las estadísticas de muertos se mantienen acumuladas entre niveles.

### Archivos modificados
- `js/level.js`, `js/enemies.js`, `js/game.js`, `js/sfx.js`, `index.html`

---

## [2026-08-18 02:10] — Boss final: OGro demonio

### Añadido
- **Boss final "OGro demonio"**: aparece al eliminar a los 10 enemigos regulares de la arena, en el centro de la misma y con rugido.
  - Modelo grande: torso, panza, hombros, puños, cabeza con cuernos de hueso, ojos brillantes y alas.
  - 600 puntos de vida.
  - Alterna entre dos fases:
    - **En tierra**: camina hacia el jugador y golpea (25 de daño).
    - **En vuelo**: despega cada cierto tiempo (con sonido de aleteo), persigue desde el aire a 4.5 m, ataca en picada (20 de daño) y aterriza tras unos segundos.
  - **Esquiva balas**: salta de lado cuando un disparo pasa cerca (igual que los demonios voladores).
  - Al morir cae al suelo antes de desvanecerse.
- **Barra de vida del boss** en el HUD: barra roja centrada bajo la barra superior, con la etiqueta "OGRO DEMONIO", que se actualiza en tiempo real y se oculta al morir o reiniciar.
- **Sonidos del boss**: rugido grave al aparecer y aleteo al despegar.

### Modificado
- **Flujo de victoria**: antes, eliminar a todos los enemigos terminaba la partida en victoria. Ahora, matar a los enemigos regulares **invoca al boss**, y la partida se gana al derrotarlo.
- `takeDamage` distingue entre muerte de enemigo regular (incrementa bajas y puede invocar al boss) y muerte del boss (victoria).
- Los disparos también pueden ser esquivados por el boss.
- La pantalla de victoria muestra un texto actualizado que menciona al OGro demonio.

### Archivos modificados
- `js/enemies.js`, `js/game.js`, `js/sfx.js`, `index.html`, `style.css`

---

## [2026-08-18 01:56] — Lámparas en el techo y lanzamisiles

### Añadido
- **5 lámparas colgantes de hierro** en el techo de la arena (centro y cuatro esquinas): cadena, jaula, llama y luz cálida (punto de luz, intensidad 5, radio 24), todas parpadeando.
- **Tercera arma: LANZAMISILES** (daño 70, cadencia 0.9 s, semiautomática, retroceso alto).
  - Modelo propio: tubo, mirilla, culata, cohete visible con punta brillante.
  - Dispara un **proyectil real** que vuela en la dirección de la mira y explota al impactar contra muros o enemigos (o al agotar su vida útil).
  - **Explosión** con:
    - Destello esférico que crece y se desvanece.
    - Luz que se apaga en 0.4 s.
    - 26 partículas de fuego con gravedad que se disuelven.
    - **Daño en área** (radio 4.5, más daño cerca del centro).
  - Sacude la cámara al detonar.
- **Sonidos del lanzamisiles**: silbido de lanzamiento y boom de explosión.

### Modificado
- **Iluminación general**: la arena quedó menos oscura gracias a las 26 fuentes de luz totales (21 antorchas + 5 lámparas del techo).

### Archivos modificados
- `js/weapons.js`, `js/game.js`, `js/level.js`, `js/sfx.js`

---

## [2026-08-18 01:31] — Refactor a módulos y corrección de bucle congelado

### Añadido
- **Reestructuración completa del código en módulos ES** bajo `js/`:
  - `js/main.js` — punto de entrada.
  - `js/game.js` — clase `Game`: bucle principal, jugador, disparos, estados y HUD.
  - `js/enemies.js` — clase base `Enemy` (con herencia) + `Imp`, `FireDemon`, `FlyingDemon` + fábrica `createEnemy`.
  - `js/weapons.js` — modelos y estadísticas de las armas (`buildWeapons`).
  - `js/level.js` — mapa, constantes y construcción del nivel (`buildLevel`).
  - `js/sfx.js` — síntesis de audio WebAudio (clase `Sfx`).
  - `js/textures.js` — texturas procedimentales (`noiseTexture`).
- `index.html` ahora carga `js/main.js`.

### Corregido
- **Bug que congelaba el juego**: los tres tipos de enemigo desestructuraban `{ dx, dist, nx, nz }` de `dirTo()` pero luego usaban `dz` en `Math.atan2(dx, dz)`, lanzando `ReferenceError` cada frame y deteniendo el bucle antes de actualizar cámara y render (se oían los disparos pero la escena quedaba congelada). Se agregó `dz` a la desestructuración.

### Eliminado
- `game.js` raíz (archivo monolítico de ~1100 líneas), reemplazado por los módulos.

### Archivos modificados
- `index.html`; eliminado `game.js`; añadidos los 7 archivos de `js/`.

---

## [2026-08-18 00:54] — Initial commit

### Añadido
- Proyecto "DOOM DEMO" en three.js: arena cerrada con 10 enemigos (6 imps, 2 demonios de fuego, 2 demonios voladores), botiquines, 21 antorchas en las paredes, muros y techo de 8 metros.
- Dos armas: PISTOLA y AK-7 (con cambio por rueda del mouse).
- HUD con vida, arma, enemigos restantes y bajas; menú principal, pausa y pantalla de fin de partida.
- Sonidos sintetizados con WebAudio (disparos, impactos, muerte, daño, botiquín, cambio de arma, fuego, esquive y fanfarria).
- Servidor estático (`server.js`) en el puerto 8080.
- Cámara en primera persona con puntero bloqueado, movimiento WASD + Shift para correr, y parpadeo de antorchas.
