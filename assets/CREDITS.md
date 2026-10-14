# Créditos y licencias de assets

Este directorio contiene assets de terceros. Los modelos son **opcionales**: si
no están, el juego funciona igual con las armas procedurales de `js/weapons.js`.

---

## Weapons FREE - Low Poly 3D Models Pack

- **Editor:** ithappy / Ithappy Studios
- **Listing:** https://www.fab.com/listings/9939041c-a505-47f5-a636-ee51381787ea
- **Licencia:** Fab Standard License
- **Formatos usados:** `.glb`
- **Fecha de descarga:** _(añadir la fecha al descargarlo)_

### Qué permite la Fab Standard License

- Uso comercial y privado.
- Modificar y ajustar los assets para incorporarlos al proyecto.
- Distribuir comercialmente el proyecto con los assets incorporados.
- **No está limitado a Unreal Engine** (aquí se usa con three.js).
- No es obligatorio dar crédito al editor.

### Condiciones

- No se puede redistribuir el asset por separado ni venderlo como producto
  propio. Solo se permite usarlo dentro del juego.
- El listing marca **"Allows usage with AI: No"** (el editor optó por no
  permitir uso del asset como insumo de herramientas de IA). Decisión tomada de
  forma consciente; si en el futuro cambia el flujo de trabajo, conviene
  revisar esta nota o cambiar de asset.

### Archivos incluidos y en uso

| Archivo | Arma del juego | Sustituye a | Triángulos |
| --- | --- | --- | --- |
| `assets/weapons/pistol_001.glb` | PISTOLA | revólver/pistola | 1.575 |
| `assets/weapons/rifle_001.glb` | AK-7 | fusil de asalto | 1.530 |
| `assets/weapons/sniper_rifle_001.glb` | FRANCOTIRADOR | francotirador | 1.708 |

Del pack también se descomprimieron, pero **no se usan**:
`shotgun_001.glb`, `axe_001.glb`, `baseball_bat_001.glb`,
`hockey_stick_001.glb`, `knife_001.glb` y `Texture_1.png` (las texturas van
**embebidas** dentro de cada `.glb`, así que ese PNG no hace falta).

El **LANZAMISILES** y el **PRL-412** siguen siendo procedurales: el pack no
incluye lanzacohetes ni armas sci-fi.

### Datos técnicos del pack

- Exportado con **Khronos glTF Blender I/O v3.3.32**, formato glTF 2.0.
- **Ya vienen en metros** (no en centímetros), con el cañón a lo largo del eje X.
- Texturas PNG **embebidas** en el `.glb`, por eso el archivo pesa ~720 KB.
- Material PBR sencillo: `metallicFactor 0`, `roughness 0.5`, color por textura.
- Dos mallas por arma (cuerpo + una pieza). Todos muy por debajo del presupuesto
  de 3.000 triángulos, así que no afectan al rendimiento.

### Ajustes de cada modelo

La orientación y el tamaño se configuran en `WEAPON_MODEL_CFG` (`js/weapons.js`).
Los modelos vienen con el cañón en el eje X, de ahí el `rot: [0, 58, 0]`:
90° para orientarlos al frente y unos −32° extra para verlos en 3/4 en vez de
de canto longitudinal.

```js
0: { rot: [0, 58, 0], size: 0.42, pos: [0.08, -0.02, -0.20] },
1: { rot: [0, 58, 0], size: 0.75, pos: [0.09, -0.04, -0.34] },
4: { rot: [0, 58, 0], size: 1.05, pos: [0.09, -0.04, -0.42] },
```