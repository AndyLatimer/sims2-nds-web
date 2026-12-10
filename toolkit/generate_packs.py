"""Generates the declarative expansion pack manifests under expansions/.

Produces 5 clean, modular, human-editable expansion packs:
  1. arcade-restored      - 3 restored playable arcade games + Neon 88 Arcade + Saloon mod
  2. strangetown-districts - 11 new town/commercial/desert/underground locations + Town/Desert mods
  3. player-housing       - Real Estate Agency + 3 buyable & upgradable independent houses
  4. hotel-expansion      - 5 sellable hotel wings (Construction Menu) + VIP Corridor + Hotel mods
  5. stories-and-jobs     - Cross-district quests, hotel furniture upgrades & Ratman/Alien lore

Every pack is standalone JSON that can be inspected, edited, toggled, and recompiled by toolkit/build.py.
"""
from __future__ import annotations

import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
EXP = ROOT / "expansions"


def door_pair(x: int, z: int, dest, entry: int, obj: int, angle: int, y: int = 0) -> list[dict]:
    """Create both the 3D door model and an axis-aligned inward-protruding walk-in trigger box.

    Size fields in layout type 4 are FULL extents (half-size = size/2), so offsetting 4 units
    along the door's facing normal with depth=12 covers [wall-10, wall+2]: easy to walk into
    before bumping the door mesh, while staying cleanly clear of entry points 12+ units inside.
    """
    a = angle % 360
    if a == 0:  # North wall, facing South (+z)
        ix, iz, sx, sz = x, z + 4, 18, 12
    elif a == 180:  # South wall, facing North (-z)
        ix, iz, sx, sz = x, z - 4, 18, 12
    elif a == 90:  # West wall, facing East (+x)
        ix, iz, sx, sz = x + 4, z, 12, 18
    elif a == 270:  # East wall, facing West (-x)
        ix, iz, sx, sz = x - 4, z, 12, 18
    else:
        ix, iz, sx, sz = x, z, 16, 16
    return [
        {"type": 4, "x": x, "y": y, "z": z, "fields": {"angle_deg": angle, "dest": dest, "entry": entry, "object": obj, "size_x": 16, "size_y": 6, "size_z": 16}},
        {"type": 4, "x": ix, "y": y, "z": iz, "fields": {"angle_deg": 0, "dest": dest, "entry": entry, "object": 30, "size_x": sx, "size_y": 8, "size_z": sz}},
    ]


def npc_item(x: int, z: int, npc_id: int, angle: int = 0, y: int = 1) -> dict:
    return {"type": 1, "x": x, "y": y, "z": z, "fields": {"angle_deg": angle, "npc": npc_id}}


def prop_item(x: int, z: int, prop_id: int, angle: int = 0, y: int = 1) -> dict:
    return {"type": 2, "x": x, "y": y, "z": z, "fields": {"angle_deg": angle, "prop": prop_id}}


def light_item(x: int, y: int, z: int, r: int = 30, g: int = 28, b: int = 26, radius: int = 55) -> dict:
    return {"type": 5, "x": x, "y": y, "z": z, "fields": {"radius": radius, "r": r, "g": g, "b": b}}


def orb_item(x: int, z: int, prop_id: int, bit_sym: str, y: int = 2) -> dict:
    # prop_id: 71 Creativity, 72 Business, 73 Body, 74 Charisma, 75 Mechanical
    return {"type": 10, "x": x, "y": y, "z": z, "fields": {"prop": prop_id, "hour_slot": 0, "value": 0, "collect_bit": f"@bit:{bit_sym}"}}


def trig_item(x: int, z: int, script: int, sx: int = 16, sz: int = 12, repeat: int = 1, y: int = 1) -> dict:
    return {"type": 3, "x": x, "y": y, "z": z, "fields": {"size_x": sx, "size_y": 8, "size_z": sz, "repeat": repeat, "group": 1, "script": script}}


def write_manifest(pack_id: str, data: dict) -> None:
    d = EXP / pack_id
    d.mkdir(parents=True, exist_ok=True)
    (d / "manifest.json").write_text(json.dumps(data, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"wrote expansions/{pack_id}/manifest.json")


# ---------------------------------------------------------------------------
# 1. Update arcade-restored (face restored cabinets 180 deg toward player!)
# ---------------------------------------------------------------------------
def update_arcade_pack() -> None:
    mf = EXP / "arcade-restored" / "manifest.json"
    data = json.loads(mf.read_text(encoding="utf-8"))
    items = data["new_locations"][0]["layout"]["blocks"][0]["groups"][0]
    for it in items:
        if it["type"] == 2 and it["fields"]["prop"] in (174, 175, 176):
            it["fields"]["angle_deg"] = 180
        # Upgrade Neon 88's south exit door trigger cleanly (clear of entry 0 at z=34!)
        if it["type"] == 4 and it["fields"].get("dest") == 24:
            if it["fields"].get("object") == 30:
                it["x"], it["y"], it["z"] = 0, 0, 42
                it["fields"].update({"size_x": 18, "size_y": 8, "size_z": 12})
            else:
                it["x"], it["y"], it["z"] = 0, 0, 46
                it["fields"].update({"size_x": 16, "size_y": 6, "size_z": 16})
    # Add text_override for Create-a-Sim & Load menu subtitle polish too
    data["text_overrides"]["6"] = {"es": "Crear un Sim (Expanded)", "en": "Create-a-Sim (Expanded)"}
    # Place Lunar Lander cabinet at (38, 1, 20) facing South (screen visible, zero camera blocking!)
    # and keep Saloon's West door trigger generously protruding into the room.
    data["patch_locations"] = [
        {
            "location": 24,
            "add_items": [
                {"block": 0, "group": 0, "type": 2, "x": 38, "y": 1, "z": 20, "fields": {"angle_deg": 180, "prop": 174}},
                {"block": 0, "group": 0, "type": 4, "x": -44, "y": 0, "z": 20, "fields": {"angle_deg": 90, "dest": "@loc:neon_arcade", "entry": 0, "object": 1, "size_x": 16, "size_y": 6, "size_z": 16}},
                {"block": 0, "group": 0, "type": 4, "x": -39, "y": 0, "z": 20, "fields": {"angle_deg": 0, "dest": "@loc:neon_arcade", "entry": 0, "object": 30, "size_x": 14, "size_y": 8, "size_z": 18}},
            ],
        }
    ]
    write_manifest("arcade-restored", data)


# ---------------------------------------------------------------------------
# 2. Pack: strangetown-districts (11 brand-new town, commercial & desert locs)
# ---------------------------------------------------------------------------
def build_districts_pack() -> None:
    pack = {
        "id": "strangetown-districts",
        "name": "Strangetown Expanded Districts",
        "name_es": "Nuevos Distritos de Las Rarezas",
        "version": "1.0.0",
        "category": "world",
        "enabled_by_default": true_val(),
        "dependencies": ["arcade-restored"],
        "description_es": "Expande enormemente el mapa de Las Rarezas con 11 localizaciones 3D originales conectadas coherentemente al pueblo y al desierto: Avenida Comercial, Taller Mecánico, Parque y Estación de Autobuses, Restaurante, Boutique, Biblioteca y Clínica, Comisaría, Oasis del Desierto, Mina Abandonada, Laboratorio Sector 51 y Cementerio.",
        "highlights_es": [
            "11 nuevas localizaciones 3D con geometría original, texturas y colisiones BSP",
            "Red de Autobuses exprés en el Parque para viajar entre distritos",
            "Nuevos trabajos jugables: Mecánico, Camarero/Repartidor, Investigador y Cazafantasmas",
            "Conspiración del Sector 51 con alienígenas restaurados y 9 nuevos orbes de habilidad"
        ],
        "flags": [
            "avenida_welcome",
            "taller_job_done",
            "cafe_job_done",
            "ghost_hunt_done",
            "sector51_clue",
            "sector51_solved"
        ],
        "collect_bits": [
            "orb_town_plaza",
            "orb_desert_ridge",
            "orb_avenida",
            "orb_taller",
            "orb_parque",
            "orb_oasis",
            "orb_mina",
            "orb_sector51",
            "orb_cementerio"
        ],
        "messages": {
            "avenida_welcome": {
                "t1": {"es": "¡Bienvenido a la Avenida de las Rarezas! Desde aquí puedes visitar el Restaurante El Cactus Dorado, la Boutique Estilo Rareza, la Biblioteca y Clínica, la Comisaría y el Barrio Residencial.", "en": "Welcome to Strangetown Avenue! Visit the Golden Cactus Diner, Style Boutique, Library & Clinic, Police HQ, and Residential District."}
            },
            "taller_reward": {
                "t1": {"es": "¡Trabajo mecánico completado! Jebediah y Pepe Pimienta te pagan 450 $ por calibrar el turbo del coche del desierto.", "en": "Mechanic job complete! You earned $450 tuning the desert turbo."}
            },
            "cafe_reward": {
                "t1": {"es": "¡Turno en El Cactus Dorado completado! Futo Maki te entrega 400 $ de salario y propinas de los clientes.", "en": "Diner shift complete! Futo Maki pays you $400 in wages and tips."}
            },
            "ghost_reward": {
                "t1": {"es": "¡Misterio paranormal resuelto! El Vaquero Ceñudo te recompensa con 600 $ por apaciguar al fantasma del cementerio.", "en": "Paranormal mystery solved! The Grim Cowboy rewards you with $600."}
            },
            "sector51_reward": {
                "t1": {"es": "¡Conspiración del Sector 51 destapada! El Alguacil te nombra Investigador Honorario y te concede 800 $ de recompensa municipal.", "en": "Sector 51 conspiracy uncovered! The Sheriff grants you an $800 reward."}
            },
            "bus_welcome": {
                "t1": {"es": "Estación de Autobuses y Parque El Cactus Feliz: cruza cualquiera de las marquesinas para viajar al instante al Oasis del Desierto, a la Avenida Comercial o de vuelta a la Plaza.", "en": "Happy Cactus Park & Bus Depot: walk through any bus bay to fast-travel to the Desert Oasis, Commercial Avenue, or Town Square."}
            }
        },
        "conversations": {
            "taller_intro": [
                {"speaker": 16, "text": {"es": "¡Buenas, colega! Soy Pepe Pimienta. Jebediah me ha dejado al cargo del taller mientras arregla ese cacharro de la plaza.", "en": "Hey pal! Pepper Pete here. Jebediah left me running the garage."}},
                {"speaker": 16, "text": {"es": "Necesito piezas de repuesto para un motor marciano que me trajo un cliente misterioso. Si pones 50 $ para bujías y aceite, repartimos la factura: ¡te llevas 450 $!", "en": "I need parts for a weird desert engine. Pitch in $50 for spark plugs and we split the bill: you get $450!"}},
                {"speaker": 16, "text": {"es": "Ah, y por el portón del fondo puedes coger nuestro atajo de servicio hacia la Avenida Comercial.", "en": "And through the back gate you can take our service shortcut to the Avenue."}}
            ],
            "taller_done": [
                {"speaker": 16, "text": {"es": "¡Menudo sonido tiene este motor ahora! Toma tus 450 $. ¡Cuando necesites transporte o curro de mecánico, ya sabes dónde encontrarnos!", "en": "That engine purrs now! Here's your $450!"}}
            ],
            "cafe_intro": [
                {"speaker": 47, "text": {"es": "¡Bienvenido al Restaurante y Cafetería El Cactus Dorado! Hoy tenemos tortitas de nopal, café radiactivo y sushi del desierto.", "en": "Welcome to the Golden Cactus Diner & Cafe!"}},
                {"speaker": 47, "text": {"es": "Estoy desbordado con los pedidos del hotel y la oficina. Si adelantas 40 $ en ingredientes frescos y cubres este turno, te pago 400 $ al contado.", "en": "I'm swamped with orders! Cover $40 in fresh ingredients and help this shift and I'll pay you $400 cash."}}
            ],
            "cafe_done": [
                {"speaker": 47, "text": {"es": "¡Servicio impecable! Los clientes han dejado unas propinas fantásticas. Aquí tienes tus 400 $.", "en": "Flawless service! Here is your $400."}}
            ],
            "comisaria_intro": [
                {"speaker": 52, "text": {"es": "Alto ahí, ciudadano. En esta comisaría estamos investigando luces verdes que salen de la Mina Abandonada al oeste del desierto.", "en": "Hold it, citizen. We are investigating green lights coming from the Abandoned Mine in the west desert."}},
                {"speaker": 52, "text": {"es": "Sospechamos que existe un laboratorio clandestino llamado Sector 51. Si investigas la mina y traes pruebas de lo que traman allí, el Ayuntamiento paga 800 $.", "en": "We suspect a clandestine lab called Sector 51. Investigate the mine and bring proof for an $800 bounty."}}
            ],
            "comisaria_solved": [
                {"speaker": 52, "text": {"es": "¡Increíble! Así que Búrpel estaba robando electricidad del hotel para cargar sus platillos volantes en el Sector 51...", "en": "Incredible! So Burple was siphoning hotel power in Sector 51..."}},
                {"speaker": 52, "text": {"es": "Excelente trabajo de investigación. Aquí tienes tu recompensa de 800 $ y el expediente queda cerrado... de momento.", "en": "Outstanding detective work. Here is your $800 reward!"}}
            ],
            "comisaria_after": [
                {"speaker": 52, "text": {"es": "Todo tranquilo en la Comisaría de Las Rarezas gracias a ti, investigador. Aunque Auda sigue mirando los archivos de Ratman...", "en": "All quiet at Police HQ thanks to you, detective."}}
            ],
            "burpel_lab": [
                {"speaker": 32, "text": {"es": "¡Zzzap! ¡Humano detectado en el Sector 51! Soy Búrpel, técnico jefe de baterías galácticas del Emperador Xizzle.", "en": "Zzzap! Human detected in Sector 51! I am Burple, chief galactic battery tech."}},
                {"speaker": 32, "text": {"es": "Vale, vale, lo confieso: estamos desviando voltios de la Mina Abandonada para calentar nuestras sopas cósmicas. ¡No se lo digas al Alguacil... o espera, ya tienes pruebas!", "en": "Okay, I confess: we've been siphoning volts from the Abandoned Mine. Don't tell the Sheriff!"}},
                {"speaker": 32, "text": {"es": "¡Vuelve a la Comisaría en la Avenida de las Rarezas si quieres cobrar la recompensa, terrícola!", "en": "Report back to Police HQ on Strangetown Avenue to claim your bounty, earthling!"}}
            ],
            "ghost_intro": [
                {"speaker": 50, "text": {"es": "Buenas noches, forastero. Soy el Vaquero Ceñudo. En este cementerio el fantasma local no deja dormir ni a las plantas rodantes.", "en": "Good evening, stranger. Grim Cowboy here. The local ghost won't let anyone rest."}},
                {"speaker": 50, "text": {"es": "Si colaboras con 75 $ para incienso ectoplásmico y te enfrentas al misterio conmigo, los vecinos reunieron 600 $ de recompensa para un cazafantasmas valiente.", "en": "Pitch in $75 for ectoplasmic incense and help me calm the spirit for a $600 Ghost Hunter reward."}}
            ],
            "ghost_done": [
                {"speaker": 55, "text": {"es": "¡Búuuu! ¡Por fin alguien con modales en este cementerio! Sólo quería que alguien escuchara mis chistes de ultratumba.", "en": "Boooo! Finally someone polite in this graveyard!"}},
                {"speaker": 50, "text": {"es": "Trabajo limpio, cazafantasmas. Aquí tienes tus 600 $ bien ganados.", "en": "Clean job, ghost hunter. Here's your $600."}}
            ],
            "biblio_horus": [
                {"speaker": 13, "text": {"es": "Silencio en la Biblioteca Municipal, mortal. Estoy catalogando los papiros secretos de Las Rarezas... y unos planos antiguos del Búnker 42 bajo la Mina Abandonada.", "en": "Silence in the Municipal Library, mortal. I am cataloging secret blueprints of Bunker 42 beneath the Abandoned Mine."}},
                {"speaker": 13, "text": {"es": "Según estos documentos, Ratman construyó un refugio subterráneo completo cerca de la mina. Lútor Millonetis vende las llaves en el Barrio Residencial.", "en": "According to these scrolls, Ratman built a secret shelter near the mine. Luthor Bigbucks sells the keys in the Residential District."}}
            ],
            "boutique_talk": [
                {"speaker": 9, "text": {"es": "¡Hola, tesoro! Soy Quelin Bernal y esta es la Boutique y Tienda de Muebles Estilo Rareza.", "en": "Hi darling! Kayleigh Wintercrest here, welcome to Style Boutique & Furniture."}},
                {"speaker": 9, "text": {"es": "Aquí exponemos nuestras mejores camas modernas, sofás, cómodas y espejos de vanidad. ¡Cuando compres tu propia casa en la Inmobiliaria, pásate a decorarla con estilo!", "en": "We showcase our finest beds, couches, dressers and vanity mirrors. Once you own a house, come upgrade its decor!"}}
            ],
            "oasis_tanque": [
                {"speaker": 19, "text": {"es": "¡Firmes! Soy Tanque Reclutas. Este Oasis de las Palmeras es el secreto mejor guardado del desierto de Las Rarezas.", "en": "Ten-hut! Tank Grunt here. Palm Oasis is the best-kept secret of the Strangetown desert."}},
                {"speaker": 19, "text": {"es": "Justo al fondo tienes la parcela de Villa Oasis. Si hablas con Lútor Millonetis en el Barrio Residencial podrás comprarla y convertirla en tu propia casa.", "en": "Right ahead is Villa Oasis. Talk to Luthor Bigbucks in the Residential District to buy it as your own home!"}}
            ],
            "parque_ninja": [
                {"speaker": 49, "text": {"es": "Psst... Soy el Ninja Nocturno. Desde esta Estación de Autobuses puedes desplazarte en segundos a la Avenida Comercial, al Oasis o a la Plaza del Pueblo.", "en": "Psst... Nite Ninja here. Use this Bus Depot to travel in seconds across Strangetown."}},
                {"speaker": 49, "text": {"es": "Y si buscas tesoros, hemos escondido 14 orbes de habilidad nuevos por todos los distritos expandidos. ¡Que empiece la búsqueda!", "en": "14 brand-new Skill Orbs are hidden across the expanded districts. Happy hunting!"}}
            ]
        },
        "new_locations": [
            # LOC: Avenida de las Rarezas (Main Commercial & Residential Hub)
            {
                "id": "avenida_rarezas",
                "name": {"es": "Avenida de las Rarezas", "en": "Strangetown Avenue"},
                "template": 24, "alias": 5, "price": 0, "score": 0,
                "scene": {
                    "name": "AvenidaRarezas", "floor_y": 0.0, "size": [150, 34, 130], "open_sky": True,
                    "sun": [0.5, 0.85, 0.3], "ambient": 0.65,
                    "floor": {"tex": "asphalt", "c1": "#585660", "c2": "#46444e", "c3": "#f2cc48", "uv": [6, 5]},
                    "walls": {"tex": "stucco", "c1": "#dfbe94", "c2": "#cca476", "c3": "#9e764c", "trim_color": "#b48252", "uv": [8, 2]},
                    "parts": [
                        {"shape": "box", "name": "SidewalkN", "pos": [0, 0.4, -52], "size": [146, 0.8, 22], "tex": "tile", "c1": "#d6ccb8", "c2": "#c4b8a0", "c3": "#988c78", "uv": [10, 2], "tag": "nocol"},
                        {"shape": "box", "name": "SidewalkS", "pos": [0, 0.4, 52], "size": [146, 0.8, 22], "tex": "tile", "c1": "#d6ccb8", "c2": "#c4b8a0", "c3": "#988c78", "uv": [10, 2], "tag": "nocol"},
                        {"shape": "box", "name": "DinerAwning", "pos": [-46, 15, -62], "size": [34, 3, 7], "tex": "stripes", "c1": "#e83838", "c2": "#fff6e0", "c3": "#b82020", "uv": [4, 1], "tag": "nocol"},
                        {"shape": "box", "name": "BoutiqueAwning", "pos": [0, 15, -62], "size": [34, 3, 7], "tex": "stripes", "c1": "#e048a8", "c2": "#ffe8f8", "c3": "#982070", "uv": [4, 1], "tag": "nocol"},
                        {"shape": "box", "name": "PoliceAwning", "pos": [46, 15, -62], "size": [34, 3, 7], "tex": "stripes", "c1": "#2858c8", "c2": "#dceaff", "c3": "#183480", "uv": [4, 1], "tag": "nocol"},
                        {"shape": "box", "name": "MedianPark", "pos": [0, 1.0, 4], "size": [32, 2.0, 14], "tex": "grass", "c1": "#58a848", "c2": "#408834", "c3": "#78c858", "uv": [3, 2]},
                        {"shape": "cyl", "name": "PalmTrunk1", "pos": [-10, 10, 4], "r": 1.3, "h": 18, "tex": "wood", "c1": "#8e6238", "c2": "#744c28", "c3": "#583818", "tag": "nocol"},
                        {"shape": "prism", "name": "PalmCrown1", "pos": [-10, 20, 4], "size": [11, 5, 11], "tex": "grass", "c1": "#3aa042", "c2": "#28782e", "c3": "#60c450", "tag": "nocol"},
                        {"shape": "cyl", "name": "PalmTrunk2", "pos": [10, 10, 4], "r": 1.3, "h": 18, "tex": "wood", "c1": "#8e6238", "c2": "#744c28", "c3": "#583818", "tag": "nocol"},
                        {"shape": "prism", "name": "PalmCrown2", "pos": [10, 20, 4], "size": [11, 5, 11], "tex": "grass", "c1": "#3aa042", "c2": "#28782e", "c3": "#60c450", "tag": "nocol"}
                    ]
                },
                "layout": {
                    "entries": [
                        [0, 0, 1, 46, 180],
                        [1, -46, 1, -44, 0],
                        [2, 0, 1, -44, 0],
                        [3, 46, 1, -44, 0],
                        [4, -56, 1, 14, 90],
                        [5, 56, 1, 14, -90],
                        [6, -56, 1, -26, 90],
                        [7, 56, 1, -26, -90]
                    ],
                    "blocks": [
                        {
                            "groups": [[
                                *door_pair(0, 62, 5, 1, 21, 180),
                                *door_pair(-46, -62, "@loc:restaurante_cactus", 0, 19, 0),
                                *door_pair(0, -62, "@loc:boutique_estilo", 0, 21, 0),
                                *door_pair(46, -62, "@loc:comisaria_alguacil", 0, 11, 0),
                                *door_pair(-72, 14, "@loc:biblioteca_clinica", 0, 2, 90),
                                *door_pair(72, 14, "@loc:barrio_residencial", 0, 9, -90),
                                *door_pair(-72, -26, "@loc:hospital_rarezas", 0, 8, 90),
                                *door_pair(72, -26, "@loc:supermercado_mercado", 0, 21, -90),
                                prop_item(-28, 30, 56, 180),
                                prop_item(28, 30, 56, 180),
                                prop_item(-56, -20, 55, 90),
                                prop_item(54, -20, 41, -90),
                                orb_item(0, 18, 72, "orb_avenida"),
                                light_item(0, 26, 0, 31, 30, 27, 80),
                                light_item(-46, 20, -48, 31, 25, 22, 42),
                                light_item(46, 20, -48, 22, 26, 31, 42)
                            ]],
                            "scripts": ["script 1\n  nop_0b()"]
                        },
                        {
                            "groups": [[]],
                            "scripts": [
                                "script 1\n  if_flag(flag=@flag:avenida_welcome, group=1, script=0, else_group=1, else_script=2)",
                                "script 2\n  player_control(enable=0)\n  message(msg=@msg:avenida_welcome, script=3, queued=1)",
                                "script 3\n  set_flag(flag=@flag:avenida_welcome, value=1)\n  player_control(enable=1)"
                            ]
                        }
                    ]
                }
            },
            # LOC: Taller y Gasolinera de Jebediah
            {
                "id": "taller_jebediah",
                "name": {"es": "Taller y Gasolinera", "en": "Mechanic & Gas Station"},
                "template": 28, "alias": 28, "price": 0, "score": 0,
                "scene": {
                    "name": "TallerJebediah", "floor_y": 0.0, "size": [104, 28, 92],
                    "sun": [0.4, 0.85, 0.3], "ambient": 0.58,
                    "floor": {"tex": "asphalt", "c1": "#48484c", "c2": "#38383c", "c3": "#d8a028", "uv": [5, 5]},
                    "walls": {"tex": "brick", "c1": "#9e543c", "c2": "#84422c", "c3": "#583428", "trim_color": "#e0a020", "uv": [6, 2]},
                    "ceiling": {"tex": "metal", "c1": "#404448", "c2": "#303438", "c3": "#202428", "uv": [5, 4]},
                    "parts": [
                        {"shape": "box", "name": "GasPump1", "pos": [-34, 5, -24], "size": [6, 10, 6], "tex": "metal", "c1": "#e03828", "c2": "#c02018", "c3": "#f8f0d8"},
                        {"shape": "box", "name": "GasPump2", "pos": [-20, 5, -24], "size": [6, 10, 6], "tex": "metal", "c1": "#2880d8", "c2": "#1860a8", "c3": "#f8f0d8"},
                        {"shape": "box", "name": "WorkBench", "pos": [26, 4, -36], "size": [32, 8, 10], "tex": "wood", "c1": "#8e6238", "c2": "#744c28", "c3": "#483018", "uv": [3, 1]},
                        {"shape": "box", "name": "ToolSign", "pos": [26, 16, -45.5], "size": [28, 7, 1], "tex": "stripes", "c1": "#f0c020", "c2": "#282828", "c3": "#e03828", "tag": "nocol"}
                    ]
                },
                "layout": {
                    "entries": [[0, 0, 1, 34, 180]],
                    "blocks": [
                        {
                            "groups": [[
                                *door_pair(0, 44, 5, 5, 24, 180),
                                *door_pair(48, 0, "@loc:avenida_rarezas", 0, 26, -90),
                                npc_item(20, -18, 16, 0),
                                prop_item(-16, 4, 41, 90),
                                prop_item(24, 10, 43, 0),
                                prop_item(-36, 16, 24, 90),
                                prop_item(40, -28, 105, -90),
                                orb_item(-40, -34, 75, "orb_taller"),
                                light_item(0, 22, 0, 31, 28, 22, 60)
                            ]],
                            "scripts": ["script 1\n  nop_0b()"]
                        },
                        {
                            "groups": [[]],
                            "scripts": [
                                "script 1\n  if_flag(flag=@flag:taller_job_done, group=1, script=4, else_group=1, else_script=2)",
                                "script 2\n  npc_set_talk(npc=16, conv=@conv:taller_intro, b2=88, b3=0, flag=0)\n  npc_ask_money(amount=50, npc=16, script=3)",
                                "script 3\n  set_flag(flag=@flag:taller_job_done, value=1)\n  money_add(amount=450)\n  npc_set_talk(npc=16, conv=@conv:taller_done, b2=88, b3=0, flag=0)\n  conversation(conv=@conv:taller_done, group=1, script=5)",
                                "script 4\n  npc_set_talk(npc=16, conv=@conv:taller_done, b2=88, b3=0, flag=0)",
                                "script 5\n  message(msg=@msg:taller_reward, script=0, queued=1)"
                            ]
                        }
                    ]
                }
            },
            # LOC: Parque Público "El Cactus Feliz" y Estación de Autobuses (Fast Travel Hub!)
            {
                "id": "parque_autobuses",
                "name": {"es": "Parque y Estación de Bus", "en": "Park & Bus Depot"},
                "template": 24, "alias": 5, "price": 0, "score": 0,
                "scene": {
                    "name": "ParqueAutobuses", "floor_y": 0.0, "size": [124, 30, 112], "open_sky": True,
                    "sun": [0.5, 0.9, 0.3], "ambient": 0.68,
                    "floor": {"tex": "grass", "c1": "#54a844", "c2": "#3c8830", "c3": "#74c854", "uv": [8, 7]},
                    "walls": {"tex": "brick", "c1": "#c49c6e", "c2": "#b08858", "c3": "#785a38", "trim_color": "#589040", "uv": [8, 2]},
                    "parts": [
                        {"shape": "box", "name": "StonePath", "pos": [0, 0.25, 0], "size": [24, 0.5, 106], "tex": "tile", "c1": "#dcd0b8", "c2": "#c8bca4", "c3": "#9c9078", "uv": [2, 8], "tag": "nocol"},
                        {"shape": "box", "name": "CrossPath", "pos": [0, 0.25, -16], "size": [118, 0.5, 22], "tex": "tile", "c1": "#dcd0b8", "c2": "#c8bca4", "c3": "#9c9078", "uv": [8, 2], "tag": "nocol"},
                        {"shape": "box", "name": "BusShelterN", "pos": [0, 12, -46], "size": [48, 2, 12], "tex": "metal", "c1": "#2890d8", "c2": "#1868a8", "c3": "#f8e048", "tag": "nocol"},
                        {"shape": "box", "name": "FountainBase", "pos": [0, 1.5, 10], "size": [16, 3, 16], "tex": "water", "c1": "#28b8e8", "c2": "#1888c8", "c3": "#b8f4ff", "uv": [2, 2]},
                        {"shape": "cyl", "name": "TreeTrunk1", "pos": [-38, 9, 20], "r": 1.8, "h": 18, "tex": "wood", "c1": "#7e522c", "c2": "#644020", "c3": "#482e14", "tag": "nocol"},
                        {"shape": "prism", "name": "TreeTop1", "pos": [-38, 20, 20], "size": [14, 9, 14], "tex": "grass", "c1": "#2c9838", "c2": "#1e7428", "c3": "#58c458", "tag": "nocol"},
                        {"shape": "cyl", "name": "TreeTrunk2", "pos": [38, 9, 20], "r": 1.8, "h": 18, "tex": "wood", "c1": "#7e522c", "c2": "#644020", "c3": "#482e14", "tag": "nocol"},
                        {"shape": "prism", "name": "TreeTop2", "pos": [38, 20, 20], "size": [14, 9, 14], "tex": "grass", "c1": "#2c9838", "c2": "#1e7428", "c3": "#58c458", "tag": "nocol"}
                    ]
                },
                "layout": {
                    "entries": [
                        [0, 0, 1, 38, 180],
                        [1, -44, 1, -16, 90],
                        [2, 44, 1, 22, -90]
                    ],
                    "blocks": [
                        {
                            "groups": [[
                                *door_pair(0, 54, 5, 7, 9, 180),
                                *door_pair(-22, -52, "@loc:avenida_rarezas", 0, 21, 0),
                                *door_pair(22, -52, "@loc:oasis_palmeras", 0, 13, 0),
                                *door_pair(58, -16, "@loc:cementerio_rarezas", 0, 26, -90),
                                *door_pair(-58, -16, "@loc:radio_rareza", 0, 20, 90),
                                *door_pair(58, 22, "@loc:gimnasio_solar", 0, 8, -90),
                                npc_item(-24, 8, 49, 90),
                                prop_item(-36, -12, 56, 0),
                                prop_item(36, -12, 56, 0),
                                prop_item(-26, 36, 97, 0),
                                prop_item(26, 36, 92, 0),
                                orb_item(42, 38, 73, "orb_parque"),
                                light_item(0, 26, 0, 31, 31, 28, 75)
                            ]],
                            "scripts": ["script 1\n  nop_0b()"]
                        },
                        {
                            "groups": [[]],
                            "scripts": [
                                "script 1\n  npc_set_talk(npc=49, conv=@conv:parque_ninja, b2=88, b3=0, flag=0)"
                            ]
                        }
                    ]
                }
            },
            # LOC: Oasis de las Palmeras (Desert Paradise -> connects to Villa Oasis house!)
            {
                "id": "oasis_palmeras",
                "name": {"es": "Oasis de las Palmeras", "en": "Palm Desert Oasis"},
                "template": 24, "alias": 9, "price": 0, "score": 0,
                "scene": {
                    "name": "OasisPalmeras", "floor_y": 0.0, "size": [132, 32, 118], "open_sky": True,
                    "sun": [0.55, 0.85, 0.25], "ambient": 0.68,
                    "floor": {"tex": "sand", "c1": "#e8ca8c", "c2": "#d8b472", "c3": "#c09654", "uv": [8, 7]},
                    "walls": {"tex": "stucco", "c1": "#c8905c", "c2": "#b07644", "c3": "#84542c", "uv": [7, 2]},
                    "parts": [
                        {"shape": "box", "name": "OasisLagoon", "pos": [0, 0.2, -4], "size": [52, 0.4, 34], "tex": "water", "c1": "#18b8d8", "c2": "#1088b4", "c3": "#98f4ff", "uv": [4, 3], "tag": "nocol"},
                        {"shape": "box", "name": "LagoonBorder", "pos": [0, 0.1, -4], "size": [62, 0.2, 44], "tex": "grass", "c1": "#4ea842", "c2": "#38882e", "c3": "#74cc54", "uv": [5, 4], "tag": "nocol"},
                        {"shape": "box", "name": "VillaFacade", "pos": [0, 12, -55], "size": [40, 24, 6], "tex": "stucco", "c1": "#f6ecd8", "c2": "#e6d4b8", "c3": "#c4a882", "uv": [4, 2], "tag": "nocol"},
                        {"shape": "prism", "name": "VillaRoof", "pos": [0, 27, -55], "size": [44, 7, 10], "tex": "brick", "c1": "#cc5834", "c2": "#b04424", "c3": "#883018", "tag": "nocol"},
                        {"shape": "cyl", "name": "Palm1", "pos": [-34, 11, -18], "r": 1.6, "h": 22, "tex": "wood", "c1": "#8c6036", "c2": "#704824", "c3": "#523214", "tag": "nocol"},
                        {"shape": "prism", "name": "PalmTop1", "pos": [-34, 23, -18], "size": [14, 6, 14], "tex": "grass", "c1": "#36a43e", "c2": "#247c2a", "c3": "#60d058", "tag": "nocol"},
                        {"shape": "cyl", "name": "Palm2", "pos": [34, 11, -18], "r": 1.6, "h": 22, "tex": "wood", "c1": "#8c6036", "c2": "#704824", "c3": "#523214", "tag": "nocol"},
                        {"shape": "prism", "name": "PalmTop2", "pos": [34, 23, -18], "size": [14, 6, 14], "tex": "grass", "c1": "#36a43e", "c2": "#247c2a", "c3": "#60d058", "tag": "nocol"}
                    ]
                },
                "layout": {
                    "entries": [
                        [0, 0, 1, 44, 180],
                        [1, 0, 1, -36, 0],
                        [2, 46, 1, 0, -90]
                    ],
                    "blocks": [
                        {
                            "groups": [[
                                *door_pair(0, 56, 9, 0, 26, 180),
                                *door_pair(-62, 0, "@loc:parque_autobuses", 0, 13, 90),
                                *door_pair(62, 0, "@loc:ruinas_desierto", 0, 28, -90),
                                npc_item(-32, 20, 19, 90),
                                prop_item(32, 16, 56, -90),
                                prop_item(32, -2, 56, -90),
                                prop_item(-46, -34, 101, 45),
                                prop_item(46, -34, 97, -45),
                                orb_item(48, 36, 74, "orb_oasis"),
                                light_item(0, 28, 0, 31, 30, 26, 80)
                            ]],
                            "scripts": ["script 1\n  nop_0b()"]
                        },
                        {
                            "groups": [
                                [
                                    trig_item(0, -48, 2, sx=22, sz=14, repeat=1)
                                ],
                                [
                                    *door_pair(0, -56, "@loc:villa_oasis", 0, 15, 0)
                                ]
                            ],
                            "scripts": [
                                "script 1\n  npc_set_talk(npc=19, conv=@conv:oasis_tanque, b2=88, b3=0, flag=0)\n  if_flag(flag=@flag:house_oasis_owned, group=2, script=0, else_group=1, else_script=0)",
                                "script 2\n  message(msg=@msg:villa_locked, script=0, queued=1)"
                            ]
                        }
                    ]
                }
            },
            # LOC: Mina Abandonada (Dark Desert Mine -> Sector 51, Cementerio & Bunker 42!)
            {
                "id": "mina_abandonada",
                "name": {"es": "Mina Abandonada", "en": "Abandoned Mine"},
                "template": 21, "alias": 21, "price": 0, "score": 0,
                "scene": {
                    "name": "MinaAbandonada", "floor_y": 0.0, "size": [112, 28, 104],
                    "sun": [0.3, 0.7, 0.2], "ambient": 0.48,
                    "floor": {"tex": "stone", "c1": "#584c42", "c2": "#463c34", "c3": "#2c2420", "uv": [6, 6]},
                    "walls": {"tex": "stone", "c1": "#6a5646", "c2": "#544234", "c3": "#342820", "trim_color": "#483424", "uv": [6, 2]},
                    "ceiling": {"tex": "stone", "c1": "#362c24", "c2": "#282018", "c3": "#1a1410", "uv": [4, 4]},
                    "parts": [
                        {"shape": "box", "name": "MineTrack", "pos": [0, 0.2, 0], "size": [14, 0.4, 96], "tex": "wood", "c1": "#6c4828", "c2": "#54361c", "c3": "#888c94", "uv": [1, 10], "tag": "nocol"},
                        {"shape": "cyl", "name": "BeamNW", "pos": [-16, 13, -24], "r": 1.6, "h": 26, "tex": "wood", "c1": "#6c4828", "c2": "#54361c", "c3": "#3c2410", "tag": "nocol"},
                        {"shape": "cyl", "name": "BeamNE", "pos": [16, 13, -24], "r": 1.6, "h": 26, "tex": "wood", "c1": "#6c4828", "c2": "#54361c", "c3": "#3c2410", "tag": "nocol"},
                        {"shape": "prism", "name": "Crystal1", "pos": [-34, 6, -12], "size": [7, 12, 7], "tex": "neon", "c1": "#20b868", "c2": "#80ff98", "c3": "#146838"},
                        {"shape": "prism", "name": "Crystal2", "pos": [34, 5, 16], "size": [6, 10, 6], "tex": "neon", "c1": "#20a8d8", "c2": "#80f0ff", "c3": "#105880"}
                    ]
                },
                "layout": {
                    "entries": [
                        [0, 0, 1, 38, 180],
                        [1, 0, 1, -34, 0],
                        [2, -38, 1, 0, 90],
                        [3, 38, 1, 0, -90]
                    ],
                    "blocks": [
                        {
                            "groups": [[
                                *door_pair(0, 50, 9, 0, 28, 180),
                                *door_pair(0, -50, "@loc:sector_51", 0, 7, 0),
                                *door_pair(-54, 0, "@loc:cementerio_rarezas", 0, 26, 90),
                                prop_item(-28, 22, 32, 0),
                                prop_item(28, -22, 32, 90),
                                prop_item(-32, -32, 23, 0),
                                orb_item(38, 34, 75, "orb_mina"),
                                light_item(0, 18, 0, 22, 31, 20, 55),
                                light_item(-34, 10, -12, 16, 31, 18, 35)
                            ]],
                            "scripts": ["script 1\n  nop_0b()"]
                        },
                        {
                            "groups": [
                                [
                                    trig_item(50, 0, 2, sx=14, sz=18, repeat=1)
                                ],
                                [
                                    *door_pair(54, 0, "@loc:bunker_42", 0, 23, -90)
                                ]
                            ],
                            "scripts": [
                                "script 1\n  if_flag(flag=@flag:house_bunker_owned, group=2, script=0, else_group=1, else_script=0)",
                                "script 2\n  message(msg=@msg:bunker_locked, script=0, queued=1)"
                            ]
                        }
                    ]
                }
            },
            # LOC: Laboratorio Clandestino Sector 51
            {
                "id": "sector_51",
                "name": {"es": "Laboratorio Sector 51", "en": "Sector 51 Secret Lab"},
                "template": 0, "alias": 0, "price": 0, "score": 0,
                "scene": {
                    "name": "Sector51Lab", "floor_y": 0.0, "size": [108, 30, 96],
                    "sun": [0.3, 0.9, 0.2], "ambient": 0.56,
                    "floor": {"tex": "circuit", "c1": "#182824", "c2": "#30e880", "c3": "#a0ffd0", "uv": [6, 5]},
                    "walls": {"tex": "metal", "c1": "#3a4850", "c2": "#2a363e", "c3": "#40f090", "trim_color": "#38e880", "uv": [6, 2]},
                    "ceiling": {"tex": "metal", "c1": "#182228", "c2": "#223038", "c3": "#30d070", "uv": [4, 4]},
                    "parts": [
                        {"shape": "cyl", "name": "AlienVatL", "pos": [-34, 11, -30], "r": 5.5, "h": 22, "tex": "water", "c1": "#30e860", "c2": "#18a040", "c3": "#c8ffc0"},
                        {"shape": "cyl", "name": "AlienVatR", "pos": [34, 11, -30], "r": 5.5, "h": 22, "tex": "water", "c1": "#30e860", "c2": "#18a040", "c3": "#c8ffc0"},
                        {"shape": "box", "name": "Mainframe", "pos": [0, 8, -42], "size": [36, 16, 8], "tex": "circuit", "c1": "#182838", "c2": "#38d8ff", "c3": "#ff4080", "uv": [3, 2]}
                    ]
                },
                "layout": {
                    "entries": [
                        [0, 0, 1, 36, 180],
                        [1, 36, 1, 0, -90]
                    ],
                    "blocks": [
                        {
                            "groups": [[
                                *door_pair(0, 46, "@loc:mina_abandonada", 1, 7, 180),
                                *door_pair(52, 0, "@loc:complejo_omega", 0, 29, -90),
                                npc_item(0, -14, 32, 0),
                                prop_item(-26, -6, 103, 45),
                                prop_item(26, -6, 149, -45),
                                prop_item(-36, 14, 23, 0),
                                prop_item(36, 14, 40, -90),
                                prop_item(0, -28, 50, 0),
                                prop_item(-18, -32, 162, 0),
                                orb_item(38, 32, 71, "orb_sector51"),
                                light_item(0, 22, -10, 18, 31, 20, 65)
                            ]],
                            "scripts": ["script 1\n  nop_0b()"]
                        },
                        {
                            "groups": [[]],
                            "scripts": [
                                "script 1\n  set_flag(flag=@flag:sector51_clue, value=1)\n  npc_set_talk(npc=32, conv=@conv:burpel_lab, b2=88, b3=0, flag=0)"
                            ]
                        }
                    ]
                }
            },
            # LOC: Restaurante y Cafetería "El Cactus Dorado"
            {
                "id": "restaurante_cactus",
                "name": {"es": "Rest. El Cactus Dorado", "en": "Golden Cactus Diner"},
                "template": 31, "alias": 31, "price": 0, "score": 0,
                "scene": {
                    "name": "CactusDiner", "floor_y": 0.0, "size": [98, 26, 88],
                    "sun": [0.4, 0.85, 0.3], "ambient": 0.66,
                    "floor": {"tex": "checker", "c1": "#f6efe0", "c2": "#d43838", "c3": "#282828", "uv": [7, 6]},
                    "walls": {"tex": "stripes", "c1": "#f8ecd4", "c2": "#48b8a8", "c3": "#e84040", "trim_color": "#e84040", "uv": [6, 2]},
                    "ceiling": {"tex": "tile", "c1": "#f4ead8", "c2": "#e6d8c0", "c3": "#c4b49c", "uv": [4, 4]},
                    "parts": [
                        {"shape": "box", "name": "DinerBar", "pos": [0, 4, -26], "size": [52, 8, 10], "tex": "marble", "c1": "#f8f0e4", "c2": "#e84040", "c3": "#40c0b0", "uv": [4, 1]},
                        {"shape": "box", "name": "MenuBoard", "pos": [0, 16, -43.5], "size": [38, 7, 1], "tex": "wood", "c1": "#382820", "c2": "#281c16", "c3": "#f8d048", "tag": "nocol"}
                    ]
                },
                "layout": {
                    "entries": [[0, 0, 1, 32, 180]],
                    "blocks": [
                        {
                            "groups": [[
                                *door_pair(0, 42, "@loc:avenida_rarezas", 1, 19, 180),
                                npc_item(0, -14, 47, 0),
                                prop_item(-32, -32, 89, 0),
                                prop_item(32, -32, 86, 0),
                                prop_item(-34, 8, 128, 90),
                                prop_item(34, 8, 136, -90),
                                prop_item(-18, -14, 0, 0),
                                prop_item(18, -14, 0, 0),
                                prop_item(36, 28, 105, -90),
                                light_item(0, 20, 0, 31, 29, 25, 60)
                            ]],
                            "scripts": ["script 1\n  nop_0b()"]
                        },
                        {
                            "groups": [[]],
                            "scripts": [
                                "script 1\n  if_flag(flag=@flag:cafe_job_done, group=1, script=4, else_group=1, else_script=2)",
                                "script 2\n  npc_set_talk(npc=47, conv=@conv:cafe_intro, b2=88, b3=0, flag=0)\n  npc_ask_money(amount=40, npc=47, script=3)",
                                "script 3\n  set_flag(flag=@flag:cafe_job_done, value=1)\n  money_add(amount=400)\n  npc_set_talk(npc=47, conv=@conv:cafe_done, b2=88, b3=0, flag=0)\n  conversation(conv=@conv:cafe_done, group=1, script=5)",
                                "script 4\n  npc_set_talk(npc=47, conv=@conv:cafe_done, b2=88, b3=0, flag=0)",
                                "script 5\n  message(msg=@msg:cafe_reward, script=0, queued=1)"
                            ]
                        }
                    ]
                }
            },
            # LOC: Boutique y Tienda de Muebles "Estilo Rareza"
            {
                "id": "boutique_estilo",
                "name": {"es": "Boutique Estilo Rareza", "en": "Strangetown Boutique"},
                "template": 1, "alias": 1, "price": 0, "score": 0,
                "scene": {
                    "name": "BoutiqueEstilo", "floor_y": 0.0, "size": [104, 28, 92],
                    "sun": [0.4, 0.85, 0.3], "ambient": 0.68,
                    "floor": {"tex": "wood", "c1": "#d8a878", "c2": "#c49262", "c3": "#986c42", "uv": [6, 6]},
                    "walls": {"tex": "carpet", "c1": "#f6dce8", "c2": "#e8b8d0", "c3": "#d884b4", "trim_color": "#c86098", "uv": [6, 2]},
                    "ceiling": {"tex": "tile", "c1": "#fff8fa", "c2": "#f2e4ec", "c3": "#dfc8d6", "uv": [4, 4]},
                    "parts": [
                        {"shape": "box", "name": "Runway", "pos": [0, 0.3, -4], "size": [22, 0.6, 64], "tex": "carpet", "c1": "#d83888", "c2": "#f888c0", "c3": "#ffe060", "uv": [2, 6], "tag": "nocol"},
                        {"shape": "box", "name": "DisplayCounter", "pos": [0, 4, -36], "size": [34, 8, 10], "tex": "marble", "c1": "#ffffff", "c2": "#f0d4e4", "c3": "#d098b8", "uv": [3, 1]}
                    ]
                },
                "layout": {
                    "entries": [[0, 0, 1, 34, 180]],
                    "blocks": [
                        {
                            "groups": [[
                                *door_pair(0, 44, "@loc:avenida_rarezas", 2, 21, 180),
                                npc_item(0, -20, 9, 0),
                                prop_item(-36, -24, 155, 90),
                                prop_item(-36, -4, 163, 90),
                                prop_item(-36, 16, 126, 90),
                                prop_item(36, -24, 104, -90),
                                prop_item(36, -4, 136, -90),
                                prop_item(36, 16, 97, -90),
                                prop_item(22, -32, 92, 0),
                                light_item(0, 22, 0, 31, 28, 30, 65)
                            ]],
                            "scripts": ["script 1\n  nop_0b()"]
                        },
                        {
                            "groups": [[]],
                            "scripts": [
                                "script 1\n  if_flag(flag=@flag:house_oasis_luxury, group=1, script=4, else_group=1, else_script=2)",
                                "script 2\n  npc_set_talk(npc=9, conv=@conv:boutique_talk, b2=88, b3=0, flag=0)\n  npc_ask_money(amount=400, npc=9, script=3)",
                                "script 3\n  set_flag(flag=@flag:house_oasis_luxury, value=1)\n  set_flag(flag=@flag:house_apt_luxury, value=1)\n  message(msg=@msg:decor_pack_bought, script=0, queued=1)",
                                "script 4\n  npc_set_talk(npc=9, conv=@conv:boutique_talk, b2=88, b3=0, flag=0)"
                            ]
                        }
                    ]
                }
            },
            # LOC: Biblioteca y Clínica Municipal
            {
                "id": "biblioteca_clinica",
                "name": {"es": "Biblioteca y Clínica", "en": "Library & Clinic"},
                "template": 16, "alias": 16, "price": 0, "score": 0,
                "scene": {
                    "name": "BibliotecaClinica", "floor_y": 0.0, "size": [108, 28, 92],
                    "sun": [0.4, 0.85, 0.3], "ambient": 0.64,
                    "floor": {"tex": "marble", "c1": "#e8ece8", "c2": "#cfd8d4", "c3": "#98aaa4", "uv": [6, 5]},
                    "walls": {"tex": "books", "c1": "#a84434", "c2": "#386898", "c3": "#6c4828", "trim_color": "#583a20", "uv": [8, 2]},
                    "ceiling": {"tex": "wood", "c1": "#98744e", "c2": "#84623e", "c3": "#5c4228", "uv": [4, 4]},
                    "parts": [
                        {"shape": "box", "name": "BookcaseW", "pos": [-38, 10, -24], "size": [6, 20, 32], "tex": "books", "c1": "#c04838", "c2": "#3878a8", "c3": "#6c4828", "uv": [4, 2]},
                        {"shape": "box", "name": "ClinicPartition", "pos": [18, 9, -20], "size": [3, 18, 42], "tex": "tile", "c1": "#f0f8f8", "c2": "#d0eae8", "c3": "#48b0a8", "uv": [3, 2]}
                    ]
                },
                "layout": {
                    "entries": [[0, 0, 1, 34, 180]],
                    "blocks": [
                        {
                            "groups": [[
                                *door_pair(0, 44, "@loc:avenida_rarezas", 4, 2, 180),
                                npc_item(-16, -12, 13, 0),
                                prop_item(-22, -32, 103, 0),
                                prop_item(-8, -32, 52, 0),
                                prop_item(36, -26, 179, -90),
                                prop_item(38, 6, 239, -90),
                                prop_item(36, 26, 14, -90),
                                prop_item(-30, 18, 144, 90),
                                light_item(0, 22, 0, 30, 30, 28, 65)
                            ]],
                            "scripts": ["script 1\n  nop_0b()"]
                        },
                        {
                            "groups": [[]],
                            "scripts": [
                                "script 1\n  set_flag(flag=@flag:ratman_archive_found, value=1)\n  npc_set_talk(npc=13, conv=@conv:biblio_horus, b2=88, b3=0, flag=0)"
                            ]
                        }
                    ]
                }
            },
            # LOC: Comisaría del Alguacil
            {
                "id": "comisaria_alguacil",
                "name": {"es": "Comisaría del Alguacil", "en": "Sheriff Police HQ"},
                "template": 1, "alias": 6, "price": 0, "score": 0,
                "scene": {
                    "name": "ComisariaAlguacil", "floor_y": 0.0, "size": [96, 26, 86],
                    "sun": [0.4, 0.85, 0.3], "ambient": 0.62,
                    "floor": {"tex": "tile", "c1": "#cfd4dc", "c2": "#b8c0cc", "c3": "#707c90", "uv": [6, 5]},
                    "walls": {"tex": "stucco", "c1": "#d6e0ec", "c2": "#becce0", "c3": "#305088", "trim_color": "#284880", "uv": [6, 2]},
                    "ceiling": {"tex": "tile", "c1": "#e4e8ee", "c2": "#d4dce6", "c3": "#a8b4c4", "uv": [4, 4]},
                    "parts": [
                        {"shape": "box", "name": "ChiefDesk", "pos": [0, 4, -22], "size": [34, 8, 10], "tex": "wood", "c1": "#744c2c", "c2": "#5e3c20", "c3": "#3c2410", "uv": [3, 1]},
                        {"shape": "box", "name": "EvidenceBoard", "pos": [0, 15, -42.5], "size": [32, 9, 1], "tex": "carpet", "c1": "#c49c68", "c2": "#e84848", "c3": "#38a858", "tag": "nocol"}
                    ]
                },
                "layout": {
                    "entries": [[0, 0, 1, 30, 180]],
                    "blocks": [
                        {
                            "groups": [[
                                *door_pair(0, 41, "@loc:avenida_rarezas", 3, 11, 180),
                                npc_item(-8, -10, 52, 0),
                                npc_item(24, 6, 3, -90),
                                prop_item(-32, -26, 52, 90),
                                prop_item(-32, -10, 51, 90),
                                prop_item(28, -26, 103, -45),
                                prop_item(32, 22, 14, -90),
                                light_item(0, 20, 0, 28, 30, 31, 60)
                            ]],
                            "scripts": ["script 1\n  nop_0b()"]
                        },
                        {
                            "groups": [[]],
                            "scripts": [
                                "script 1\n  if_flag(flag=@flag:sector51_solved, group=1, script=4, else_group=1, else_script=2)",
                                "script 2\n  if_flag(flag=@flag:sector51_clue, group=1, script=3, else_group=1, else_script=5)",
                                "script 3\n  set_flag(flag=@flag:sector51_solved, value=1)\n  money_add(amount=800)\n  npc_set_talk(npc=52, conv=@conv:comisaria_after, b2=88, b3=0, flag=0)\n  conversation(conv=@conv:comisaria_solved, group=1, script=6)",
                                "script 4\n  npc_set_talk(npc=52, conv=@conv:comisaria_after, b2=88, b3=0, flag=0)",
                                "script 5\n  npc_set_talk(npc=52, conv=@conv:comisaria_intro, b2=88, b3=0, flag=0)",
                                "script 6\n  message(msg=@msg:sector51_reward, script=0, queued=1)"
                            ]
                        }
                    ]
                }
            },
            # LOC: Cementerio y Cripta de Las Rarezas (Ghost Hunter!)
            {
                "id": "cementerio_rarezas",
                "name": {"es": "Cementerio de Las Rarezas", "en": "Strangetown Graveyard"},
                "template": 10, "alias": 9, "price": 0, "score": 0,
                "scene": {
                    "name": "CementerioRarezas", "floor_y": 0.0, "size": [116, 30, 104], "open_sky": True,
                    "sun": [0.25, 0.7, 0.25], "ambient": 0.44,
                    "floor": {"tex": "grass", "c1": "#2e4838", "c2": "#203428", "c3": "#486854", "uv": [7, 6]},
                    "walls": {"tex": "stone", "c1": "#585c68", "c2": "#444854", "c3": "#2a2e38", "trim_color": "#383c48", "uv": [7, 2]},
                    "parts": [
                        {"shape": "box", "name": "CryptMain", "pos": [0, 10, -38], "size": [28, 20, 16], "tex": "stone", "c1": "#686c78", "c2": "#505460", "c3": "#343844", "uv": [3, 2]},
                        {"shape": "prism", "name": "CryptRoof", "pos": [0, 23, -38], "size": [32, 7, 20], "tex": "stone", "c1": "#484c58", "c2": "#343844", "c3": "#242830", "tag": "nocol"},
                        {"shape": "box", "name": "Grave1", "pos": [-30, 4, -8], "size": [6, 8, 2], "tex": "stone", "c1": "#7e828c", "c2": "#666a74", "c3": "#444850"},
                        {"shape": "box", "name": "Grave2", "pos": [-30, 4, 14], "size": [6, 8, 2], "tex": "stone", "c1": "#7e828c", "c2": "#666a74", "c3": "#444850"},
                        {"shape": "box", "name": "Grave3", "pos": [30, 4, -8], "size": [6, 8, 2], "tex": "stone", "c1": "#7e828c", "c2": "#666a74", "c3": "#444850"},
                        {"shape": "box", "name": "Grave4", "pos": [30, 4, 14], "size": [6, 8, 2], "tex": "stone", "c1": "#7e828c", "c2": "#666a74", "c3": "#444850"}
                    ]
                },
                "layout": {
                    "entries": [[0, 0, 1, 38, 180]],
                    "blocks": [
                        {
                            "groups": [[
                                *door_pair(0, 50, "@loc:parque_autobuses", 0, 26, 180),
                                *door_pair(54, 0, "@loc:mina_abandonada", 2, 28, -90),
                                npc_item(-12, 6, 50, 45),
                                npc_item(14, -14, 55, -45),
                                prop_item(-36, -28, 36, 45),
                                prop_item(36, -28, 94, -45),
                                orb_item(0, -18, 74, "orb_cementerio"),
                                light_item(0, 18, -10, 18, 24, 31, 65)
                            ]],
                            "scripts": ["script 1\n  nop_0b()"]
                        },
                        {
                            "groups": [
                                [],
                                [
                                    npc_item(22, 6, 55, -45)
                                ]
                            ],
                            "scripts": [
                                "script 1\n  if_time(h1=7, m1=0, h2=19, m2=0, group=1, script=6, else_group=2, else_script=7)",
                                "script 2\n  npc_set_talk(npc=50, conv=@conv:ghost_intro, b2=88, b3=0, flag=0)\n  npc_ask_money(amount=75, npc=50, script=3)",
                                "script 3\n  set_flag(flag=@flag:ghost_hunt_done, value=1)\n  money_add(amount=600)\n  npc_set_talk(npc=50, conv=@conv:ghost_done, b2=88, b3=0, flag=0)\n  conversation(conv=@conv:ghost_done, group=1, script=5)",
                                "script 4\n  npc_set_talk(npc=50, conv=@conv:ghost_done, b2=88, b3=0, flag=0)",
                                "script 5\n  message(msg=@msg:ghost_reward, script=0, queued=1)",
                                "script 6\n  set_weather(mode=1)\n  if_flag(flag=@flag:ghost_hunt_done, group=1, script=4, else_group=1, else_script=2)",
                                "script 7\n  set_weather(mode=2)\n  if_flag(flag=@flag:ghost_hunt_done, group=1, script=4, else_group=1, else_script=2)"
                            ]
                        }
                    ]
                }
            }
        ],
        "patch_locations": [
            # Loc 5 (Las Rarezas / Town Square): 3 new gateways + bonus orb!
            {
                "location": 5,
                "add_items": [
                    {"block": 0, "group": 0, "type": 4, "x": -542, "y": 15, "z": -110, "fields": {"angle_deg": 90, "dest": "@loc:avenida_rarezas", "entry": 0, "object": 21, "size_x": 22, "size_y": 6, "size_z": 22}},
                    {"block": 0, "group": 0, "type": 4, "x": -534, "y": 15, "z": -110, "fields": {"angle_deg": 0, "dest": "@loc:avenida_rarezas", "entry": 0, "object": 30, "size_x": 20, "size_y": 8, "size_z": 20}},
                    {"block": 0, "group": 0, "type": 4, "x": -220, "y": 1, "z": 28, "fields": {"angle_deg": 180, "dest": "@loc:taller_jebediah", "entry": 0, "object": 24, "size_x": 22, "size_y": 6, "size_z": 22}},
                    {"block": 0, "group": 0, "type": 4, "x": -220, "y": 1, "z": 20, "fields": {"angle_deg": 0, "dest": "@loc:taller_jebediah", "entry": 0, "object": 30, "size_x": 20, "size_y": 8, "size_z": 20}},
                    {"block": 0, "group": 0, "type": 4, "x": -520, "y": 15, "z": -172, "fields": {"angle_deg": 0, "dest": "@loc:parque_autobuses", "entry": 0, "object": 9, "size_x": 22, "size_y": 6, "size_z": 22}},
                    {"block": 0, "group": 0, "type": 4, "x": -520, "y": 15, "z": -164, "fields": {"angle_deg": 0, "dest": "@loc:parque_autobuses", "entry": 0, "object": 30, "size_x": 20, "size_y": 8, "size_z": 20}},
                    {"block": 0, "group": 0, "type": 10, "x": -430, "y": 16, "z": -75, "fields": {"prop": 74, "hour_slot": 0, "value": 0, "collect_bit": "@bit:orb_town_plaza"}}
                ]
            },
            # Loc 9 (El Desierto): Oasis & Abandoned Mine gateways + bonus orb!
            {
                "location": 9,
                "add_items": [
                    {"block": 0, "group": 0, "type": 4, "x": 50, "y": 6, "z": 410, "fields": {"angle_deg": 180, "dest": "@loc:oasis_palmeras", "entry": 0, "object": 13, "size_x": 24, "size_y": 6, "size_z": 24}},
                    {"block": 0, "group": 0, "type": 4, "x": 50, "y": 6, "z": 400, "fields": {"angle_deg": 0, "dest": "@loc:oasis_palmeras", "entry": 0, "object": 30, "size_x": 22, "size_y": 8, "size_z": 22}},
                    {"block": 0, "group": 0, "type": 4, "x": -220, "y": 7, "z": 150, "fields": {"angle_deg": 90, "dest": "@loc:mina_abandonada", "entry": 0, "object": 28, "size_x": 24, "size_y": 6, "size_z": 24}},
                    {"block": 0, "group": 0, "type": 4, "x": -210, "y": 7, "z": 150, "fields": {"angle_deg": 0, "dest": "@loc:mina_abandonada", "entry": 0, "object": 30, "size_x": 22, "size_y": 8, "size_z": 22}},
                    {"block": 0, "group": 0, "type": 10, "x": 0, "y": 5, "z": 220, "fields": {"prop": 75, "hour_slot": 0, "value": 0, "collect_bit": "@bit:orb_desert_ridge"}}
                ]
            }
        ],
        "boot_tests": [
            {"tag": "avenida", "location": "@loc:avenida_rarezas", "entry": 0},
            {"tag": "oasis", "location": "@loc:oasis_palmeras", "entry": 0},
            {"tag": "sector51", "location": "@loc:sector_51", "entry": 0},
            {"tag": "cementerio", "location": "@loc:cementerio_rarezas", "entry": 0}
        ]
    }
    write_manifest("strangetown-districts", pack)


# ---------------------------------------------------------------------------
# 3. Pack: player-housing (Real Estate Agency + 3 Own Buyable & Upgradable Houses!)
# ---------------------------------------------------------------------------
def build_housing_pack() -> None:
    pack = {
        "id": "player-housing",
        "name": "Player Housing & Real Estate",
        "name_es": "Vivienda Propia e Inmobiliaria",
        "version": "1.0.0",
        "category": "housing",
        "enabled_by_default": true_val(),
        "dependencies": ["strangetown-districts"],
        "description_es": "Permite adquirir tres viviendas independientes más allá del hotel (Villa Oasis, Apartamento Mirador y Búnker 42) a través de la Inmobiliaria de Lútor Millonetis en el Barrio Residencial, mejorar su mobiliario funcional de forma persistente y recibir visitas.",
        "highlights_es": [
            "Barrio Residencial con Agencia Inmobiliaria de Lútor Millonetis",
            "3 viviendas propias adquiribles: Villa Oasis (600 $), Apartamento Mirador (950 $) y Búnker 42 (1200 $)",
            "Mobiliario completamente funcional: camas, duchas, retretes, neveras, televisores, ordenadores y estéreos",
            "Mejora permanente de decoración de lujo en la Boutique Estilo Rareza (400 $)"
        ],
        "flags": [
            "house_oasis_owned",
            "house_oasis_luxury",
            "house_apt_owned",
            "house_apt_luxury",
            "house_bunker_owned",
            "housing_welcome",
            "oasis_visitor_invited"
        ],
        "collect_bits": [
            "orb_residencial"
        ],
        "messages": {
            "villa_locked": {
                "t1": {"es": "Villa Oasis está en venta por 600 $. Habla con Lútor Millonetis en el Barrio Residencial (Avenida de las Rarezas) para comprar las escrituras.", "en": "Villa Oasis is for sale for $600. Talk to Luthor Bigbucks in the Residential District to buy the deed."}
            },
            "apt_locked": {
                "t1": {"es": "Apartamento Mirador disponible por 950 $. Habla con Quelin o Lútor en la Inmobiliaria del Barrio Residencial para adquirirlo.", "en": "Mirador Apartment available for $950 at the Real Estate kiosk."}
            },
            "bunker_locked": {
                "t1": {"es": "Escotilla blindada del Búnker 42 (1.200 $). Consigue el código de propiedad en la Inmobiliaria del Barrio Residencial.", "en": "Bunker 42 blast hatch ($1,200). Buy the property code at the Residential Real Estate agency."}
            },
            "house_bought_oasis": {
                "t1": {"es": "¡Escrituras firmadas! Villa Oasis ya es tu vivienda propia. Entra desde el Oasis de las Palmeras y descansa, cocina o mejórala en la Boutique.", "en": "Deed signed! Villa Oasis is now your own home!"}
            },
            "house_bought_apt": {
                "t1": {"es": "¡Llaves entregadas! El Apartamento Mirador ya es tuyo y su puerta del Barrio Residencial permanece abierta para siempre.", "en": "Keys handed over! Mirador Apartment is now yours permanently!"}
            },
            "house_bought_bunker": {
                "t1": {"es": "¡Código del Búnker 42 desbloqueado! Ya puedes acceder a tu refugio subterráneo secreto desde la Mina Abandonada.", "en": "Bunker 42 access unlocked from the Abandoned Mine!"}
            },
            "decor_pack_bought": {
                "t1": {"es": "¡Pack de Decoración de Lujo instalado! Tus viviendas propias ahora incluyen TV de Plasma, Ordenador, Estéreo XAM, Cama Acorazonada y Estanque Koi.", "en": "Luxury Decor Pack installed in your owned homes!"}
            }
        },
        "conversations": {
            "luthor_agency": [
                {"speaker": 10, "text": {"es": "¡Ajá! ¿Cansado de dormir siempre en la suite del gerente? Soy Lútor Millonetis, dueño de Inmobiliaria Rarezas S.A.", "en": "Aha! Tired of sleeping in the manager suite? Luthor L. Bigbucks, Real Estate mogul!"}},
                {"speaker": 10, "text": {"es": "Tengo tres propiedades exclusivas: Villa Oasis (600 $), Apartamento Mirador (950 $) y el secreto Búnker 42 bajo la mina (1.200 $).", "en": "I have three properties: Villa Oasis ($600), Mirador Apartment ($950), and secret Bunker 42 ($1,200)."}},
                {"speaker": 10, "text": {"es": "Habla conmigo para comprar Villa Oasis, con Manu para el Apartamento Mirador, o con Bob para las llaves del Búnker 42.", "en": "Pay me for Villa Oasis, Honest Jackson for the Apartment, or Crime Spree Bob for Bunker 42!"}}
            ],
            "luthor_sold": [
                {"speaker": 10, "text": {"es": "¡Trato hecho! Villa Oasis ya está a tu nombre. Recuerda visitar la Boutique Estilo Rareza en la Avenida si quieres equiparla con muebles de lujo.", "en": "Deal closed! Villa Oasis is yours. Visit the Boutique to upgrade its furniture!"}}
            ],
            "manu_apt": [
                {"speaker": 21, "text": {"es": "¡Qué alegría verte en el Barrio Residencial! Por 950 $ te traspaso hoy mismo el Apartamento Mirador aquí al lado.", "en": "Great to see you! For $950 I'll hand over the deed to Mirador Apartment right here."}}
            ],
            "bob_bunker": [
                {"speaker": 28, "text": {"es": "Psst... Soy Bob el Crímenes. Me encontré las llaves del Búnker Subterráneo 42 de Ratman en la Mina Abandonada.", "en": "Psst... Crime Spree Bob here. I found the keys to Ratman's Bunker 42."}},
                {"speaker": 28, "text": {"es": "Por 1.200 $ te doy el código de la escotilla... ¡y trae incluida una imprenta de dinero y laboratorio privado!", "en": "For $1,200 I'll sell you the hatch code - includes a counterfeit machine and private lab!"}}
            ],
            "oasis_guest": [
                {"speaker": 11, "text": {"es": "¡Me encanta tu Villa Oasis! Qué paz se respira lejos del jaleo del hotel. Gracias por invitarme a tu casa nueva.", "en": "I love your Villa Oasis! So peaceful away from the hotel bustle."}}
            ]
        },
        "new_locations": [
            # LOC: Barrio Residencial e Inmobiliaria
            {
                "id": "barrio_residencial",
                "name": {"es": "Barrio Residencial", "en": "Residential District"},
                "template": 24, "alias": 5, "price": 0, "score": 0,
                "scene": {
                    "name": "BarrioResidencial", "floor_y": 0.0, "size": [128, 32, 114], "open_sky": True,
                    "sun": [0.5, 0.88, 0.3], "ambient": 0.68,
                    "floor": {"tex": "grass", "c1": "#64b04c", "c2": "#4c9438", "c3": "#88d064", "uv": [8, 7]},
                    "walls": {"tex": "stucco", "c1": "#e4cda8", "c2": "#d2b68c", "c3": "#a4865c", "uv": [8, 2]},
                    "parts": [
                        {"shape": "box", "name": "CulDeSacRoad", "pos": [0, 0.25, 16], "size": [44, 0.5, 76], "tex": "asphalt", "c1": "#62606a", "c2": "#504e58", "c3": "#f0d460", "uv": [3, 5], "tag": "nocol"},
                        {"shape": "box", "name": "AptBuilding", "pos": [0, 14, -52], "size": [48, 28, 10], "tex": "brick", "c1": "#c87858", "c2": "#b06244", "c3": "#e8dcc8", "uv": [4, 3], "tag": "nocol"},
                        {"shape": "box", "name": "AgencyKiosk", "pos": [-44, 9, -18], "size": [22, 18, 18], "tex": "stucco", "c1": "#f4ecd4", "c2": "#e4d4b4", "c3": "#28a868", "uv": [3, 2]},
                        {"shape": "prism", "name": "AgencyRoof", "pos": [-44, 21, -18], "size": [26, 6, 22], "tex": "brick", "c1": "#289858", "c2": "#1c7844", "c3": "#145430", "tag": "nocol"},
                        {"shape": "box", "name": "VillaModelHouse", "pos": [44, 8, -18], "size": [22, 16, 18], "tex": "stucco", "c1": "#f6e6c8", "c2": "#e8d2a8", "c3": "#d09854", "uv": [3, 2]},
                        {"shape": "prism", "name": "VillaModelRoof", "pos": [44, 19, -18], "size": [26, 6, 22], "tex": "brick", "c1": "#c85030", "c2": "#a83c20", "c3": "#7c2814", "tag": "nocol"}
                    ]
                },
                "layout": {
                    "entries": [
                        [0, 0, 1, 42, 180],
                        [1, 0, 1, -34, 0],
                        [2, -46, 1, 14, 90]
                    ],
                    "blocks": [
                        {
                            "groups": [[
                                *door_pair(0, 54, "@loc:avenida_rarezas", 5, 9, 180),
                                *door_pair(-62, 14, "@loc:urbanizacion_abandonada", 0, 26, 90),
                                npc_item(-26, -8, 10, 45),
                                npc_item(24, -8, 21, -45),
                                npc_item(28, 24, 28, -90),
                                prop_item(-26, 18, 55, 90),
                                prop_item(-40, 28, 56, 45),
                                orb_item(42, 34, 72, "orb_residencial"),
                                light_item(0, 26, 0, 31, 30, 27, 78)
                            ]],
                            "scripts": ["script 1\n  nop_0b()"]
                        },
                        {
                            "groups": [
                                [
                                    trig_item(0, -44, 9, sx=20, sz=14, repeat=1)
                                ],
                                [
                                    *door_pair(0, -54, "@loc:apartamento_mirador", 0, 16, 0)
                                ]
                            ],
                            "scripts": [
                                "script 1\n  if_flag(flag=@flag:house_oasis_owned, group=1, script=4, else_group=1, else_script=2)",
                                "script 2\n  npc_set_talk(npc=10, conv=@conv:luthor_agency, b2=88, b3=0, flag=0)\n  npc_ask_money(amount=600, npc=10, script=3)\n  spawn_run(group=1, script=5)",
                                "script 3\n  set_flag(flag=@flag:house_oasis_owned, value=1)\n  npc_set_talk(npc=10, conv=@conv:luthor_sold, b2=88, b3=0, flag=0)\n  conversation(conv=@conv:luthor_sold, group=1, script=10)",
                                "script 4\n  npc_set_talk(npc=10, conv=@conv:luthor_sold, b2=88, b3=0, flag=0)\n  spawn_run(group=1, script=5)",
                                "script 5\n  if_flag(flag=@flag:house_apt_owned, group=2, script=7, else_group=1, else_script=6)",
                                "script 6\n  npc_set_talk(npc=21, conv=@conv:manu_apt, b2=88, b3=0, flag=0)\n  npc_ask_money(amount=950, npc=21, script=8)\n  spawn_run(group=1, script=7)",
                                "script 7\n  if_flag(flag=@flag:house_bunker_owned, group=1, script=0, else_group=1, else_script=11)",
                                "script 8\n  set_flag(flag=@flag:house_apt_owned, value=1)\n  spawn_run(group=2, script=0)\n  message(msg=@msg:house_bought_apt, script=0, queued=1)",
                                "script 9\n  message(msg=@msg:apt_locked, script=0, queued=1)",
                                "script 10\n  message(msg=@msg:house_bought_oasis, script=0, queued=1)",
                                "script 11\n  npc_set_talk(npc=28, conv=@conv:bob_bunker, b2=88, b3=0, flag=0)\n  npc_ask_money(amount=1200, npc=28, script=12)",
                                "script 12\n  set_flag(flag=@flag:house_bunker_owned, value=1)\n  message(msg=@msg:house_bought_bunker, script=0, queued=1)"
                            ]
                        }
                    ]
                }
            },
            # LOC: Villa Oasis (Own House #1)
            {
                "id": "villa_oasis",
                "name": {"es": "Villa Oasis (Tu Casa)", "en": "Villa Oasis (Home)"},
                "template": 16, "alias": 16, "price": 0, "score": 0,
                "scene": {
                    "name": "VillaOasisHome", "floor_y": 0.0, "size": [104, 28, 92],
                    "sun": [0.45, 0.88, 0.3], "ambient": 0.68,
                    "floor": {"tex": "wood", "c1": "#d6a66c", "c2": "#c08e54", "c3": "#8e6434", "uv": [6, 6]},
                    "walls": {"tex": "stucco", "c1": "#f6ead4", "c2": "#e8d6b8", "c3": "#c4a87c", "trim_color": "#b47c44", "uv": [6, 2]},
                    "ceiling": {"tex": "wood", "c1": "#e4d2b4", "c2": "#d2bc98", "c3": "#a48c68", "uv": [4, 4]},
                    "parts": [
                        {"shape": "box", "name": "LivingRug", "pos": [0, 0.2, 4], "size": [38, 0.4, 28], "tex": "carpet", "c1": "#2898a8", "c2": "#f4d478", "c3": "#e86848", "uv": [3, 2], "tag": "nocol"},
                        {"shape": "box", "name": "BathDivider", "pos": [24, 9, -24], "size": [3, 18, 38], "tex": "tile", "c1": "#e6f4f4", "c2": "#c4e4e4", "c3": "#50b0b0", "uv": [3, 2]}
                    ]
                },
                "layout": {
                    "entries": [[0, 0, 1, 34, 180]],
                    "blocks": [
                        {
                            "groups": [[
                                *door_pair(0, 44, "@loc:oasis_palmeras", 1, 15, 180),
                                prop_item(-36, -24, 116, 90),
                                prop_item(-38, 12, 89, 90),
                                prop_item(-10, -34, 128, 0),
                                prop_item(38, -32, 197, -90),
                                prop_item(38, -14, 221, -90),
                                prop_item(38, 2, 239, -90),
                                prop_item(-36, 30, 150, 90),
                                light_item(0, 22, 0, 31, 30, 26, 65)
                            ]],
                            "scripts": ["script 1\n  nop_0b()"]
                        },
                        {
                            "groups": [
                                [],
                                [
                                    prop_item(0, -10, 104, 180),
                                    prop_item(-20, -36, 103, 0),
                                    prop_item(14, 24, 105, 180),
                                    prop_item(-18, 26, 97, 0),
                                    prop_item(34, 26, 92, 0),
                                    npc_item(-8, 10, 11, 0)
                                ]
                            ],
                            "scripts": [
                                "script 1\n  if_flag(flag=@flag:house_oasis_luxury, group=2, script=2, else_group=1, else_script=0)",
                                "script 2\n  npc_set_talk(npc=11, conv=@conv:oasis_guest, b2=88, b3=0, flag=0)"
                            ]
                        }
                    ]
                }
            },
            # LOC: Apartamento Mirador (Own House #2)
            {
                "id": "apartamento_mirador",
                "name": {"es": "Apartamento Mirador", "en": "Mirador Apartment"},
                "template": 1, "alias": 1, "price": 0, "score": 0,
                "scene": {
                    "name": "ApartamentoMirador", "floor_y": 0.0, "size": [100, 28, 88],
                    "sun": [0.4, 0.85, 0.3], "ambient": 0.66,
                    "floor": {"tex": "marble", "c1": "#ece8e0", "c2": "#dad4c8", "c3": "#a8a092", "uv": [6, 5]},
                    "walls": {"tex": "stripes", "c1": "#36445c", "c2": "#445470", "c3": "#e8c058", "trim_color": "#e8c058", "uv": [6, 2]},
                    "ceiling": {"tex": "tile", "c1": "#f0eee8", "c2": "#e0dcd4", "c3": "#c0bab0", "uv": [4, 4]},
                    "parts": [
                        {"shape": "box", "name": "CityWindow", "pos": [0, 14, -43.5], "size": [52, 14, 1], "tex": "window", "c1": "#58a8e8", "c2": "#f8a868", "c3": "#2a303c", "uv": [4, 1], "tag": "nocol"},
                        {"shape": "box", "name": "LoftRug", "pos": [0, 0.2, 2], "size": [34, 0.4, 24], "tex": "carpet", "c1": "#c84048", "c2": "#f0a050", "c3": "#ffe080", "uv": [3, 2], "tag": "nocol"}
                    ]
                },
                "layout": {
                    "entries": [[0, 0, 1, 32, 180]],
                    "blocks": [
                        {
                            "groups": [[
                                *door_pair(0, 42, "@loc:barrio_residencial", 1, 16, 180),
                                prop_item(-34, -22, 179, 90),
                                prop_item(-36, 12, 89, 90),
                                prop_item(0, -28, 136, 0),
                                prop_item(36, -24, 197, -90),
                                prop_item(36, -4, 221, -90),
                                prop_item(36, 14, 239, -90),
                                prop_item(-22, 26, 155, 180),
                                prop_item(22, 26, 163, 180),
                                light_item(0, 22, 0, 31, 29, 27, 65)
                            ]],
                            "scripts": ["script 1\n  nop_0b()"]
                        },
                        {
                            "groups": [
                                [],
                                [
                                    prop_item(0, -6, 104, 180),
                                    prop_item(-24, -34, 103, 0),
                                    prop_item(20, -34, 105, 0),
                                    prop_item(-18, 10, 178, 0),
                                    prop_item(18, 10, 17, 0)
                                ]
                            ],
                            "scripts": [
                                "script 1\n  if_flag(flag=@flag:house_apt_luxury, group=2, script=0, else_group=1, else_script=0)"
                            ]
                        }
                    ]
                }
            },
            # LOC: Búnker Subterráneo 42 (Own Secret House #3 + Ratman Lore!)
            {
                "id": "bunker_42",
                "name": {"es": "Búnker Subterráneo 42", "en": "Underground Bunker 42"},
                "template": 21, "alias": 21, "price": 0, "score": 0,
                "scene": {
                    "name": "Bunker42Home", "floor_y": 0.0, "size": [104, 26, 92],
                    "sun": [0.35, 0.85, 0.25], "ambient": 0.56,
                    "floor": {"tex": "metal", "c1": "#485058", "c2": "#384048", "c3": "#e8a828", "uv": [6, 5]},
                    "walls": {"tex": "metal", "c1": "#586068", "c2": "#444c54", "c3": "#2a3038", "trim_color": "#e8a828", "uv": [6, 2]},
                    "ceiling": {"tex": "metal", "c1": "#2c3238", "c2": "#22282e", "c3": "#181c20", "uv": [4, 4]},
                    "parts": [
                        {"shape": "box", "name": "ControlWall", "pos": [0, 9, -40], "size": [44, 18, 6], "tex": "circuit", "c1": "#202834", "c2": "#f0a020", "c3": "#40e0ff", "uv": [4, 2]}
                    ]
                },
                "layout": {
                    "entries": [
                        [0, 0, 1, 34, 180],
                        [1, -34, 1, 0, 90]
                    ],
                    "blocks": [
                        {
                            "groups": [[
                                *door_pair(0, 44, "@loc:mina_abandonada", 3, 23, 180),
                                *door_pair(-50, 0, "@loc:complejo_omega", 1, 29, 90),
                                prop_item(-36, -24, 179, 90),
                                prop_item(-36, 12, 86, 90),
                                prop_item(36, -24, 197, -90),
                                prop_item(36, -4, 221, -90),
                                prop_item(36, 14, 239, -90),
                                prop_item(-14, -24, 161, 0),
                                prop_item(14, -24, 103, 0),
                                prop_item(0, 4, 53, 0),
                                prop_item(-22, 26, 105, 180),
                                light_item(0, 20, 0, 28, 30, 26, 65)
                            ]],
                            "scripts": ["script 1\n  nop_0b()"]
                        },
                        {
                            "groups": [[]],
                            "scripts": ["script 1\n  nop_0b()"]
                        }
                    ]
                }
            }
        ],
        "boot_tests": [
            {"tag": "residencial", "location": "@loc:barrio_residencial", "entry": 0},
            {"tag": "villa_oasis", "location": "@loc:villa_oasis", "entry": 0}
        ]
    }
    write_manifest("player-housing", pack)


# ---------------------------------------------------------------------------
# 4. Pack: hotel-expansion (5 Sellable Construction-Menu Hotel Rooms + VIP Wing!)
# ---------------------------------------------------------------------------
def build_hotel_pack() -> None:
    pack = {
        "id": "hotel-expansion",
        "name": "Grand Hotel Expansion & VIP Wing",
        "name_es": "Expansión del Gran Hotel y Ala VIP",
        "version": "1.0.0",
        "category": "hotel",
        "enabled_by_default": true_val(),
        "dependencies": ["arcade-restored"],
        "description_es": "Añade un Ala VIP en la segunda planta del hotel y 5 nuevas instalaciones adquiribles directamente en el menú de construcción del Ayuntamiento (Suite Oasis Real, Suite Ciber-Futurista, Cafetería del Hotel, Discoteca Club Plumbob y Spa Bienestar en el Atrio), además de personal contratable y mejoras de mobiliario.",
        "highlights_es": [
            "5 nuevas salas del hotel comprables en el menú oficial de construcción (IDs 34..38)",
            "Nuevo Pasillo Ala VIP conectado a la 2ª Planta del Hotel y nueva puerta en el Atrio",
            "Discoteca Club Plumbob con DJ Rock Ola, mezclador musical y pista de baile",
            "Robot mayordomo BAM-7000, personal de cafetería contratable y Spa de lujo"
        ],
        "flags": [
            "vip_wing_welcome",
            "hotel_staff_hired",
            "club_party_done",
            "spa_vip_done",
            "ratman_archive_found"
        ],
        "collect_bits": [
            "orb_vip_wing",
            "orb_club_plumbob",
            "orb_hotel_spa"
        ],
        "messages": {
            "vip_welcome": {
                "t1": {"es": "¡Bienvenido al Ala VIP del Hotel! Compra los permisos en el Ayuntamiento para abrir la Suite Oasis Real, la Suite Ciber-Futurista, la Cafetería del Hotel y el Club Plumbob.", "en": "Welcome to the Hotel VIP Wing! Buy permits at City Hall to unlock the Royal Oasis Suite, Cyber Suite, Hotel Bistro, and Club Plumbob."}
            },
            "staff_hired": {
                "t1": {"es": "¡Personal de hostelería contratado! Tu cafetería del hotel ahora genera propinas VIP y recibes un bono inaugural de 500 $.", "en": "Hotel staff hired! Your Hotel Bistro earns an inaugural $500 VIP bonus."}
            },
            "club_bonus": {
                "t1": {"es": "¡Fiesta privada en el Club Plumbob! DJ Rock Ola llena la pista y recaudas 700 $ en entradas VIP.", "en": "Private party at Club Plumbob! You collect $700 in VIP ticket revenue."}
            }
        },
        "conversations": {
            "bam_butler": [
                {"speaker": 37, "text": {"es": "BEEP-BOOP. Unidad mayordomo BAM-7000 activada en la Suite Ciber-Futurista. Temperatura óptima, gravedad estable.", "en": "BEEP-BOOP. Butler unit BAM-7000 active in the Cyber-Futuristic Suite."}},
                {"speaker": 37, "text": {"es": "Esta suite cuenta con máquina de paracaidismo interior, TV de plasma y cama moderna. ¡La valoración del hotel sube como la espuma!", "en": "This suite features an indoor skydiving machine, plasma TV, and mod bed!"}}
            ],
            "bistro_staff": [
                {"speaker": 48, "text": {"es": "¡Hola, jefe! Qué maravilla la nueva Cafetería del Hotel. Si inviertes 150 $ en uniformes y plantilla fija, puedo organizar desayunos de lujo.", "en": "Hey boss! Invest $150 in staff uniforms for the Hotel Bistro and we'll host luxury breakfasts."}},
                {"speaker": 48, "text": {"es": "Los huéspedes VIP ya han reservado mesas para hoy: ¡te garantizo 500 $ de recaudación inicial!", "en": "VIP guests already booked tables today - guaranteed $500 opening revenue!"}}
            ],
            "bistro_hired": [
                {"speaker": 48, "text": {"es": "¡Plantilla contratada y cafetería a pleno rendimiento! Aquí tienes los 500 $ de las primeras reservas VIP.", "en": "Staff hired and bistro booming! Here's $500 from our first VIP bookings."}}
            ],
            "dj_rock": [
                {"speaker": 17, "text": {"es": "¡Yeeeaaah! Soy Rock Ola, residente oficial del Club Plumbob. ¡Sube el volumen en el mezclador y a quemar la pista!", "en": "Yeeeaaah! Kent Hackett spinning live at Club Plumbob!"}},
                {"speaker": 17, "text": {"es": "Si financias el equipo de luces con 200 $, montamos una fiesta privada esta noche con 700 $ garantizados en taquilla.", "en": "Fund the light rig for $200 and we'll throw a private bash guaranteeing $700 at the door!"}}
            ],
            "dj_rock_done": [
                {"speaker": 17, "text": {"es": "¡Menudo fiestón en el Club Plumbob! Todo Las Rarezas habla de tu hotel. ¡Toma tus 700 $ de la taquilla VIP!", "en": "What a party at Club Plumbob! Here's your $700 VIP door take!"}}
            ],
            "spa_doc": [
                {"speaker": 11, "text": {"es": "Bienvenida al Spa y Clínica Bienestar del Atrio. Aquí los huéspedes recuperan energía entre baños de burbujas, camas UVA y cintas de correr.", "en": "Welcome to the Atrium Wellness Spa & Clinic! Guests recharge with bubblers, tanning beds, and treadmills."}}
            ]
        },
        "new_locations": [
            # 5 SELLABLE HOTEL ROOMS (price > 0 -> compiler assigns IDs 34..38 automatically!)
            {
                "id": "suite_oasis_real",
                "name": {"es": "Suite Oasis Real", "en": "Royal Oasis Suite"},
                "template": 16, "alias": 16, "price": 1200, "score": 5, "parent": 27, "offered": True,
                "scene": {
                    "name": "SuiteOasisReal", "floor_y": 0.0, "size": [100, 28, 88],
                    "sun": [0.45, 0.85, 0.3], "ambient": 0.68,
                    "floor": {"tex": "marble", "c1": "#f6ecd8", "c2": "#e4d0a8", "c3": "#c4a058", "uv": [6, 5]},
                    "walls": {"tex": "carpet", "c1": "#1c6868", "c2": "#288884", "c3": "#f0c858", "trim_color": "#f0c858", "uv": [6, 2]},
                    "ceiling": {"tex": "marble", "c1": "#f8f0e0", "c2": "#e8d8b8", "c3": "#c8a868", "uv": [4, 4]},
                    "parts": [
                        {"shape": "box", "name": "RoyalCarpet", "pos": [0, 0.2, 0], "size": [44, 0.4, 34], "tex": "carpet", "c1": "#a82448", "c2": "#e8a838", "c3": "#fff0b0", "uv": [4, 3], "tag": "nocol"}
                    ]
                },
                "layout": {
                    "entries": [[0, 0, 1, 32, 180]],
                    "blocks": [
                        {
                            "groups": [[
                                *door_pair(0, 42, "@loc:hotel_vip_wing", 1, 3, 180),
                                prop_item(-32, -24, 126, 90),
                                prop_item(0, -30, 177, 0),
                                prop_item(32, -26, 101, -90),
                                prop_item(-34, 14, 97, 90),
                                prop_item(34, 14, 105, -90),
                                prop_item(0, 8, 136, 180),
                                light_item(0, 22, 0, 31, 29, 24, 65)
                            ]],
                            "scripts": ["script 1\n  nop_0b()"]
                        },
                        {"groups": [[]], "scripts": ["script 1\n  nop_0b()"]}
                    ]
                }
            },
            {
                "id": "suite_ciber",
                "name": {"es": "Suite Ciber-Futurista", "en": "Cyber-Future Suite"},
                "template": 0, "alias": 0, "price": 1800, "score": 6, "parent": 27, "offered": True,
                "scene": {
                    "name": "SuiteCiber", "floor_y": 0.0, "size": [104, 30, 92],
                    "sun": [0.4, 0.9, 0.3], "ambient": 0.64,
                    "floor": {"tex": "neon", "c1": "#142038", "c2": "#38d8ff", "c3": "#203860", "uv": [6, 5]},
                    "walls": {"tex": "metal", "c1": "#dce6f4", "c2": "#b8cce4", "c3": "#30c0ff", "trim_color": "#38e0ff", "uv": [6, 2]},
                    "ceiling": {"tex": "circuit", "c1": "#101c30", "c2": "#30c8ff", "c3": "#a0f0ff", "uv": [4, 4]},
                    "parts": [
                        {"shape": "box", "name": "HoloStage", "pos": [0, 0.4, -14], "size": [34, 0.8, 24], "tex": "circuit", "c1": "#183050", "c2": "#40f0ff", "c3": "#ff50b8", "uv": [3, 2], "tag": "nocol"}
                    ]
                },
                "layout": {
                    "entries": [[0, 0, 1, 34, 180]],
                    "blocks": [
                        {
                            "groups": [[
                                *door_pair(0, 44, "@loc:hotel_vip_wing", 2, 16, 180),
                                npc_item(-18, -12, 37, 45),
                                prop_item(-34, -28, 179, 90),
                                prop_item(24, -26, 180, -45),
                                prop_item(0, -34, 104, 0),
                                prop_item(-36, 16, 103, 90),
                                prop_item(36, 16, 96, -90),
                                light_item(0, 22, 0, 22, 29, 31, 68)
                            ]],
                            "scripts": ["script 1\n  nop_0b()"]
                        },
                        {
                            "groups": [[]],
                            "scripts": ["script 1\n  npc_set_talk(npc=37, conv=@conv:bam_butler, b2=88, b3=0, flag=0)"]
                        }
                    ]
                }
            },
            {
                "id": "hotel_cafeteria",
                "name": {"es": "Cafetería del Hotel", "en": "Hotel Bistro"},
                "template": 31, "alias": 31, "price": 900, "score": 4, "parent": 27, "offered": True,
                "scene": {
                    "name": "HotelCafeteria", "floor_y": 0.0, "size": [96, 26, 86],
                    "sun": [0.45, 0.85, 0.3], "ambient": 0.68,
                    "floor": {"tex": "wood", "c1": "#c48a54", "c2": "#ae7440", "c3": "#7c5028", "uv": [6, 5]},
                    "walls": {"tex": "stucco", "c1": "#f6e6cc", "c2": "#e8d2b0", "c3": "#c49c6c", "trim_color": "#6c4424", "uv": [6, 2]},
                    "ceiling": {"tex": "tile", "c1": "#f6efe4", "c2": "#e8dcc8", "c3": "#c8b8a0", "uv": [4, 4]},
                    "parts": [
                        {"shape": "box", "name": "EspressoBar", "pos": [0, 4, -26], "size": [44, 8, 10], "tex": "wood", "c1": "#6c4224", "c2": "#543218", "c3": "#d8a858", "uv": [4, 1]}
                    ]
                },
                "layout": {
                    "entries": [[0, 0, 1, 30, 180]],
                    "blocks": [
                        {
                            "groups": [[
                                *door_pair(0, 41, "@loc:hotel_vip_wing", 3, 22, 180),
                                npc_item(0, -14, 48, 0),
                                prop_item(-32, -28, 89, 90),
                                prop_item(32, -28, 28, -90),
                                prop_item(-30, 12, 128, 90),
                                prop_item(30, 12, 133, -90),
                                prop_item(-16, -12, 0, 0),
                                prop_item(16, -12, 0, 0),
                                light_item(0, 20, 0, 31, 28, 23, 60)
                            ]],
                            "scripts": ["script 1\n  nop_0b()"]
                        },
                        {
                            "groups": [[]],
                            "scripts": [
                                "script 1\n  if_flag(flag=@flag:hotel_staff_hired, group=1, script=4, else_group=1, else_script=2)",
                                "script 2\n  npc_set_talk(npc=48, conv=@conv:bistro_staff, b2=88, b3=0, flag=0)\n  npc_ask_money(amount=150, npc=48, script=3)",
                                "script 3\n  set_flag(flag=@flag:hotel_staff_hired, value=1)\n  money_add(amount=500)\n  npc_set_talk(npc=48, conv=@conv:bistro_hired, b2=88, b3=0, flag=0)\n  conversation(conv=@conv:bistro_hired, group=1, script=5)",
                                "script 4\n  npc_set_talk(npc=48, conv=@conv:bistro_hired, b2=88, b3=0, flag=0)",
                                "script 5\n  message(msg=@msg:staff_hired, script=0, queued=1)"
                            ]
                        }
                    ]
                }
            },
            {
                "id": "club_plumbob",
                "name": {"es": "Discoteca Club Plumbob", "en": "Club Plumbob Nightclub"},
                "template": 26, "alias": 26, "price": 2200, "score": 7, "parent": 27, "offered": True,
                "scene": {
                    "name": "ClubPlumbob", "floor_y": 0.0, "size": [112, 30, 96],
                    "sun": [0.3, 0.9, 0.25], "ambient": 0.56,
                    "floor": {"tex": "checker", "c1": "#1c1234", "c2": "#48f068", "c3": "#ff38b8", "uv": [8, 7]},
                    "walls": {"tex": "neon", "c1": "#180c2e", "c2": "#ff38b8", "c3": "#48f068", "trim_color": "#48f068", "uv": [6, 2]},
                    "ceiling": {"tex": "metal", "c1": "#120a20", "c2": "#201438", "c3": "#38f068", "uv": [4, 4]},
                    "parts": [
                        {"shape": "box", "name": "DJBooth", "pos": [0, 4.5, -34], "size": [36, 9, 12], "tex": "neon", "c1": "#201040", "c2": "#48f068", "c3": "#38d8ff", "uv": [3, 1]},
                        {"shape": "box", "name": "DanceFloor", "pos": [0, 0.25, 2], "size": [44, 0.5, 36], "tex": "neon", "c1": "#281450", "c2": "#ff40c0", "c3": "#ffe040", "uv": [4, 4], "tag": "nocol"}
                    ]
                },
                "layout": {
                    "entries": [[0, 0, 1, 36, 180]],
                    "blocks": [
                        {
                            "groups": [[
                                *door_pair(0, 46, "@loc:hotel_vip_wing", 4, 20, 180),
                                npc_item(0, -20, 17, 0),
                                prop_item(-22, 0, 178, 90),
                                prop_item(22, 0, 178, -90),
                                prop_item(-18, -28, 28, 0),
                                prop_item(18, -28, 105, 0),
                                prop_item(-40, 22, 136, 90),
                                prop_item(40, 22, 136, -90),
                                orb_item(40, -34, 71, "orb_club_plumbob"),
                                light_item(0, 22, 0, 26, 31, 22, 70),
                                light_item(-30, 16, -20, 31, 16, 28, 42),
                                light_item(30, 16, -20, 16, 31, 28, 42)
                            ]],
                            "scripts": ["script 1\n  nop_0b()"]
                        },
                        {
                            "groups": [
                                [],
                                [
                                    npc_item(-28, 10, 9, 90),
                                    npc_item(28, 10, 7, -90)
                                ]
                            ],
                            "scripts": [
                                "script 1\n  if_time(h1=7, m1=0, h2=19, m2=0, group=1, script=6, else_group=2, else_script=6)",
                                "script 2\n  npc_set_talk(npc=17, conv=@conv:dj_rock, b2=88, b3=0, flag=0)\n  npc_ask_money(amount=200, npc=17, script=3)",
                                "script 3\n  set_flag(flag=@flag:club_party_done, value=1)\n  money_add(amount=700)\n  npc_set_talk(npc=17, conv=@conv:dj_rock_done, b2=88, b3=0, flag=0)\n  conversation(conv=@conv:dj_rock_done, group=1, script=5)",
                                "script 4\n  npc_set_talk(npc=17, conv=@conv:dj_rock_done, b2=88, b3=0, flag=0)",
                                "script 5\n  message(msg=@msg:club_bonus, script=0, queued=1)",
                                "script 6\n  if_flag(flag=@flag:club_party_done, group=1, script=4, else_group=1, else_script=2)"
                            ]
                        }
                    ]
                }
            },
            {
                "id": "hotel_spa_clinic",
                "name": {"es": "Spa y Clínica Bienestar", "en": "Wellness Spa & Clinic"},
                "template": 12, "alias": 12, "price": 1500, "score": 5, "parent": 2, "offered": True,
                "scene": {
                    "name": "HotelSpaClinic", "floor_y": 0.0, "size": [104, 28, 92],
                    "sun": [0.45, 0.88, 0.3], "ambient": 0.68,
                    "floor": {"tex": "tile", "c1": "#d8f0ee", "c2": "#bfe4e0", "c3": "#74b8b4", "uv": [6, 5]},
                    "walls": {"tex": "marble", "c1": "#eef8f8", "c2": "#cde8e6", "c3": "#54b4ac", "trim_color": "#48a8a0", "uv": [6, 2]},
                    "ceiling": {"tex": "tile", "c1": "#f4fcfc", "c2": "#e0f2f0", "c3": "#b8dad8", "uv": [4, 4]},
                    "parts": [
                        {"shape": "box", "name": "SpaPool", "pos": [0, 0.25, -8], "size": [34, 0.5, 22], "tex": "water", "c1": "#38d8e8", "c2": "#20a8c8", "c3": "#c8ffff", "uv": [3, 2], "tag": "nocol"}
                    ]
                },
                "layout": {
                    "entries": [[0, 0, 1, 34, 180]],
                    "blocks": [
                        {
                            "groups": [[
                                *door_pair(0, 44, 2, 5, 8, 180),
                                npc_item(0, -24, 11, 0),
                                prop_item(-34, -22, 182, 90),
                                prop_item(34, -22, 182, -90),
                                prop_item(-34, 12, 183, 90),
                                prop_item(34, 12, 183, -90),
                                prop_item(-18, -32, 177, 0),
                                prop_item(18, -32, 101, 0),
                                orb_item(36, 32, 73, "orb_hotel_spa"),
                                light_item(0, 22, 0, 24, 31, 30, 68)
                            ]],
                            "scripts": ["script 1\n  nop_0b()"]
                        },
                        {
                            "groups": [[]],
                            "scripts": ["script 1\n  npc_set_talk(npc=11, conv=@conv:spa_doc, b2=88, b3=0, flag=0)"]
                        }
                    ]
                }
            },
            # LOC: Ala VIP del Hotel (Grand Corridor connecting 2F Lobby -> 4 VIP Hotel Rooms!)
            {
                "id": "hotel_vip_wing",
                "name": {"es": "Ala VIP del Hotel", "en": "Hotel VIP Wing"},
                "template": 16, "alias": 16, "price": 0, "score": 0,
                "scene": {
                    "name": "HotelVipWing", "floor_y": 0.0, "size": [128, 28, 76],
                    "sun": [0.45, 0.85, 0.3], "ambient": 0.66,
                    "floor": {"tex": "carpet", "c1": "#7e1c34", "c2": "#b88428", "c3": "#f4d878", "uv": [8, 4]},
                    "walls": {"tex": "stripes", "c1": "#f0e2c8", "c2": "#e0cca8", "c3": "#b88838", "trim_color": "#8c5c20", "uv": [8, 2]},
                    "ceiling": {"tex": "marble", "c1": "#f4ece0", "c2": "#e4d6c0", "c3": "#c4a878", "uv": [5, 3]},
                    "parts": [
                        {"shape": "box", "name": "GoldRunner", "pos": [0, 0.2, 0], "size": [116, 0.4, 16], "tex": "carpet", "c1": "#a82440", "c2": "#f0c448", "c3": "#ffffff", "uv": [10, 1], "tag": "nocol"}
                    ]
                },
                "layout": {
                    "entries": [
                        [0, 0, 1, 24, 180],
                        [1, -40, 1, -20, 0],
                        [2, -14, 1, -20, 0],
                        [3, 14, 1, -20, 0],
                        [4, 40, 1, -20, 0],
                        [5, 48, 1, 0, -90]
                    ],
                    "blocks": [
                        {
                            "groups": [[
                                *door_pair(0, 36, 27, 0, 9, 180),
                                *door_pair(-40, -36, "@loc:suite_oasis_real", 0, 3, 0),
                                *door_pair(-14, -36, "@loc:suite_ciber", 0, 16, 0),
                                *door_pair(14, -36, "@loc:hotel_cafeteria", 0, 22, 0),
                                *door_pair(40, -36, "@loc:club_plumbob", 0, 20, 0),
                                *door_pair(62, 0, "@loc:azotea_hotel", 0, 4, -90),
                                prop_item(-54, 10, 99, 90),
                                prop_item(54, 10, 99, -90),
                                prop_item(-54, -10, 14, 90),
                                prop_item(54, -10, 15, -90),
                                orb_item(0, -14, 72, "orb_vip_wing"),
                                light_item(0, 22, 0, 31, 29, 24, 75)
                            ]],
                            "scripts": ["script 1\n  nop_0b()"]
                        },
                        {
                            "groups": [[]],
                            "scripts": [
                                "script 1\n  if_flag(flag=@flag:vip_wing_welcome, group=1, script=0, else_group=1, else_script=2)",
                                "script 2\n  player_control(enable=0)\n  message(msg=@msg:vip_welcome, script=3, queued=1)",
                                "script 3\n  set_flag(flag=@flag:vip_wing_welcome, value=1)\n  player_control(enable=1)"
                            ]
                        }
                    ]
                }
            }
        ],
        "patch_locations": [
            # Loc 27 (SecondFloorLobby): SW empty alcove -> Hotel VIP Wing!
            {
                "location": 27,
                "add_items": [
                    {"block": 0, "group": 0, "type": 4, "x": -38, "y": 0, "z": 2, "fields": {"angle_deg": 0, "dest": "@loc:hotel_vip_wing", "entry": 0, "object": 17, "size_x": 20, "size_y": 6, "size_z": 20}},
                    {"block": 0, "group": 0, "type": 4, "x": -38, "y": 0, "z": 8, "fields": {"angle_deg": 0, "dest": "@loc:hotel_vip_wing", "entry": 0, "object": 30, "size_x": 18, "size_y": 8, "size_z": 18}}
                ]
            },
            # Loc 2 (Atrium): NE empty alcove (Entry 5 at 118,1,-255) -> Wellness Spa & Clinic!
            {
                "location": 2,
                "add_items": [
                    {"block": 0, "group": 0, "type": 4, "x": 128, "y": 0, "z": -271, "fields": {"angle_deg": -45, "dest": "@loc:hotel_spa_clinic", "entry": 0, "object": 8, "size_x": 16, "size_y": 6, "size_z": 16}},
                    {"block": 0, "group": 0, "type": 4, "x": 125, "y": 0, "z": -268, "fields": {"angle_deg": 0, "dest": "@loc:hotel_spa_clinic", "entry": 0, "object": 30, "size_x": 14, "size_y": 8, "size_z": 14}}
                ]
            }
        ],
        "furniture_edits": [
            # Upgrade Penthouse (loc 20) & Deluxe Room (loc 8) starting bed on new games to feel more distinct!
            {"location": 20, "index": 1, "prop": 179},
            {"location": 8, "index": 1, "prop": 116}
        ],
        "boot_tests": [
            {"tag": "vip_wing", "location": "@loc:hotel_vip_wing", "entry": 0},
            {"tag": "club_plumbob", "location": "@loc:club_plumbob", "entry": 0},
            {"tag": "hotel_spa", "location": "@loc:hotel_spa_clinic", "entry": 0}
        ]
    }
    write_manifest("hotel-expansion", pack)


# ---------------------------------------------------------------------------
# 5. Pack: strangetown-finale (Final 8 3D Locations 56..63 -> 30/30 MAX!, Day/Night & Ratman Finale!)
# ---------------------------------------------------------------------------
def build_finale_pack() -> None:
    pack = {
        "id": "strangetown-finale",
        "name": "Strangetown Finale & World Simulation",
        "name_es": "Gran Expansión: Hospital, Mercado, Ruinas y Complejo Omega",
        "version": "2.0.0",
        "category": "expansion",
        "enabled_by_default": true_val(),
        "dependencies": ["strangetown-districts", "player-housing", "hotel-expansion"],
        "description_es": "Completa las 30 localizaciones nuevas del motor (63 en total) añadiendo el Hospital General, Supermercado y Mercado Nocturno (con rutina día/noche y carrito descartado restaurado), Urbanización Abandonada, Ruinas del Desierto, Radio Rareza FM, Azotea Panorámica del Hotel, Gimnasio Músculo Solar y el Complejo Gubernamental Omega con el gran desenlace secreto de Ratman.",
        "highlights_es": [
            "8 nuevas localizaciones 3D hasta el límite de 63 mapas totales del motor",
            "Simulación horaria día/noche (if_time): Supermercado diurno vs Mercado Nocturno clandestino y visitantes nocturnos",
            "Profesiones adicionales: Médico/Enfermero, Dependiente, Fotógrafo/Locutor y Competición Atlética",
            "Gran desenlace secreto en el Complejo Omega (1.500 $) con los archivos ocultos de Ratman y Emperador Xizzle"
        ],
        "flags": [
            "hospital_job_done",
            "ruins_treasure_done",
            "omega_finale_done"
        ],
        "messages": {
            "hospital_reward": {
                "t1": {"es": "¡Guardia médica completada! La Dra. Nieves Pesas te entrega 500 $ por curar la epidemia de hipo radiactivo.", "en": "Hospital shift complete! Dr. Misty Waters pays you $500."}
            },
            "market_reward": {
                "t1": {"es": "¡Turno de dependiente completado en el Supermercado! Recibes 350 $ de salario y bono de caja.", "en": "Supermarket clerk shift complete! You earned $350."}
            },
            "ruins_reward": {
                "t1": {"es": "¡Tesoro antiguo descubierto en las Ruinas del Desierto! Lord Topo y Horus comparten contigo 650 $ en oro faraónico.", "en": "Ancient treasure uncovered! You earn $650 from the Desert Ruins."}
            },
            "radio_reward": {
                "t1": {"es": "¡Reportaje fotográfico y programa emitido en Radio Rareza FM! Marvin Serenata te abona 450 $ por la exclusiva.", "en": "Photo shoot & broadcast aired on Radio Strangetown FM! Earned $450."}
            },
            "gym_reward": {
                "t1": {"es": "¡Campeón del Circuito Músculo Solar! Tanque Reclutas te otorga la medalla y 500 $ del premio deportivo.", "en": "Solar Muscle Fitness Champion! Tank Grunt awards you $500."}
            },
            "omega_reward": {
                "t1": {"es": "¡ARCHIVO OMEGA COMPLETADO! Has descubierto el cuartel secreto de Ratman y la conspiración municipal de Las Rarezas. Recibes 1.500 $ y el rango de Leyenda de Las Rarezas.", "en": "OMEGA FILE COMPLETE! You uncovered Ratman's secret HQ and earn $1,500!"}
            },
            "abandoned_clue": {
                "t1": {"es": "Urbanización Abandonada Vista Cactus: el Ayuntamiento recalificó estos solares tras descubrir túneles de Ratman bajo el desierto.", "en": "Abandoned Vista Cactus Suburb: City Hall condemned this block after discovering underground tunnels."}
            }
        },
        "conversations": {
            "hospital_doc": [
                {"speaker": 11, "text": {"es": "¡Menos mal que llegas al Hospital General! Tenemos media plaza con hipo fluorescente por beber zarzaparrilla caducada.", "en": "Thank goodness you're at General Hospital! Half the town has glowing hiccups."}},
                {"speaker": 11, "text": {"es": "Si ayudas a financiar 30 $ en suero anti-rarezas y haces esta guardia conmigo, el hospital paga 500 $ al momento.", "en": "Cover $30 in antidote supplies and help this shift for $500 cash!"}}
            ],
            "hospital_done": [
                {"speaker": 11, "text": {"es": "¡Pacientes estabilizados y sin brillo en la oscuridad! Aquí tienes tus 500 $, doctor honoris causa.", "en": "Patients stabilized! Here is your $500."}}
            ],
            "market_day": [
                {"speaker": 44, "text": {"es": "¡Bienvenido al Supermercado de Las Rarezas! De día vendemos provisiones frescas y hasta hemos rescatado los carritos de compra del almacén.", "en": "Welcome to Strangetown Supermarket! Fresh groceries by day!"}},
                {"speaker": 44, "text": {"es": "Si cubres el turno de caja poniendo 25 $ de cambio inicial, al cerrar te llevas 350 $ de sueldo. Ah, y ten cuidado de noche: ¡aquí se cuela el mercado negro!", "en": "Work a clerk shift with $25 register float to earn $350. Watch out at night - the black market sneaks in!"}}
            ],
            "market_night": [
                {"speaker": 8, "text": {"es": "Shhh... Entre las 19:00 y las 07:00 el Supermercado se convierte en el Mercado Nocturno de Giuseppi Ruedi.", "en": "Shhh... Between 7 PM and 7 AM this becomes Giuseppi's Night Market."}},
                {"speaker": 25, "text": {"es": "Soy Tommy el Dedos. Si buscas chollos raros o pistas sobre Vista Cactus, vuelve también por la Urbanización Abandonada.", "en": "Tommy the Toe here. Check out the Abandoned Suburb if you want dirt on City Hall."}}
            ],
            "abandoned_gang": [
                {"speaker": 25, "text": {"es": "¡Eh! ¿Qué haces husmeando en la Urbanización Abandonada Vista Cactus? Aquí nos escondemos Andrés Incendio y yo.", "en": "Hey! Snooping around Abandoned Vista Cactus?"}},
                {"speaker": 29, "text": {"es": "Te cuento un secreto: el Ayuntamiento cerró estas casas porque debajo pasa el conducto de energía que alimenta el Complejo Omega.", "en": "City Hall abandoned these houses because the Omega Complex power conduit runs right underneath!"}}
            ],
            "ruins_expedition": [
                {"speaker": 12, "text": {"es": "¡Ajá! Soy Lord Topo. Junto a Horus hemos excavado estas Ruinas del Desierto bajo el Oasis.", "en": "Aha! Lord Mole here! Horus and I excavated these Desert Ruins beneath the Oasis."}},
                {"speaker": 13, "text": {"es": "Si aportas 60 $ para antorchas y poleas, abriremos el sarcófago del tesoro juntos y te llevarás 650 $ en reliquias.", "en": "Chip in $60 for torches and pulleys to claim $650 in ancient treasure!"}}
            ],
            "ruins_done": [
                {"speaker": 12, "text": {"es": "¡Magnífica expedición! Con este hallazgo ya tienes fondos de sobra para mejorar el hotel o comprar una casa.", "en": "Splendid expedition! Enjoy your ancient treasure!"}}
            ],
            "radio_gig": [
                {"speaker": 46, "text": {"es": "¡Estás en directo en Radio Rareza FM! Soy Marvin Serenata y este es nuestro estudio musical y fotográfico.", "en": "You're live on Radio Strangetown FM! Marvin Serenata here!"}},
                {"speaker": 46, "text": {"es": "Necesitamos un fotógrafo y técnico de sonido hoy: aporta 35 $ para revelado y te pagamos 450 $ por el reportaje completo.", "en": "Pitch in $35 for film developing and earn $450 for the photo & audio feature!"}}
            ],
            "rooftop_xizzle": [
                {"speaker": 14, "text": {"es": "¡Saludos desde la Azotea Panorámica del Hotel! Soy Alfred Óptimo supervisando el helipuerto y los cielos de Las Rarezas.", "en": "Greetings from the Hotel Panoramic Rooftop! Optimum Alfred scanning the skies!"}},
                {"speaker": 1, "text": {"es": "¡MUAHAHAHA! ¡Soy el Emperador Xizzle! Observad mi retorno nocturno... bueno, cuando termine de admirar las vistas de tu hotel de cinco estrellas.", "en": "MUAHAHAHA! Emperor Xizzle returns - right after admiring your five-star hotel view!"}}
            ],
            "gym_comp": [
                {"speaker": 19, "text": {"es": "¡A sudar la gota gorda en el Gimnasio Músculo Solar! Si te inscribes al circuito atlético por 45 $, el ganador se lleva 500 $.", "en": "Time to sweat at Solar Muscle Gym! Enter the fitness circuit for $45 to win $500!"}}
            ],
            "omega_finale": [
                {"speaker": 39, "text": {"es": "ACCESO AUTORIZADO. Unidad EEP-5000 del Complejo Gubernamental Omega. Has encontrado el cuartel definitivo de Ratman.", "en": "ACCESS GRANTED. Unit EEP-5000 of Government Complex Omega. Welcome to Ratman's ultimate HQ."}},
                {"speaker": 15, "text": {"es": "¡Lo conseguiste! Soy Penélope Rojj. Desde aquí se controla toda la red secreta de túneles, el Sector 51 y las reservas de Las Rarezas.", "en": "You made it! Penelope Redd here. Every secret tunnel and Sector 51 links right here."}},
                {"speaker": 15, "text": {"es": "Por completar la gran investigación de Expanded Edition te otorgamos la recompensa secreta de 1.500 $. ¡Las Rarezas nunca volverá a ser igual!", "en": "For solving the Expanded Edition mystery, take this $1,500 secret reward!"}}
            ]
        },
        "new_locations": [
            # LOC 56: Hospital General de Las Rarezas
            {
                "id": "hospital_rarezas",
                "name": {"es": "Hospital General", "en": "General Hospital"},
                "template": 12, "alias": 12, "price": 0, "score": 0,
                "scene": {
                    "name": "HospitalGeneral", "floor_y": 0.0, "size": [104, 28, 92],
                    "sun": [0.45, 0.88, 0.3], "ambient": 0.72,
                    "floor": {"tex": "tile", "c1": "#f0f8f8", "c2": "#dceeed", "c3": "#88c8c4", "uv": [7, 6]},
                    "walls": {"tex": "stucco", "c1": "#f6fcfc", "c2": "#e2f2f2", "c3": "#e84848", "trim_color": "#e84848", "uv": [6, 2]},
                    "ceiling": {"tex": "tile", "c1": "#ffffff", "c2": "#eef6f6", "c3": "#c4dada", "uv": [4, 4]},
                    "parts": [
                        {"shape": "box", "name": "ReceptionDesk", "pos": [0, 4, -26], "size": [34, 8, 10], "tex": "marble", "c1": "#ffffff", "c2": "#d4f0ee", "c3": "#e84848", "uv": [3, 1]},
                        {"shape": "box", "name": "RedCrossH", "pos": [0, 17, -45.5], "size": [12, 3.5, 1], "color": "#e83030", "tag": "nocol"},
                        {"shape": "box", "name": "RedCrossV", "pos": [0, 17, -45.5], "size": [3.5, 12, 1], "color": "#e83030", "tag": "nocol"}
                    ]
                },
                "layout": {
                    "entries": [[0, 0, 1, 34, 180]],
                    "blocks": [
                        {
                            "groups": [[
                                *door_pair(0, 44, "@loc:avenida_rarezas", 6, 8, 180),
                                npc_item(0, -14, 11, 0),
                                prop_item(-36, -22, 179, 90),
                                prop_item(-36, 8, 179, 90),
                                prop_item(36, -22, 179, -90),
                                prop_item(36, 12, 239, -90),
                                prop_item(-18, -32, 103, 0),
                                prop_item(18, -32, 149, 0),
                                light_item(0, 22, 0, 31, 31, 31, 70)
                            ]],
                            "scripts": ["script 1\n  nop_0b()"]
                        },
                        {
                            "groups": [[]],
                            "scripts": [
                                "script 1\n  if_flag(flag=@flag:hospital_job_done, group=1, script=4, else_group=1, else_script=2)",
                                "script 2\n  npc_set_talk(npc=11, conv=@conv:hospital_doc, b2=88, b3=0, flag=0)\n  npc_ask_money(amount=30, npc=11, script=3)",
                                "script 3\n  set_flag(flag=@flag:hospital_job_done, value=1)\n  money_add(amount=500)\n  npc_set_talk(npc=11, conv=@conv:hospital_done, b2=88, b3=0, flag=0)\n  conversation(conv=@conv:hospital_done, group=1, script=5)",
                                "script 4\n  npc_set_talk(npc=11, conv=@conv:hospital_done, b2=88, b3=0, flag=0)",
                                "script 5\n  message(msg=@msg:hospital_reward, script=0, queued=1)"
                            ]
                        }
                    ]
                }
            },
            # LOC 57: Supermercado y Mercado Nocturno (Day/Night + Cut Prop 282 SCart!)
            {
                "id": "supermercado_mercado",
                "name": {"es": "Supermercado y Mercado", "en": "Supermarket & Night Market"},
                "template": 31, "alias": 31, "price": 0, "score": 0,
                "scene": {
                    "name": "SupermercadoRarezas", "floor_y": 0.0, "size": [108, 28, 96],
                    "sun": [0.45, 0.88, 0.3], "ambient": 0.68,
                    "floor": {"tex": "checker", "c1": "#f4f2e8", "c2": "#dce6d4", "c3": "#8ca87c", "uv": [8, 7]},
                    "walls": {"tex": "stripes", "c1": "#f8f4e0", "c2": "#48b058", "c3": "#f0a028", "trim_color": "#48b058", "uv": [7, 2]},
                    "ceiling": {"tex": "tile", "c1": "#f6f6f0", "c2": "#e6e8dc", "c3": "#c4c8bc", "uv": [4, 4]},
                    "parts": [
                        {"shape": "box", "name": "AisleL", "pos": [-28, 6, -8], "size": [8, 12, 44], "tex": "books", "c1": "#e85038", "c2": "#f0c030", "c3": "#389848", "uv": [4, 2]},
                        {"shape": "box", "name": "AisleR", "pos": [28, 6, -8], "size": [8, 12, 44], "tex": "books", "c1": "#3888d8", "c2": "#f0a030", "c3": "#d84080", "uv": [4, 2]},
                        {"shape": "box", "name": "CheckoutCounter", "pos": [0, 4, -34], "size": [32, 8, 10], "tex": "metal", "c1": "#40a858", "c2": "#308844", "c3": "#f8e048", "uv": [3, 1]}
                    ]
                },
                "layout": {
                    "entries": [[0, 0, 1, 36, 180]],
                    "blocks": [
                        {
                            "groups": [[
                                *door_pair(0, 46, "@loc:avenida_rarezas", 7, 21, 180),
                                prop_item(-36, 30, 13, 90),
                                prop_item(-24, 30, 55, 90),
                                prop_item(-44, -22, 89, 90),
                                prop_item(-44, 4, 86, 90),
                                prop_item(44, -22, 83, -90),
                                prop_item(44, 4, 35, -90),
                                prop_item(14, -24, 25, 0),
                                prop_item(-14, -24, 25, 0),
                                light_item(0, 22, 0, 31, 31, 28, 70)
                            ]],
                            "scripts": ["script 1\n  nop_0b()"]
                        },
                        {
                            "groups": [
                                [
                                    npc_item(0, -20, 44, 0)
                                ],
                                [
                                    npc_item(-12, -16, 8, 30),
                                    npc_item(14, -14, 25, -30),
                                    prop_item(0, -10, 34, 0)
                                ]
                            ],
                            "scripts": [
                                "script 1\n  if_time(h1=7, m1=0, h2=19, m2=0, group=1, script=2, else_group=2, else_script=4)",
                                "script 2\n  npc_set_talk(npc=44, conv=@conv:market_day, b2=88, b3=0, flag=0)\n  npc_ask_money(amount=25, npc=44, script=3)",
                                "script 3\n  money_add(amount=350)\n  message(msg=@msg:market_reward, script=0, queued=1)",
                                "script 4\n  npc_set_talk(npc=8, conv=@conv:market_night, b2=88, b3=0, flag=0)\n  npc_set_talk(npc=25, conv=@conv:market_night, b2=88, b3=0, flag=0)"
                            ]
                        }
                    ]
                }
            },
            # LOC 58: Urbanización Abandonada "Vista Cactus"
            {
                "id": "urbanizacion_abandonada",
                "name": {"es": "Urbanización Abandonada", "en": "Abandoned Suburb"},
                "template": 28, "alias": 9, "price": 0, "score": 0,
                "scene": {
                    "name": "VistaCactusAbandonada", "floor_y": 0.0, "size": [128, 30, 114], "open_sky": True,
                    "sun": [0.45, 0.78, 0.3], "ambient": 0.54,
                    "floor": {"tex": "sand", "c1": "#c4a87c", "c2": "#a88c62", "c3": "#7c6648", "uv": [8, 7]},
                    "walls": {"tex": "brick", "c1": "#9e7c64", "c2": "#84644e", "c3": "#584234", "uv": [8, 2]},
                    "parts": [
                        {"shape": "box", "name": "CrackedRoad", "pos": [0, 0.2, 0], "size": [28, 0.4, 108], "tex": "asphalt", "c1": "#5a5452", "c2": "#484240", "c3": "#b89c54", "uv": [2, 7], "tag": "nocol"},
                        {"shape": "box", "name": "RuinedHouseW", "pos": [-42, 8, -24], "size": [24, 16, 22], "tex": "stucco", "c1": "#b8a48c", "c2": "#9c8870", "c3": "#6c5c4c", "uv": [3, 2]},
                        {"shape": "box", "name": "RuinedHouseE", "pos": [42, 7, -18], "size": [24, 14, 20], "tex": "stucco", "c1": "#a89888", "c2": "#8c7c6c", "c3": "#64584c", "uv": [3, 2]}
                    ]
                },
                "layout": {
                    "entries": [[0, 0, 1, 42, 180]],
                    "blocks": [
                        {
                            "groups": [[
                                *door_pair(0, 54, "@loc:barrio_residencial", 2, 26, 180),
                                *door_pair(0, -54, 9, 0, 26, 0),
                                npc_item(-18, -8, 25, 45),
                                npc_item(18, -14, 29, -45),
                                prop_item(-22, 18, 41, 130),
                                prop_item(24, 20, 43, 0),
                                prop_item(-14, -30, 8, 0),
                                prop_item(16, -28, 7, 0),
                                prop_item(36, 30, 32, 0),
                                light_item(0, 24, 0, 30, 26, 22, 75)
                            ]],
                            "scripts": ["script 1\n  nop_0b()"]
                        },
                        {
                            "groups": [[trig_item(0, 10, 2, sx=24, sz=14, repeat=0)]],
                            "scripts": [
                                "script 1\n  npc_set_talk(npc=25, conv=@conv:abandoned_gang, b2=88, b3=0, flag=0)\n  npc_set_talk(npc=29, conv=@conv:abandoned_gang, b2=88, b3=0, flag=0)",
                                "script 2\n  message(msg=@msg:abandoned_clue, script=0, queued=1)"
                            ]
                        }
                    ]
                }
            },
            # LOC 59: Ruinas y Cuevas del Desierto
            {
                "id": "ruinas_desierto",
                "name": {"es": "Ruinas del Desierto", "en": "Desert Ruins & Caves"},
                "template": 21, "alias": 21, "price": 0, "score": 0,
                "scene": {
                    "name": "RuinasDesierto", "floor_y": 0.0, "size": [116, 32, 104],
                    "sun": [0.4, 0.8, 0.3], "ambient": 0.54,
                    "floor": {"tex": "sand", "c1": "#d4ae6c", "c2": "#bc9250", "c3": "#8c6834", "uv": [7, 6]},
                    "walls": {"tex": "stone", "c1": "#b89058", "c2": "#9c7642", "c3": "#6c4e28", "trim_color": "#d8a838", "uv": [7, 2]},
                    "ceiling": {"tex": "stone", "c1": "#4c3c28", "c2": "#382c1c", "c3": "#241c12", "uv": [4, 4]},
                    "parts": [
                        {"shape": "prism", "name": "TempleAltar", "pos": [0, 8, -32], "size": [26, 16, 22], "tex": "stone", "c1": "#d8b468", "c2": "#b89044", "c3": "#886428"},
                        {"shape": "cyl", "name": "RuinsCol1", "pos": [-30, 14, -14], "r": 3.0, "h": 28, "tex": "stone", "c1": "#ccb078", "c2": "#ae9058", "c3": "#745c34"},
                        {"shape": "cyl", "name": "RuinsCol2", "pos": [30, 14, -14], "r": 3.0, "h": 28, "tex": "stone", "c1": "#ccb078", "c2": "#ae9058", "c3": "#745c34"}
                    ]
                },
                "layout": {
                    "entries": [[0, 0, 1, 38, 180]],
                    "blocks": [
                        {
                            "groups": [[
                                *door_pair(0, 50, "@loc:oasis_palmeras", 2, 28, 180),
                                *door_pair(-54, 0, "@loc:mina_abandonada", 0, 28, 90),
                                npc_item(-14, -8, 12, 30),
                                npc_item(14, -8, 13, -30),
                                prop_item(-34, -32, 36, 45),
                                prop_item(34, -32, 42, -45),
                                prop_item(0, 10, 37, 0),
                                prop_item(-36, 24, 25, 0),
                                prop_item(36, 24, 100, 0),
                                light_item(0, 20, -10, 31, 26, 16, 70)
                            ]],
                            "scripts": ["script 1\n  nop_0b()"]
                        },
                        {
                            "groups": [[]],
                            "scripts": [
                                "script 1\n  if_flag(flag=@flag:ruins_treasure_done, group=1, script=4, else_group=1, else_script=2)",
                                "script 2\n  npc_set_talk(npc=12, conv=@conv:ruins_expedition, b2=88, b3=0, flag=0)\n  npc_ask_money(amount=60, npc=12, script=3)",
                                "script 3\n  set_flag(flag=@flag:ruins_treasure_done, value=1)\n  money_add(amount=650)\n  npc_set_talk(npc=12, conv=@conv:ruins_done, b2=88, b3=0, flag=0)\n  conversation(conv=@conv:ruins_done, group=1, script=5)",
                                "script 4\n  npc_set_talk(npc=12, conv=@conv:ruins_done, b2=88, b3=0, flag=0)",
                                "script 5\n  message(msg=@msg:ruins_reward, script=0, queued=1)"
                            ]
                        }
                    ]
                }
            },
            # LOC 60: Radio Rareza FM y Estudio Fotográfico
            {
                "id": "radio_rareza",
                "name": {"es": "Radio Rareza FM", "en": "Strangetown Radio FM"},
                "template": 26, "alias": 26, "price": 0, "score": 0,
                "scene": {
                    "name": "RadioRarezaFM", "floor_y": 0.0, "size": [100, 28, 88],
                    "sun": [0.4, 0.85, 0.3], "ambient": 0.62,
                    "floor": {"tex": "wood", "c1": "#8e5c34", "c2": "#764a28", "c3": "#4c2e16", "uv": [6, 5]},
                    "walls": {"tex": "stripes", "c1": "#2c2440", "c2": "#3e325c", "c3": "#ff9028", "trim_color": "#ff9028", "uv": [6, 2]},
                    "ceiling": {"tex": "metal", "c1": "#1c182c", "c2": "#28223e", "c3": "#403860", "uv": [4, 4]},
                    "parts": [
                        {"shape": "box", "name": "StudioDesk", "pos": [0, 4, -26], "size": [38, 8, 10], "tex": "metal", "c1": "#384050", "c2": "#28303e", "c3": "#ff8820", "uv": [3, 1]},
                        {"shape": "box", "name": "OnAirSign", "pos": [0, 17, -43.5], "size": [28, 6, 1], "color": "#ff3030", "tag": "nocol"}
                    ]
                },
                "layout": {
                    "entries": [[0, 0, 1, 32, 180]],
                    "blocks": [
                        {
                            "groups": [[
                                *door_pair(0, 42, "@loc:parque_autobuses", 1, 20, 180),
                                npc_item(-10, -14, 46, 0),
                                npc_item(24, 12, 18, -90),
                                prop_item(-22, -26, 28, 0),
                                prop_item(22, -26, 103, 0),
                                prop_item(-36, -4, 17, 90),
                                prop_item(-36, 18, 19, 90),
                                prop_item(36, -14, 40, -90),
                                prop_item(36, 24, 15, -90),
                                light_item(0, 22, 0, 31, 26, 20, 65)
                            ]],
                            "scripts": ["script 1\n  nop_0b()"]
                        },
                        {
                            "groups": [[]],
                            "scripts": [
                                "script 1\n  npc_set_talk(npc=46, conv=@conv:radio_gig, b2=88, b3=0, flag=0)\n  npc_ask_money(amount=35, npc=46, script=2)",
                                "script 2\n  money_add(amount=450)\n  message(msg=@msg:radio_reward, script=0, queued=1)"
                            ]
                        }
                    ]
                }
            },
            # LOC 61: Azotea Panorámica y Helipuerto del Hotel (Day/Night Xizzle cameo!)
            {
                "id": "azotea_hotel",
                "name": {"es": "Azotea Panorámica", "en": "Hotel Panoramic Rooftop"},
                "template": 16, "alias": 5, "price": 0, "score": 0,
                "scene": {
                    "name": "AzoteaHotel", "floor_y": 0.0, "size": [120, 12, 104], "open_sky": True,
                    "sun": [0.5, 0.9, 0.3], "ambient": 0.68,
                    "floor": {"tex": "tile", "c1": "#8c94a0", "c2": "#767e8a", "c3": "#4c5460", "uv": [8, 7]},
                    "walls": {"tex": "metal", "c1": "#687484", "c2": "#546070", "c3": "#f0c838", "trim_color": "#f0c838", "uv": [8, 1]},
                    "parts": [
                        {"shape": "box", "name": "Helipad", "pos": [0, 0.3, -12], "size": [42, 0.6, 42], "tex": "asphalt", "c1": "#3a3e48", "c2": "#2c3038", "c3": "#f8d430", "uv": [2, 2], "tag": "nocol"}
                    ]
                },
                "layout": {
                    "entries": [[0, 0, 1, 38, 180]],
                    "blocks": [
                        {
                            "groups": [[
                                *door_pair(0, 50, "@loc:hotel_vip_wing", 5, 4, 180),
                                npc_item(-18, -14, 14, 45),
                                prop_item(-40, 14, 56, 90),
                                prop_item(-40, -6, 56, 90),
                                prop_item(38, -22, 180, -45),
                                prop_item(38, 16, 177, -90),
                                prop_item(-36, -34, 40, 45),
                                light_item(0, 18, -10, 30, 28, 31, 75)
                            ]],
                            "scripts": ["script 1\n  nop_0b()"]
                        },
                        {
                            "groups": [
                                [],
                                [
                                    npc_item(16, -14, 1, -45)
                                ]
                            ],
                            "scripts": [
                                "script 1\n  npc_set_talk(npc=14, conv=@conv:rooftop_xizzle, b2=88, b3=0, flag=0)\n  if_time(h1=7, m1=0, h2=19, m2=0, group=1, script=0, else_group=2, else_script=2)",
                                "script 2\n  npc_set_talk(npc=1, conv=@conv:rooftop_xizzle, b2=88, b3=0, flag=0)"
                            ]
                        }
                    ]
                }
            },
            # LOC 62: Gimnasio y Dojo "Músculo Solar"
            {
                "id": "gimnasio_solar",
                "name": {"es": "Gimnasio Músculo Solar", "en": "Solar Muscle Gym"},
                "template": 12, "alias": 12, "price": 0, "score": 0,
                "scene": {
                    "name": "GimnasioSolar", "floor_y": 0.0, "size": [104, 28, 92],
                    "sun": [0.45, 0.88, 0.3], "ambient": 0.66,
                    "floor": {"tex": "carpet", "c1": "#2860a8", "c2": "#1e4c88", "c3": "#f8d038", "uv": [7, 6]},
                    "walls": {"tex": "stripes", "c1": "#f0ece0", "c2": "#e87828", "c3": "#2860a8", "trim_color": "#e87828", "uv": [6, 2]},
                    "ceiling": {"tex": "metal", "c1": "#dce2ea", "c2": "#c4ccd8", "c3": "#98a4b4", "uv": [4, 4]},
                    "parts": [
                        {"shape": "box", "name": "TrainingMat", "pos": [0, 0.25, -4], "size": [44, 0.5, 34], "tex": "checker", "c1": "#e84838", "c2": "#f8c838", "c3": "#202020", "uv": [4, 3], "tag": "nocol"}
                    ]
                },
                "layout": {
                    "entries": [[0, 0, 1, 34, 180]],
                    "blocks": [
                        {
                            "groups": [[
                                *door_pair(0, 44, "@loc:parque_autobuses", 2, 8, 180),
                                npc_item(0, -18, 19, 0),
                                prop_item(-36, -24, 183, 90),
                                prop_item(-36, -4, 183, 90),
                                prop_item(36, -24, 183, -90),
                                prop_item(36, -4, 183, -90),
                                prop_item(-34, 20, 178, 90),
                                prop_item(34, 20, 197, -90),
                                prop_item(18, -36, 246, 0),
                                prop_item(-18, -36, 247, 0),
                                light_item(0, 22, 0, 31, 29, 25, 68)
                            ]],
                            "scripts": ["script 1\n  nop_0b()"]
                        },
                        {
                            "groups": [[]],
                            "scripts": [
                                "script 1\n  npc_set_talk(npc=19, conv=@conv:gym_comp, b2=88, b3=0, flag=0)\n  npc_ask_money(amount=45, npc=19, script=2)",
                                "script 2\n  money_add(amount=500)\n  message(msg=@msg:gym_reward, script=0, queued=1)"
                            ]
                        }
                    ]
                }
            },
            # LOC 63: Complejo Gubernamental Omega / Cuartel Secreto de Ratman (GRAN FINAL!)
            {
                "id": "complejo_omega",
                "name": {"es": "Complejo Omega (Ratman)", "en": "Omega Complex (Ratman HQ)"},
                "template": 0, "alias": 0, "price": 0, "score": 0,
                "scene": {
                    "name": "ComplejoOmega", "floor_y": 0.0, "size": [116, 32, 104],
                    "sun": [0.35, 0.9, 0.25], "ambient": 0.56,
                    "floor": {"tex": "circuit", "c1": "#181828", "c2": "#ff3848", "c3": "#40e8ff", "uv": [7, 6]},
                    "walls": {"tex": "metal", "c1": "#2a3040", "c2": "#1c202e", "c3": "#ff4048", "trim_color": "#ff3848", "uv": [7, 2]},
                    "ceiling": {"tex": "circuit", "c1": "#121420", "c2": "#38c8ff", "c3": "#ff4048", "uv": [4, 4]},
                    "parts": [
                        {"shape": "box", "name": "OmegaCore", "pos": [0, 10, -38], "size": [36, 20, 10], "tex": "neon", "c1": "#181030", "c2": "#ff3040", "c3": "#40f0ff", "uv": [4, 2]},
                        {"shape": "cyl", "name": "CorePillarL", "pos": [-32, 15, -20], "r": 3.0, "h": 30, "tex": "neon", "c1": "#201838", "c2": "#40e8ff", "c3": "#ff4050", "tag": "nocol"},
                        {"shape": "cyl", "name": "CorePillarR", "pos": [32, 15, -20], "r": 3.0, "h": 30, "tex": "neon", "c1": "#201838", "c2": "#40e8ff", "c3": "#ff4050", "tag": "nocol"}
                    ]
                },
                "layout": {
                    "entries": [
                        [0, 0, 1, 38, 180],
                        [1, -38, 1, 0, 90]
                    ],
                    "blocks": [
                        {
                            "groups": [[
                                *door_pair(0, 50, "@loc:sector_51", 1, 29, 180),
                                *door_pair(-54, 0, "@loc:bunker_42", 1, 23, 90),
                                npc_item(-14, -14, 39, 30),
                                npc_item(14, -14, 15, -30),
                                prop_item(0, -18, 53, 0),
                                prop_item(-36, -34, 5, 45),
                                prop_item(36, -34, 5, -45),
                                prop_item(-38, 22, 47, 90),
                                prop_item(38, 22, 48, -90),
                                prop_item(0, 20, 46, 180),
                                prop_item(36, -4, 103, -90),
                                prop_item(-36, -4, 52, 90),
                                light_item(0, 24, -10, 31, 18, 24, 75),
                                light_item(0, 18, 20, 20, 28, 31, 55)
                            ]],
                            "scripts": ["script 1\n  nop_0b()"]
                        },
                        {
                            "groups": [[]],
                            "scripts": [
                                "script 1\n  if_flag(flag=@flag:omega_finale_done, group=1, script=4, else_group=1, else_script=2)",
                                "script 2\n  set_flag(flag=@flag:omega_finale_done, value=1)\n  money_add(amount=1500)\n  npc_set_talk(npc=15, conv=@conv:omega_finale, b2=88, b3=0, flag=0)\n  npc_set_talk(npc=39, conv=@conv:omega_finale, b2=88, b3=0, flag=0)\n  conversation(conv=@conv:omega_finale, group=1, script=3)",
                                "script 3\n  message(msg=@msg:omega_reward, script=0, queued=1)",
                                "script 4\n  npc_set_talk(npc=15, conv=@conv:omega_finale, b2=88, b3=0, flag=0)\n  npc_set_talk(npc=39, conv=@conv:omega_finale, b2=88, b3=0, flag=0)"
                            ]
                        }
                    ]
                }
            }
        ],
        "boot_tests": [
            {"tag": "hospital", "location": "@loc:hospital_rarezas", "entry": 0},
            {"tag": "supermercado", "location": "@loc:supermercado_mercado", "entry": 0},
            {"tag": "ruinas", "location": "@loc:ruinas_desierto", "entry": 0},
            {"tag": "azotea", "location": "@loc:azotea_hotel", "entry": 0},
            {"tag": "omega", "location": "@loc:complejo_omega", "entry": 0}
        ]
    }
    write_manifest("strangetown-finale", pack)


def true_val() -> bool:
    return True


if __name__ == "__main__":
    update_arcade_pack()
    build_districts_pack()
    build_housing_pack()
    build_hotel_pack()
    build_finale_pack()
    print("All 5 expansion packs (30/30 new locations!) generated cleanly!")
