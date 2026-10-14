# Modelos de armas (.glb)

Modelos en formato **glTF binario (.glb)** del pack de Fab
[Weapons FREE - Low Poly 3D Models Pack](https://www.fab.com/listings/9939041c-a505-47f5-a636-ee51381787ea).
Licencia y condiciones en [`../CREDITS.md`](../CREDITS.md).

| Archivo | Arma del juego | Sustituye a |
| --- | --- | --- |
| `pistol_001.glb` | PISTOLA | revólver/pistola |
| `rifle_001.glb` | AK-7 | fusil de asalto |
| `sniper_rifle_001.glb` | FRANCOTIRADOR | francotirador |

También hay aquí `shotgun_001.glb`, `axe_001.glb`, `baseball_bat_001.glb`,
`hockey_stick_001.glb`, `knife_001.glb` y `Texture_1.png`, que **no se usan**
por ahora. El PNG sobra: las texturas van embebidas en cada `.glb`.

Los nombres y rutas están en `WEAPON_MODELS`, y los ajustes de orientación,
tamaño y encuadre en `WEAPON_MODEL_CFG` (ambos en `js/weapons.js`).

## ⚠️ Los modelos 3D son opcionales

El juego funciona exactamente igual sin ellos. Si un `.glb` falta o falla la
carga, esa arma conserva su modelo procedural de `js/weapons.js` y no se ve
ningún error. Para desactivarlos del todo, vacía `WEAPON_MODELS`.

## Cómo añadir o cambiar un modelo

1. Exporta a `.glb` (en Blender: `File > Export > glTF 2.0`, con **Apply
   Modifiers** activado). Si lo tienes en `.fbx`, conviértelo antes.
2. Deja el archivo en esta carpeta con el nombre de la tabla.
3. Ajusta `WEAPON_MODEL_CFG` para ese índice.

## Ajustes de encuadre

Si un modelo aparece girado o mal encuadrado, se arregla en
`WEAPON_MODEL_CFG`, sin tocar código:

```js
rot:  [x, y, z]  // rotación en grados.
                 // Estos modelos vienen con el cañón en el eje X: 90° los
                 // mira al frente y unos -32° extra los muestran en 3/4.
                 // Si el tuyo viene en otro eje, prueba [0, 90, 0],
                 // [90, 0, 0], [0, 0, 90]...
size: número     // longitud máxima en unidades de mundo (1 unidad = 1 m)
pos:  [x, y, z]  // desplazamiento dentro del grupo del arma
```

La escala se normaliza automáticamente: `size` es la dimensión mayor del modelo,
así que un revólver y un francotirador ocupan lo mismo en pantalla sea cual sea
su tamaño original.

Los índices con modelo son `0` (pistola), `1` (fusil) y `4` (francotirador). El
`2` (lanzamisiles) y el `3` (PRL-412) son procedurales y no tienen entrada en
`WEAPON_MODELS`.

## Rendimiento

- Texturas: **2K máximo**. Los `.glb` con 4K pesan mucho y no aportan nada a
  este tamaño en pantalla. Los de este pack traen el PNG embebido (~720 KB
  cada uno) y se ve bien.
- Triángulos: por debajo de **3k** por arma. Los de este pack rondan 1.500-1.700.
- El cargador desactiva `castShadow` y `frustumCulled` en los modelos: el arma
  cuelga de la cámara y proyectarla en el mapa de sombras es trabajo tirado.