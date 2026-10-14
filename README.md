# DOOM 3D Online

Un juego FPS en 3D en tiempo real, jugable en navegador. Derrota a los demonios y a los jefes de los dos niveles.

## 🚀 Demo en vivo

🔗 **https://doomdemo.onrender.com/**

## 🎮 Controles

| Acción | Tecla / Mouse |
| --- | --- |
| Mover | `WASD` o flechas |
| Correr | `SHIFT` |
| Saltar | `ESPACIO` |
| Disparar | `CLICK IZQUIERDO` |
| Apuntar (mira) | `CLICK DERECHO` |
| Cambiar arma | `RUEDA` del mouse |
| Cambiar modo de radar | `M` |
| Consola de desarrollador | `` ` `` (backquote) |

## 🕹️ Cómo jugar

1. Abre la demo (o corre el servidor local, más abajo).
2. Espera a que cargue el juego (unos segundos).
3. Elige nivel en el menú y pulsa **JUGAR**.
4. Tienes **3 vidas**. Elimina a todos los demonios para que aparezca el jefe del nivel.
5. Al derrotar al jefe se desbloquea el siguiente nivel.

En móvil hay controles táctiles (joystick virtual y botones) y el juego pide orientación horizontal.

## 🛠️ Correr localmente

No hay dependencias de npm: el proyecto usa three.js desde CDN y JavaScript ES modules sin empaquetador. Solo necesitas **Node.js** para servir los archivos (ES modules no funcionan abriendo `index.html` con `file://`).

```bash
# 1. Clonar el repositorio
git clone https://github.com/Marlon042/Game.git

# 2. Entrar al directorio
cd Game

# 3. Ejecutar el servidor
node server.js

# 4. Abrir en el navegador
# http://localhost:8080
```

El puerto es **8080** por defecto. Para usar otro:

```bash
PORT=3000 node server.js
```

## 🧪 Consola de desarrollador

Con la tecla `` ` `` se abre una consola con comandos útiles para probar:

| Comando | Efecto |
| --- | --- |
| `help` | Lista todos los comandos |
| `god` | Modo invencible |
| `hp <n>` | Restaura vida |
| `weapon <0-3 o nombre>` | Cambia de arma |
| `level` | Cambia de nivel |
| `boss` | Invoca al jefe |
| `killall` | Elimina a todos los enemigos |
| `coords` | Muestra coordenadas |
| `radar <ascii\|frente\|norte>` | Cambia el modo del radar |
| `version` | Muestra la versión |
| `cls` | Limpia la consola |

## 🗂️ Estructura

```
index.html      HUD y overlays (DOM)
style.css       Estilo CRT / terminal de fósforo rojo
server.js       Servidor estático de Node
js/
  main.js       Arranque y animación de boot
  game.js       Clase Game: loop, física, colisión, disparo, HUD
  enemies.js    Jerarquía de enemigos (Imp, FireDemon, Dragon, Boss...)
  level.js      Mapas ASCII y construcción de niveles
  weapons.js    Modelos y estadísticas de las 5 armas
  sfx.js        Sonidos sintetizados con WebAudio
  textures.js   Texturas procedurales
```

Todo el contenido es procedural: no hay imágenes ni archivos de audio. three.js (r160) se carga desde CDN vía `importmap`.

## 🔫 Modelos 3D de las armas (opcional)

Puedes sustituir 3 de las 5 armas por modelos `.glb` COLOCÁNDOLOS en `assets/weapons/`:

| Archivo | Arma |
| --- | --- |
| `revolver.glb` | PISTOLA |
| `assault-rifle.glb` | AK-7 |
| `sniper-rifle.glb` | FRANCOTIRADOR |

Cómo funciona:

- Los modelos son **opcionales**. Si no están, el juego usa las armas procedurales de siempre.
- Si un archivo falla o da error, **solo ese arma** conserva su modelo original.
- No hay que esperar: el juego arranca igual y los modelos sustituyen a las armas cuando se han descargado.
- La escala y el centrado se normalizan solos. Si un modelo sale girado o mal encuadrado, se ajusta en `WEAPON_MODEL_CFG` (`js/weapons.js`) sin tocar código.
- Texturas a **2K máximo** y menos de **3k triángulos** por arma, por rendimiento.

Detalles del paquete usado, su licencia y cómo añadir otros modelos: [`assets/CREDITS.md`](assets/CREDITS.md) y [`assets/weapons/README.md`](assets/weapons/README.md).