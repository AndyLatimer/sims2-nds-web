# The Sims 2 DS: Expanded Edition — Registro de Progreso (v2.0)

> **Rama de desarrollo:** `expanded-edition` (versión original estable preservada en el tag `stable-original` y rama `main`).
> **ROM base objetivo:** *The Sims 2 (Europe) (En,Fr,De,Es,It)* — código `ASJP` v0.0 (`SHA-1: 7148355a2006184a34446433f0b1cfe8f38cdf0a`, `CRC32: 9f04ae42`).
> **Distribución legal:** El repositorio **no** incluye ROMs ni BIOS originales ni código de terceros sin licencia (`external/` excluido de git). Todas las modificaciones se distribuyen mediante un parche binario estándar **BPS** (`public/patches/expanded-edition.bps`, `2.473.871` bytes, `SHA-1: 6155b22e5d4ff6e43b41eb2f0582798f7ddd3941`) que la aplicación web aplica localmente en el navegador sobre la copia legítima del usuario.

---

## 1. Resumen Ejecutivo (Estado Actual v2.0)

| Área | Estado | Evidencia / Verificación |
|---|---|---|
| Auditoría web & compilación de referencia | **Completado y probado** | `npm run build` + Vitest (15/15) + tag `stable-original` |
| Arquitectura modular de expansiones (`expansions/`) | **Completado y probado** | 5 paquetes declarativos + `toolkit/validate.py` (incluye validación geométrica anti-solapamiento de puertas/entradas/obstáculos) + `toolkit/build.py` |
| Generador procedural 3D low-poly DS (`scene_builder.gd`) | **Completado y probado** | 16 texturas procedurales, iluminación por vértices, muros interiores single-sided anti-cámara + colisiones convexas `-col` |
| Ampliación masiva del mapa (**30/30** nuevas localizaciones = **63 mapas totales**) | **Completado y probado en DeSmuME** | 30 localizaciones nuevas (`IDs 34..63`, máximo del motor) + 5 hubs originales modificados (`Loc 2, 5, 9, 24, 27`); 16+ mapas verificados con capturas en DeSmuME |
| Restauración de las 3 recreativas descartadas (ARM9 VM) | **Completado y probado en DeSmuME** | Props `174` (*Aterrizaje Lunar*), `175` (*Pistolero Espacial*) y `176` (*Salto de Tronco*); prueba interactiva en vivo insertando §1, disparando con `B` y anotando puntos (`PTS 50–100`) |
| Tránsito bidireccional de puertas, triggers y persistencia RAM | **Completado y probado en DeSmuME** | `test_gameplay.py` (4/4): ida y vuelta orgánica Bar (`24`) ↔ Neón 88 (`39`), partida en vivo en *Space Gunner*, trigger de vivienda en Barrio Residencial (`52`), desenlace Complejo Omega (`63`, +1.500 $ + flag `12` en RAM) |
| Simulación día/noche y clima dinámico (`if_time` / `set_weather`) | **Completado y probado en DeSmuME** | Supermercado diurno vs Mercado Nocturno clandestino (`Loc 57`), visita nocturna del Emperador Xizzle en Azotea (`Loc 61`), ambiente y visitantes nocturnos en Cementerio (`Loc 51`) y Club Plumbob (`Loc 37`) |
| Sistema de vivienda propia e inmobiliaria | **Completado y probado en DeSmuME** | 3 viviendas adquiribles persistentes (*Villa Oasis* 600 $, *Apartamento Mirador* 950 $, *Búnker 42* 1.200 $) + Pack de Lujo en Boutique |
| Expansión hotelera (Menú oficial de Construcción) | **Completado y probado en DeSmuME** | 5 nuevas salas adquiribles en Ayuntamiento (`IDs 34..38`) + Ala VIP (2ª planta) + Azotea Panorámica + Spa en el Atrio + camas iniciales mejoradas |
| Contenido narrativo, trabajos y personajes restaurados | **Completado y probado** | **39/39** conversaciones nuevas en español (España), +25 mensajes, +125 cadenas, **23/23** flags persistentes verificados, **14/14** orbes de habilidad nuevos (bits `50..63`) |
| Peluquería y Vestuario CAS ampliado en vivo (`WardrobeDrawer.tsx`) | **Completado y probado** | Acceso directo en barra superior y menú móvil para todos los jugadores; tablas verificadas de Overlay 3 (9 rostros, 19–21 torsos, 21–23 piernas, 8 peinados × 8 colores, 12 tonos de piel, RatSim desbloqueable y conjuntos guardados) |
| Inspector SRAM + Parcheador BPS nativo en TypeScript | **Completado y probado** | `src/lib/bps.ts` + `src/lib/sramInspector.ts` + tests Vitest (5 archivos, 15/15) + conmutador Expanded/Original + migración de SRAM original |
| Sims DS Expansion Toolkit en navegador (Modo Dev) | **Completado y probado** | Protegido tras interruptor en Ajustes; lectura/escritura de RAM ARM9 en vivo, teletransportador a 63 localizaciones, Simoleones y depuración de los 23 flags |

---

## 2. Funcionalidades Completadas y Verificadas

### 2.1. Los 5 Paquetes de Expansión Compilados (`expansions/`)

1. **`arcade-restored` — Salón Recreativo Neón 88 y Recreativas Restauradas**
   - Restaura las **3 máquinas recreativas inacabadas** del cartucho original compilando 3 videojuegos originales completos en la máquina virtual ARM9 (`ArcadeExt`):
     - **Prop 174 — *Aterrizaje Lunar*** (`games/lunar_lander.arcade`): gravedad, propulsión (`B`), combustible, terreno escalonado, niveles, récord y SFX (`SFX_COPTER`, `SFX_CATCH`, `SFX_EXPLODE`).
     - **Prop 175 — *Pistolero Espacial*** (`games/space_gunner.arcade`): matamarcianos espacial con estrellas, oleadas de OVNIs, disparo láser (`B`), proyectiles enemigos, vidas y puntuación. **Verificado en vivo en DeSmuME** insertando §1 y abatiendo un OVNI en `arcade_2_live_play.png`.
     - **Prop 176 — *Salto de Tronco*** (`games/log_jump.arcade`): arcade tipo *Frogger* sobre el río del oasis con 4 carriles de troncos móviles, dificultad escalable y 3 vidas.
   - Modifica **El Bar de Mamá (`Loc 24`)** colocando el mueble de *Aterrizaje Lunar* junto a la escalera este (`(38, 1, 20)`, mirando al jugador) y una puerta oeste hacia el nuevo **Salón Recreativo Neón 88 (`Loc 39`)**, con las 3 recreativas restauradas, 6 clásicas, Máquina de Baile, Zoltron, Estéreo XAM y **Jonny Melavo (NPC 7)** con el *Torneo Neón 88*.

2. **`strangetown-districts` — Nuevos Distritos de Las Rarezas (+11 localizaciones 3D)**
   - Modifica **Las Rarezas (`Loc 5`)** (3 accesos transitables + orbe) y **El Desierto (`Loc 9`)** (2 rutas hacia Oasis y Mina + orbe).
   - Añade **11 localizaciones 3D nuevas**:
     - **Avenida de las Rarezas (`Loc 41`)**, **Taller y Gasolinera (`Loc 42`)** (trabajo mecánico 450 $), **Parque y Estación de Autobuses (`Loc 43`)** (red de transporte rápido + Ninja Nocturno), **Oasis de las Palmeras (`Loc 44`)**, **Mina Abandonada (`Loc 45`)** (con prop restaurado `BasementRock 32`), **Laboratorio Sector 51 (`Loc 46`)** (Búrpel y conspiración), **Restaurante El Cactus Dorado (`Loc 47`)** (turno de camarero 400 $), **Boutique Estilo Rareza (`Loc 48`)** (Pack de Decoración de Lujo), **Biblioteca y Clínica Municipal (`Loc 49`)**, **Comisaría del Alguacil (`Loc 50`)** (recompensa 800 $) y **Cementerio de Las Rarezas (`Loc 51`)** (clima nocturno, Vaquero Ceñudo y Fantasma, misión Cazafantasmas 600 $).

3. **`player-housing` — Sistema de Vivienda Propia e Inmobiliaria (+4 localizaciones 3D)**
   - **Barrio Residencial (`Loc 52`)**: agencia inmobiliaria con **Lútor Millonetis (NPC 10)**, **Manu el Honesto (NPC 21)** y **Bob el Crímenes (NPC 28)**.
   - **3 viviendas independientes adquiribles y persistentes en SRAM**:
     - **Villa Oasis (`Loc 53`)** — 600 $, accesible desde el Oasis; mobiliario funcional + mejora de lujo y visita de **Nieves Pesas**.
     - **Apartamento Mirador (`Loc 54`)** — 950 $, accesible desde el Barrio Residencial (puerta desbloqueada dinámicamente al comprarla).
     - **Búnker Subterráneo 42 (`Loc 55`)** — 1.200 $, accesible desde la Mina Abandonada con imprenta de dinero (`161`), Ratrueda (`53`), ordenador y comodidades completas; conecta también con el **Complejo Omega (`Loc 63`)**.

4. **`hotel-expansion` — Expansión del Gran Hotel y Ala VIP (+6 localizaciones 3D)**
   - Modifica **Vestíbulo de la 2ª Planta (`Loc 27`)** (esquina SO → **Ala VIP del Hotel, `Loc 40`**) y **Atrio (`Loc 2`)** (esquina NE → **Spa y Clínica Bienestar, `Loc 38`**).
   - **5 nuevas instalaciones comprables directamente en el menú oficial de construcción del Ayuntamiento (`IDs 34..38`)**:
     - **Suite Oasis Real (`Loc 34`, 1.200 $, +5 puntuación)**
     - **Suite Ciber-Futurista (`Loc 35`, 1.800 $, +6 puntuación)** con robot mayordomo **BAM-7000 (NPC 37)**
     - **Cafetería del Hotel (`Loc 36`, 900 $, +4 puntuación)** con contratación de personal (bono 500 $)
     - **Discoteca Club Plumbob (`Loc 37`, 2.200 $, +7 puntuación)** con **DJ Rock Ola (NPC 17)**, fiesta nocturna dinámica (`if_time`) y bono VIP (700 $)
     - **Spa y Clínica Bienestar (`Loc 38`, 1.500 $, +5 puntuación)** con camas UVA, cintas, bañera de burbujas y **Nieves Pesas (NPC 11)**
   - Mejora las camas iniciales por defecto del Ático (`Loc 20`) y Habitación de Lujo (`Loc 8`).

5. **`strangetown-finale` — Gran Expansión v2.0 (+8 localizaciones 3D hasta el límite de 63 mapas)**
   - **Hospital General de Las Rarezas (`Loc 56`)**: accesible desde la Avenida; guardia médica jugable con **Nieves Pesas** (500 $).
   - **Supermercado y Mercado Nocturno (`Loc 57`)**: accesible desde la Avenida; usa reloj en tiempo real (`if_time`) para alternar turno comercial diurno (07:00–19:00, 350 $) y **Mercado Nocturno clandestino** (19:00–07:00) con **Giuseppi Ruedi** y **Tommy el Dedos**.
   - **Urbanización Abandonada (`Loc 58`)**: accesible desde el Barrio Residencial; banda de Vista Cactus y pistas de corrupción municipal.
   - **Ruinas del Desierto (`Loc 59`)**: accesibles desde el Oasis y la Mina; expedición arqueológica con **Lord Topo** y **Horus Menhoset IX** (650 $).
   - **Radio Rareza FM (`Loc 60`)**: accesible desde el Parque; estudio de radio con **Marvin Serenata** y reportaje fotográfico/musical (450 $).
   - **Azotea Panorámica del Hotel (`Loc 61`)**: accesible desde el Ala VIP; helipuerto con **Alfred Óptimo** y aparición nocturna del **Emperador Xizzle** (`if_time`).
   - **Gimnasio Músculo Solar (`Loc 62`)**: accesible desde el Parque; entrenamiento y competición atlética con **Tanque Reclutas** (500 $).
   - **Complejo Gubernamental Omega (`Loc 63`)**: accesible desde Sector 51 y Búnker 42; desenlace secreto de Ratman y el Emperador Xizzle con recompensa de **1.500 $** y flag persistente `omega_finale_done` (`flag 12`). **Verificado en ARM9 RAM en DeSmuME.**

### 2.2. Mejoras del Runtime Web (`src/` y `public/`)

- **Parcheo BPS local automático (`src/lib/bps.ts`, `src/lib/expansions.ts`)**: aplica `public/patches/expanded-edition.bps` en memoria sobre la ROM europea del usuario en ~150 ms, con verificación CRC32 de origen, destino y parche.
- **Conmutador Expanded Edition / Original + Migración SRAM + Inspector SRAM (`src/lib/sramInspector.ts`, `src/components/SavesDrawer.tsx`)**: analiza ocupación y perfiles de `.sav`/`.dsv` e importa partidas SRAM originales a Expanded Edition en 1 clic.
- **Peluquería y Vestuario CAS en vivo (`src/components/WardrobeDrawer.tsx`)**: accesible en 1 clic desde la barra superior de escritorio, el panel de Expansión y el menú móvil (`MobileMenuSheet.tsx`). Utiliza las tablas exactas de texturas de Overlay 3 para cambiar modelo (incl. RatSim 59/60), rostros, torsos, piernas, peinados, colores de pelo, tonos de piel, paletas de ropa y conjuntos guardados en `localStorage`.
- **Panel de Expanded Edition (`src/components/ExpansionDrawer.tsx`)**: estado del parche v2.0, 5 paquetes activos, Atlas completo de los 11 distritos, guía de viviendas y controles de recreativas.
- **Sims DS Expansion Toolkit en Modo Desarrollador (`src/components/DevToolkitDrawer.tsx`)**: oculto tras interruptor explícito en Ajustes; telemetría ARM9 en vivo, teletransporte a las 63 localizaciones, Simoleones y 23 flags de expansión.
- **QoL y paridad móvil**: captura PNG directa, escala de interfaz accesible (100% / 112%), menú móvil con acceso a Expansiones y Vestuario CAS, soporte completo DualSense, controles táctiles, COI multi-hilo y espejo local en `saves/`.

---

## 3. Pruebas Automatizadas y Evidencia

- **Pruebas unitarias Vitest (`npx vitest run`) — 5/5 archivos, 15/15 pruebas PASSED**:
  - `src/lib/__tests__/bps.test.ts` (IEEE CRC32, opcodes BPS, detección de ROM incompatible)
  - `src/lib/__tests__/expansions.test.ts` (integridad del `manifest.json` v2.0, 30 IDs únicos `34..63`, cabecera real de `expanded-edition.bps`)
  - `src/lib/__tests__/sramInspector.test.ts` (detección de formato `.sav`/`.dsv` y ocupación)
  - `src/lib/__tests__/ndsHeader.test.ts` y `src/lib/__tests__/backup.test.ts`
- **Validación estática y geométrica (`toolkit/validate.py`)**: verifica dependencias, presupuestos exactos del motor, codificación española de `TextBank`, rango `u8` de props `type 2`, **0 solapamientos** entre puntos de entrada y cajas de puerta, y **0 bloqueos** de geometría sólida sobre entradas, puertas, triggers o NPCs en las 30 localizaciones nuevas.
- **Verificación interactiva en DeSmuME headless (`toolkit/emu/test_gameplay.py`) — 4/4 PASSED**:
  1. `saloon_arcade_roundtrip`: Bar de Mamá (`24`) → cruzar puerta nueva → Neón 88 (`39`) → cerrar bienvenida → salir por puerta sur → retorno orgánico a Bar (`24`) (`build/evidence/gameplay/roundtrip_1..4.png`).
  2. `arcade_cabinet_live_play`: caminar frente a *Space Gunner* (`prop 175`), insertar §1 (`§2.000 → §1.999`), entrar en vista arcade 3D, disparar con `B` y puntuar en vivo (`build/evidence/gameplay/arcade_2_live_play.png`).
  3. `residencial_housing_trigger`: caminar por Barrio Residencial (`52`) hasta el trigger `type 3` del Apartamento Mirador y disparar el aviso inmobiliario en pantalla (`build/evidence/gameplay/residencial_2_apt_trigger.png`).
  4. `omega_finale_quest_reward`: completar el desenlace en Complejo Omega (`63`) y verificar en RAM ARM9 `money == 3500` y `flag 12 == True` (`build/evidence/gameplay/omega_after_reward.png`).
- **Compilación de producción web (`npm run build`)**: `tsc -b && vite build` sin errores; hashes SHA-1 de `dist/patches/` verificados idénticos a `public/patches/`.

---

## 4. Repositorios Aprovechados y Licencias

- **[df4l/sims-2-ds-editor](https://github.com/df4l/sims-2-ds-editor)** (clonado localmente en `external/`, excluido de git por carecer de licencia explícita): usado como herramienta de compilación headless externa y referencia de formatos (`LocExt`, `ArcadeExt`, `Arm9Mod`, `NsbmdWriter`, `BspBuild`, `TextBank`, `Layout`, `LayScript`, `Bps`). No se redistribuye su código.
- **[liolu/sims-2-the-decomp](https://github.com/liolu/sims-2-the-decomp)**: verificado al **49,46 %** (4.389/5.063 funciones, 100 % datos, objetivo `ASJP` Europa) a fecha 9 de diciembre de 2026; empleado para verificar símbolos ARM9 (`0x02073b48..0x02073fdc`, `0x0211f9d4`) y structs de estado.
- **[Sim2Team/Sim2Research](https://github.com/Sim2Team/Sim2Research)**: revisado (cubre principalmente GBA y pinturas NDS); la persistencia SRAM de flags y propiedades NDS se validó desensamblando directamente `ASJP`.
- **Herramientas Python/CLI**: `ndspy`, `capstone`, `py-desmume`, `pillow` y Godot 4.7.2 console.

---

## 5. Limitaciones Verificadas y Hallazgos Técnicos

- **Límites del motor alcanzados al 100 % con seguridad**:
  - Localizaciones (`LocExt`): **30/30** (`IDs 34..63`, total 63 mapas). Solo `34..39` son comprables en el menú oficial de construcción (`SALE_MAX = 39`, bitset de 40 bits en SRAM); las viviendas propias (`53..55`) usan `npc_ask_money` + story flags persistentes.
  - Conversaciones: **39/39** (`IDs 217..255`, saltando `216 = 0xD8`). Mensajes: `25/230` (`26..255`).
  - Story flags (`[G]+0x4814..0x481F`): bitset exacto de 96 bits (3×`u32`, campo siguiente en `G+0x4820`); **23/23** flags verificados libres asignados.
  - Orbes coleccionables (`type 10`): **14/14** bits libres (`50..63`) asignados.
  - Props de layout `type 2`: campo `u8` (`0..255`); los props `256..326` no son colocables mediante `type 2` sin extensión ARM9.
- **Geometría de puertas (`type 4`)**: `size_x/y/z` son dimensiones totales (`half-size = v/2`). Las cajas invisibles (`object: 30`) se desplazan 4 unidades hacia el interior a lo largo de la normal de la puerta (`18×12`) para entrar limpiamente sin solaparse jamás con ningún punto de entrada (`entry`).
- **Tecla `A` en recreativas VM**: la UI del juego intercepta `A` para pulsar *Parar*, por lo que los 3 juegos restaurados usan `B` y la cruceta/stick.
- **Funcionalidades todavía experimentales / pendientes (Fase 3)**:
  - Ampliación nativa de arrays de Overlay 3 (`0x0214FC2C..0x0214FD50`) para añadir prendas inéditas dentro de la pantalla inicial nativa de *Crear un Sim* (actualmente resuelto en vivo mediante `WardrobeDrawer.tsx` sobre `G+0x47AC`).
  - Grid de colocación libre pieza a pieza en viviendas propias (*Villa Oasis* / *Apartamento Mirador*): requiere parchear `Room_SlotFromLocation` (`0x0211F9D4`, referenciada en `0x02073B30`, `0x02073F88`, `0x02073FB8`) y ampliar el buffer de muebles en SRAM.
  - Conducción libre de vehículos 3D: el motor carece de física de vehículos conducibles; se dispone de red de autobuses exprés y taller mecánico.
  - 60 FPS reales en NDS: la lógica y animaciones están acopladas a VBlank (~30 FPS en 3D); se conserva la velocidad auténtica sin acelerar el juego.

---

## 6. Instrucciones de Compilación y Pruebas

Requisitos locales para recompilar desde fuentes: copia legal de *The Sims 2 (Europe) (ASJP)* en `roms/`, Python 3.12 (`.venv`), Godot 4.7+ console y `df4l/sims-2-ds-editor` clonado en `external/sims-2-ds-editor`.

```powershell
# 1. Regenerar manifests declarativos de los 5 paquetes
.\.venv\Scripts\python toolkit\generate_packs.py

# 2. Validar presupuestos, referencias, codificación española y geometría anti-solapamiento
.\.venv\Scripts\python toolkit\validate.py

# 3. Compilar las 30 localizaciones 3D, 3 recreativas, textos, ROM local y parche BPS público
.\.venv\Scripts\python toolkit\build.py --boot-tests

# 4. Verificar pruebas de arranque (16+ mapas) y pruebas interactivas (puertas, recreativa, triggers, RAM)
.\.venv\Scripts\python toolkit\emu\verify_slice.py
.\.venv\Scripts\python toolkit\emu\test_gameplay.py

# 5. Probar y compilar la aplicación web
npx vitest run
npm run build
npm run dev
```

---

## 7. Próximas Acciones Concretas (Fase 3)

1. **Grid de decoración libre en viviendas propias**: aplazado. La prueba de ampliar las tablas ARM9 a 9 slots y 14 muebles por vivienda dejó la ROM sin imagen al arrancar; se retiró del parche publicado. La edición v2.0 anterior vuelve a arrancar y sus pruebas interactivas pasan. No reactivar hasta validar los límites reales del motor y probar un ROM frío en DeSmuME.
2. **Inyección de texturas personalizadas de ropa/pelo en `rom.bin` + Overlay 3**: añadir nuevas prendas y sombreros originales al catálogo nativo de *Crear un Sim* y exponerlos también en `WardrobeDrawer.tsx`.
3. **Remapeo de teclado personalizado y perfiles ultrapanorámicos** en `SettingsDrawer.tsx` + `emulator-frame.html`.
4. **Parches BPS modulares por paquete**: permitir activar/desactivar paquetes individuales generando o componiendo el parche desde un servidor local de desarrollo.

## 8. Siguiente trabajo acordado con el usuario (2026-12-11)

- Al usuario le gustan las novedades, pero considera raras algunas posiciones y quiere avanzar con cambios más sencillos y pulidos. Las 30 localizaciones añadidas usan escenas 3D procedurales y reutilizan props, modelos y NPCs originales; sus posiciones todavía requieren revisión visual en el emulador.
- La siguiente idea es una habitación del hotel que puedan alquilar los huéspedes y que genere ingresos. El usuario aclaró que quiere seguir la mecánica que ya existe en el juego original, no inventar un pago único o una renta diaria distinta.
- Se propuso como piloto reutilizar la **Suite Oasis Real (ID 34)**, ya existente y comprable en el Ayuntamiento. No añadir otra localización: el motor ya está en el límite de **63/63**.
- **No implementar todavía**: el usuario pidió explícitamente pausar el trabajo y documentar el contexto para retomarlo después. Antes de programar, investigar en el ROM/decompilado cómo funcionan exactamente el alquiler, los huéspedes y los ingresos del juego original; confirmar el flujo esperado y revisar las posiciones de la suite.
- Estado técnico para retomar: commit desplegado `52dc0d1`; BPS estable de Expanded Edition v2.0, tamaño `2.473.871`, SHA-1 `6155b22e5d4ff6e43b41eb2f0582798f7ddd3941`. Se retiraron las 44 ediciones experimentales de muebles porque dejaban la ROM en blanco al arrancar. La ROM estable volvió a mostrar imagen en DeSmuME; Vitest pasó `15/15`, y las cuatro verificaciones interactivas informaron `ok: true`.
