# The Sims 2 DS: Expanded Edition — Registro de Progreso

> **Rama de desarrollo:** `expanded-edition` (versión original estable preservada en el tag `stable-original` y rama `main`).
> **ROM base objetivo:** *The Sims 2 (Europe) (En,Fr,De,Es,It)* — código `ASJP` v0.0 (`SHA-1: 7148355a2006184a34446433f0b1cfe8f38cdf0a`).
> **Distribución legal:** El repositorio **no** incluye ROMs ni BIOS originales. Todas las modificaciones se distribuyen mediante un parche binario estándar **BPS** (`public/patches/expanded-edition.bps`, ~2,38 MB) que la aplicación web aplica localmente en el navegador sobre la copia legítima del usuario.

---

## 1. Resumen Ejecutivo (Estado Actual)

| Área | Estado | Evidencia / Verificación |
|---|---|---|
| Auditoría web & compilación de referencia | **Completado y probado** | `npm run build` + Vitest + tag `stable-original` |
| Arquitectura de paquetes de expansión (`expansions/`) | **Completado y probado** | 4 paquetes modulares declarativos + `toolkit/validate.py` + `toolkit/build.py` |
| Generador procedural 3D low-poly DS (`scene_builder.gd`) | **Completado y probado** | 16 texturas procedurales, iluminación por vértices, muros interiores single-sided anti-cámara + colisiones convexas `-col` |
| Ampliación masiva del mapa (+22 localizaciones 3D nuevas) | **Completado y probado en DeSmuME** | 22 localizaciones (IDs 34..55) + 5 hubs originales modificados (`Loc 2, 5, 9, 24, 27`); 12/12 pruebas DeSmuME con capturas |
| Restauración de las 3 recreativas descartadas (ARM9 VM) | **Completado y probado en DeSmuME** | Props `174` (*Aterrizaje Lunar*), `175` (*Pistolero Espacial*) y `176` (*Salto de Tronco*) jugables con pantallas activas en 3D |
| Sistema de vivienda propia e inmobiliaria | **Completado y probado en DeSmuME** | 3 viviendas adquiribles persistentes (*Villa Oasis*, *Apartamento Mirador*, *Búnker 42*) + Pack de Lujo en Boutique |
| Expansión hotelera (Menú oficial de Construcción) | **Completado y probado en DeSmuME** | 5 nuevas salas adquiribles en Ayuntamiento (IDs 34..38) + Ala VIP (2ª planta) + Spa en el Atrio + muebles por defecto mejorados |
| Contenido narrativo, trabajos y personajes restaurados | **Completado y probado** | +28 conversaciones en español (España), +18 mensajes, +90 cadenas, 20 flags persistentes, 14 orbes de habilidad nuevos (bits 50..63) |
| Parcheador BPS nativo en TypeScript (`src/lib/bps.ts`) | **Completado y probado** | Verificación CRC32 completa + tests Vitest + conmutador Expanded/Original + migración de SRAM original |
| Sims DS Expansion Toolkit en navegador (Modo Dev) | **Completado y probado** | Lectura/escritura de RAM ARM9 en vivo, teletransportador a 55 localizaciones, peluquería/vestuario CAS en vivo (`G+0x47AC`), flags y Simoleones |

---

## 2. Funcionalidades Completadas y Verificadas

### 2.1. Paquetes de Expansión Compilados (`expansions/`)

1. **`arcade-restored` — Salón Recreativo Neón 88 y Recreativas Restauradas**
   - Restaura las **3 máquinas recreativas inacabadas** del juego original (que en el cartucho original caían en *Space Armada*) compilando 3 videojuegos originales completos en la máquina virtual ARM9 (`ArcadeExt`):
     - **Prop 174 — *Aterrizaje Lunar*** (`games/lunar_lander.arcade`): propulsión con física de gravedad, combustible, indicador de velocidad segura, terreno lunar escalonado, niveles crecientes, récord persistente y efectos de sonido (`SFX_COPTER`, `SFX_CATCH`, `SFX_EXPLODE`).
     - **Prop 175 — *Pistolero Espacial*** (`games/space_gunner.arcade`): matamarcianos espacial con estrellas animadas, oleadas de OVNIs enemigos, disparo láser (`B`), proyectiles enemigos, vidas, oleadas y récord.
     - **Prop 176 — *Salto de Tronco*** (`games/log_jump.arcade`): arcade tipo *Frogger* sobre el río del oasis con 4 carriles de troncos móviles, dificultad escalable, 3 vidas y récord.
   - Modifica **El Bar de Mamá (`Loc 24`)** añadiendo el mueble jugable de *Aterrizaje Lunar* y una puerta oeste hacia el nuevo **Salón Recreativo Neón 88 (`Loc 39`)**, equipado con las 3 recreativas restauradas, 6 recreativas clásicas, Máquina de Baile, Zoltron, Estéreo XAM y el personaje restaurado **Jonny Melavo (NPC 7)** con la misión persistente del *Torneo Neón 88*.

2. **`strangetown-districts` — Nuevos Distritos de Las Rarezas (+11 localizaciones 3D)**
   - Modifica **Las Rarezas (`Loc 5`)** (3 nuevos accesos transitables + orbe extra) y **El Desierto (`Loc 9`)** (2 rutas nuevas hacia Oasis y Mina + orbe extra).
   - Añade **11 localizaciones 3D nuevas** con topología coherente:
     - **Avenida de las Rarezas (`Loc 41`)**: bulevar comercial exterior que conecta los nuevos servicios del pueblo.
     - **Taller y Gasolinera (`Loc 42`)**: trabajo mecánico jugable con **Pepe Pimienta** (450 $) y atajo a la Avenida.
     - **Parque y Estación de Autobuses (`Loc 43`)**: parque público + red de transporte rápido a la Avenida, al Oasis y al Cementerio; **Ninja Nocturno (NPC 49)**.
     - **Oasis de las Palmeras (`Loc 44`)**: oasis desértico con laguna, palmeras, **Tanque Reclutas (NPC 19)** y acceso a *Villa Oasis*.
     - **Mina Abandonada (`Loc 45`)**: galería subterránea con cristales y el prop descartado `BasementRock` (32) restaurado; conecta con *Sector 51*, *Cementerio* y *Búnker 42*.
     - **Laboratorio Sector 51 (`Loc 46`)**: base secreta alienígena con tanques biológicos, ordenador central y **Búrpel (NPC 32)** (trama de la conspiración del Sector 51).
     - **Restaurante El Cactus Dorado (`Loc 47`)**: cafetería retro con turno de camarero con **Futo Maki (NPC 47)** (400 $).
     - **Boutique Estilo Rareza (`Loc 48`)**: exposición de ropa y mobiliario con **Quelin Bernal (NPC 9)**, donde se adquiere el Pack de Decoración de Lujo para viviendas propias.
     - **Biblioteca y Clínica Municipal (`Loc 49`)**: biblioteca con archivos de Ratman y clínica vecinal junto a **Horus Menhoset IX (NPC 13)**.
     - **Comisaría del Alguacil (`Loc 50`)**: sede del **Alguacil (NPC 52)** y **Auda Sherif (NPC 3)**, investigación y recompensa del caso Sector 51 (800 $).
     - **Cementerio de Las Rarezas (`Loc 51`)**: cementerio nocturno con cripta, lápidas, **Vaquero Ceñudo (NPC 50)** y **Fantasma (NPC 55)** restaurados (misión Cazafantasmas: 600 $).

3. **`player-housing` — Sistema de Vivienda Propia e Inmobiliaria (+4 localizaciones 3D)**
   - **Barrio Residencial (`Loc 52`)**: agencia inmobiliaria con **Lútor Millonetis (NPC 10)**, **Manu el Honesto (NPC 21)** y **Bob el Crímenes (NPC 28)**.
   - **3 viviendas independientes adquiribles y persistentes en SRAM**:
     - **Villa Oasis (`Loc 53`)** — 600 $, accesible desde el Oasis; cama, nevera, sofá, ducha/retrete/lavabo funcionales + mejora de lujo (TV de plasma, ordenador, estéreo, estanque koi y visita de **Nieves Pesas**).
     - **Apartamento Mirador (`Loc 54`)** — 950 $, accesible desde el Barrio Residencial; mobiliario moderno + estudio con máquina de baile y cuadro al comprar el Pack de Lujo.
     - **Búnker Subterráneo 42 (`Loc 55`)** — 1.200 $, accesible desde la Mina Abandonada; incluye imprenta de dinero (`161`), Ratrueda (`53`), ordenador y comodidades completas.

4. **`hotel-expansion` — Expansión del Gran Hotel y Ala VIP (+6 localizaciones 3D)**
   - Modifica **Vestíbulo de la 2ª Planta (`Loc 27`)** (esquina SO libre → **Ala VIP del Hotel, `Loc 40`**) y **Atrio (`Loc 2`)** (esquina NE libre → **Spa y Clínica Bienestar, `Loc 38`**).
   - **5 nuevas instalaciones comprables directamente en el menú oficial de construcción del Ayuntamiento** (IDs `34..38`, persistentes en el bitset oficial de 40 bits):
     - **Suite Oasis Real (`Loc 34`, 1.200 $, +5 puntuación)**
     - **Suite Ciber-Futurista (`Loc 35`, 1.800 $, +6 puntuación)** con robot mayordomo **BAM-7000 (NPC 37)**
     - **Cafetería del Hotel (`Loc 36`, 900 $, +4 puntuación)** con contratación de personal (bono 500 $)
     - **Discoteca Club Plumbob (`Loc 37`, 2.200 $, +7 puntuación)** con **DJ Rock Ola (NPC 17)**, mezclador musical y fiesta VIP (700 $)
     - **Spa y Clínica Bienestar (`Loc 38`, 1.500 $, +5 puntuación)** con camas UVA, cintas, bañera de burbujas y **Nieves Pesas (NPC 11)**
   - Mejora también las camas iniciales por defecto del Ático (`Loc 20`) y Habitación de Lujo (`Loc 8`) en partidas nuevas.

### 2.2. Mejoras del Runtime Web (`src/` y `public/`)

- **Parcheo BPS local automático (`src/lib/bps.ts`, `src/lib/expansions.ts`)**: aplica `public/patches/expanded-edition.bps` en memoria sobre la ROM europea del usuario en ~150 ms, con validación CRC32 de origen, destino y parche.
- **Conmutador Expanded Edition / Original + Migración SRAM**: permite alternar entre la edición expandida y el juego original sin perder datos, e importar una partida SRAM original directamente a Expanded Edition con un clic.
- **Panel de Expanded Edition (`src/components/ExpansionDrawer.tsx`)**: estado del parche, paquetes activos, Atlas completo de Las Rarezas Expandidas, guía de viviendas y controles de recreativas.
- **Sims DS Expansion Toolkit en Modo Desarrollador (`src/components/DevToolkitDrawer.tsx`)**: oculto tras opción explícita en Ajustes; localiza automáticamente la RAM principal ARM9 en el heap WebAssembly de EmulatorJS para telemetría en vivo, teletransporte a las 55 localizaciones, **Peluquería y Vestuario CAS en vivo (`G+0x47AC`)**, ajuste de Simoleones y depuración de los 20 flags de expansión.
- **QoL adicionales**: botón de captura de pantalla PNG directa, escala de interfaz accesible (100% / 112%), conservación íntegra de soporte DualSense, controles táctiles móviles, COI multi-hilo y sincronización en disco local `saves/`.

---

## 3. Repositorios Aprovechados y Licencias

- **[df4l/sims-2-ds-editor](https://github.com/df4l/sims-2-ds-editor)** (clonado localmente en `external/`, excluido de git por carecer de licencia explícita): utilizado como herramienta de compilación externa y referencia de formatos (`LocExt`, `ArcadeExt`, `Arm9Mod`, `NsbmdWriter`, `BspBuild`, `TextBank`, `Layout`, `LayScript`, `Bps`). No se redistribuye su código en el repositorio del proyecto.
- **[liolu/sims-2-the-decomp](https://github.com/liolu/sims-2-the-decomp)**: verificado al **49,46 % de coincidencia binaria** (4.389/5.063 funciones, 100 % datos, objetivo `ASJP` Europa) a fecha 9 de diciembre de 2026; empleado para confirmar la arquitectura de `ASJP` y los structs de estado.
- **[Sim2Team/Sim2Research](https://github.com/Sim2Team/Sim2Research)**: revisado (cubre principalmente GBA y pinturas NDS); la persistencia SRAM de flags/ubicaciones en NDS se validó directamente desensamblando `TestStoryFlag`/`SetStoryFlag` y `Coll_IsOwned` sobre `ASJP`.
- **Herramientas Python/CLI**: `ndspy`, `capstone`, `py-desmume`, `pillow` y Godot 4.7.2 headless.

---

## 4. Limitaciones Verificadas y Hallazgos Técnicos

- **Límite de localizaciones (`LocExt`)**: IDs `34..63` (**30 ranuras**; actualmente usadas 22 → **8 libres** `56..63`). Solo los IDs `34..39` se pueden vender en el menú oficial de construcción porque la partida SRAM guarda 5 bytes (40 bits) del bitset de propiedades (`SALE_MAX = 39`).
  - *Solución aplicada para viviendas propias (IDs 53..55)*: puertas desbloqueables mediante `npc_ask_money` + story flags persistentes (`set_flag`/`if_flag`), lo que permite viviendas ilimitadas con persistencia 100 % nativa en SRAM.
- **Límite de conversaciones y mensajes**: IDs de conversación `217..255` (saltando `216 = 0xD8`, máximo 39 nuevas; usadas 28 → **11 libres**); mensajes `26..255` (máximo 230 nuevos; usados 18 → **212 libres**).
- **Flags de historia persistentes**: el bitset `[G]+0x4814` ocupa 3 palabras de 32 bits (`0..95`). Mediante escaneo completo de todos los scripts (659) y de todo el código ARM9 + 19 overlays (`toolkit/re/flagscan.py`), se verificaron **23 flags completamente libres** (usados 20 → **3 libres**).
- **Orbes coleccionables (`type 10`)**: bits `0..49` usados por el juego base; los **14 bits libres `50..63`** se han asignado por completo a nuevos orbes repartidos por los distritos expandidos.
- **Tecla A en recreativas VM**: el motor de UI de *Los Sims 2* intercepta `A` para pulsar *Parar*, por lo que los 3 juegos restaurados utilizan `B` y la cruceta/stick.
- **Cámara en interiores 3D**: la cámara de seguimiento de NDS se sitúa ~30 unidades detrás del Sim; los muros perimetrales generados con `S2XSceneBuilder` son planos single-sided orientados hacia dentro + colisiones convexas `-col` externas, reproduciendo la técnica del motor original para que nunca tapen la vista.
- **Funcionalidades todavía experimentales / pendientes**:
  - Ampliación del catálogo de peinados/ropa dentro de la pantalla nativa de *Crear un Sim* (Overlay 3, tablas en `0x0214F884..0x0214FD3C`): actualmente implementada como *Peluquería y Vestuario en vivo* desde el Expansion Toolkit sobre `G+0x47AC`, pendiente de parchear los arrays de Overlay 3 para añadir nuevas mallas/texturas al menú inicial.
  - Conducción libre de vehículos 3D: el motor no dispone de físicas de vehículos conducibles; se ha implementado transporte rápido por red de autobuses y taller mecánico con coches de escenario.
  - 60 FPS reales en NDS: el motor del juego acopla su bucle de lógica y animaciones a los ticks de VBlank (~30 FPS en 3D); se conserva la cadencia correcta sin acelerar artificialmente el juego, ofreciendo opción 2x turbo y rendimiento fluido en WASM.

---

## 5. Instrucciones de Compilación y Pruebas

### Recompilar todas las expansiones y el parche BPS
Requisitos locales: copia legal de *The Sims 2 (Europe) (ASJP)* en `roms/`, Python 3.12 (`.venv`), Godot 4.7+ console y el repositorio `sims-2-ds-editor` en `external/sims-2-ds-editor`.

```powershell
# 1. (Opcional) Regenerar manifests desde el generador Python
.\.venv\Scripts\python toolkit\generate_packs.py

# 2. Validar referencias, presupuestos, flags y codificación española
.\.venv\Scripts\python toolkit\validate.py

# 3. Compilar las 22 localizaciones 3D, 3 recreativas, textos, ROM local y parche BPS público
.\.venv\Scripts\python toolkit\build.py --boot-tests

# 4. Verificar automáticamente en DeSmuME headless (genera capturas en build/evidence/verify/)
.\.venv\Scripts\python toolkit\emu\verify_slice.py
```

### Compilar y probar la aplicación web
```powershell
npm run test      # Pruebas unitarias Vitest (cabecera NDS, backups, parcheador BPS)
npm run build     # Verificación TypeScript + bundle de producción en dist/
npm run dev       # Servidor de desarrollo local con sincronización roms/ y saves/
```

---

## 6. Próximas Acciones Concretas (Fase 2)

1. **Ampliación nativa de Overlay 3 (Crear un Sim)**: decodificar la tabla completa de prendas en `0x0214FC2C..0x0214FD50` para añadir prendas y peinados inéditos seleccionables directamente desde el menú CAS y espejos/cómodas.
2. **Grid de decoración libre en viviendas propias**: investigar la extensión de la tabla `0x0211F9D4` (actualmente 6 habitaciones de hotel) y `Room_GridEntryFromSlot` para dotar a *Villa Oasis* y *Apartamento Mirador* de modo compra/colocación libre pieza a pieza como las habitaciones del hotel.
3. **Rutinas horarias ampliadas y clima dinámico**: aprovechar `if_time` y `set_weather` en los nuevos distritos para diferenciar actividades diurnas/nocturnas en la Avenida, el Cementerio y el Club Plumbob.
4. **Nuevas localizaciones en los 8 huecos restantes (`56..63`)**: Hospital completo, Mercado nocturno, Azotea VIP del Hotel, Ruinas del Desierto y Estación de Radio de Las Rarezas.
5. **Parches BPS modulares por paquete**: emitir parches combinables o un compilador ligero en servidor local para activar/desactivar paquetes individuales desde la UI web.
