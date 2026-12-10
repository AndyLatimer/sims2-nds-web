extends SceneTree
## Dump props (0..330), objects (0..29), NPCs (0..62), and locations' music/models to JSON.
##   godot --headless --path <editor>/godot --script res://s2x/dump_catalog.gd -- rom.nds out.json

func _init() -> void:
	var args := OS.get_cmdline_user_args()
	var gd := GameData.new()
	if not gd.open(args[0]):
		printerr("cannot open: ", gd.error)
		quit(2)
		return
	var furn := RoomFurn.new(gd)
	var out := {"props": [], "objects": [], "npcs": [], "loc_music": [], "rooms_furn": []}
	for p in GameData.N_PROPS:
		var info := gd.info_prop(p)
		var name_en := gd.text(info.text, "en") if info.text < gd.bank("en").count() else ""
		var name_es := gd.text(info.text, "es") if info.text < gd.bank("es").count() else ""
		var mdl_entry := gd.u16(GameData.PROP_MODELS + 8 * p + 4)
		var mdl_name := _bmd0_name(gd, mdl_entry)
		out.props.append({
			"id": p, "model": mdl_name, "bmd0": mdl_entry,
			"en": name_en, "es": name_es, "price": info.price,
			"is_furn": furn.is_furniture(p),
			"wall": furn.placement(p)[0] if furn.is_furniture(p) else false
		})
	for o in GameData.N_OBJECTS:
		var mdl_entry := gd.u16(GameData.OBJECT_MODELS + 8 * o + 4)
		out.objects.append({"id": o, "model": _bmd0_name(gd, mdl_entry), "bmd0": mdl_entry})
	for n in GameData.N_NPCS:
		var mdl_entry := gd.u16(GameData.NPC_MODELS + 8 * n + 4)
		var name_en := gd.text(GameData.NPC_NAME_BASE + n, "en") if n < 57 else gd.text(GameData.NPC_NAME_BASE + n, "en")
		var name_es := gd.text(GameData.NPC_NAME_BASE + n, "es")
		out.npcs.append({"id": n, "model": _bmd0_name(gd, mdl_entry), "bmd0": mdl_entry, "en": name_en, "es": name_es})
	for L in gd.locations:
		var rec: int = L.record
		var mus := []
		for k in 4:
			mus.append(gd.u16(rec + 6 + 2 * k))
		out.loc_music.append({"id": L.location, "en": L.place, "music": mus})
	var f := FileAccess.open(args[1], FileAccess.WRITE)
	f.store_string(JSON.stringify(out, "  "))
	f.close()
	print("catalog written: ", args[1])
	quit(0)


func _bmd0_name(gd: GameData, entry: int) -> String:
	if entry >= gd.rombin.count():
		return ""
	var d := gd.rombin.data(entry)
	if d.size() < 0x40 or d.slice(0, 4).get_string_from_ascii() != "BMD0":
		return ""
	var mdl_off := d.decode_u32(0x10)
	if mdl_off + 0x20 > d.size():
		return ""
	# MDL0 dict at mdl_off + 8: header 12 + count(1) + ... standard Nitro dict entry name is 16 bytes at end
	var dict_off := mdl_off + 8
	var cnt := d[dict_off + 1]
	if cnt == 0:
		return ""
	var data_off := dict_off + d.decode_u16(dict_off + 2)
	var names_off := dict_off + d.decode_u16(dict_off + 12 + 4 * cnt) # fallback
	# Safer: read via Nsbmd or scan MDL0
	var p := dict_off + 4 + 4 + 4 * (cnt + 1) + 4 + cnt * 4
	if p + 16 <= d.size():
		var raw := d.slice(p, p + 16)
		var zero := raw.find(0)
		if zero >= 0:
			raw = raw.slice(0, zero)
		return raw.get_string_from_ascii()
	return ""
