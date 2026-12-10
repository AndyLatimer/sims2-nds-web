extends SceneTree
## Sims DS Expansion Toolkit - structure analysis (pipeline step 4).
##   godot --headless --path <editor>/godot --script res://s2x/analyze.gd -- rom.nds out.json
## Dumps: locations (name en/es, entry points, block counts, doors), NPC usage and names, prop usage,
## story flags used by scripts, goals, conversations / messages count, and the candidates for unused content.

func _init() -> void:
	var args := OS.get_cmdline_user_args()
	var gd := GameData.new()
	if not gd.open(args[0]):
		printerr("cannot open: ", gd.error)
		quit(2)
		return
	var pr := EditProject.new(gd)
	pr.dir = "user://s2x/analyze"
	pr.discard_all()
	var out := {"game_code": gd.rom.game_code, "rombin_entries": gd.rombin.count(), "text_count": pr.text_count(),
		"conversations": gd.conversations().size(), "messages": gd.messages().size(), "locations": [],
		"npc_use": {}, "prop_use": {}, "object_use": {}, "flags_set": {}, "flags_tested": {}, "goals": {},
		"counter24": {}, "items_inv": {}, "npcs": [], "music": {}}
	var seen := {}
	for L in gd.locations:
		var loc: int = L.location
		var rec := {"id": loc, "en": gd.place(loc), "es": _place_lang(gd, loc, "es"), "nav": L.nav, "bsp": L.bsp}
		if L.nav == GameData.NONE:
			out.locations.append(rec)
			continue
		var lay := pr.load_layout(loc)
		rec["blocks"] = lay.blocks.size()
		rec["entries"] = []
		for e in lay.entries:
			rec.entries.append([e[0xC], e.decode_s16(0), e.decode_s16(2), e.decode_s16(4), e.decode_s16(6)])
		rec["doors"] = []
		rec["arena"] = []
		for v in range(1, max(2, lay.blocks.size())):
			rec.arena.append(lay.arena_size(min(v, lay.blocks.size() - 1)))
		var first := not seen.has(L.nav)
		seen[L.nav] = true
		for b in lay.blocks.size():
			var blk: Layout.Block = lay.blocks[b]
			for g in blk.groups.size():
				for it in blk.groups[g].items:
					match it.type:
						1: _count(out.npc_use, it.get_field("npc"), loc)
						2: _count(out.prop_use, it.get_field("prop"), loc)
						10: _count(out.prop_use, it.get_field("prop"), loc)
						4:
							rec.doors.append([b, g, it.get_field("dest"), it.get_field("entry"), it.get_field("object"), it.x, it.y, it.z])
							_count(out.object_use, it.get_field("object"), loc)
			if not first:
				continue
			for s in blk.scripts:
				for op in s:
					var a := LayScript.decode_args(op[0], op[1])
					match op[0]:
						0x14: _count(out.flags_set, a.flag, loc)
						0x15: _count(out.flags_tested, a.flag, loc)
						0x31:
							_count(out.flags_tested, a.flag, loc)
							_count(out.flags_tested, a.flag2, loc)
						0x48: _count(out.flags_set, a.flag, loc)
						0x21, 0x22, 0x2E, 0x2F, 0x30: _count(out.goals, a.goal, loc)
						0x3E, 0x3F: _count(out.counter24, a.idx, loc)
						0x38, 0x39, 0x46, 0x40: _count(out.items_inv, a.item, loc)
						0x41: _count(out.items_inv, a.item, loc)
						0x05, 0x50: _count(out.music, a.track, loc)
		out.locations.append(rec)
	for n in GameData.N_NPCS:
		out.npcs.append({"id": n, "en": gd.text(GameData.NPC_NAME_BASE + n), "es": _text_lang(gd, "es", GameData.NPC_NAME_BASE + n),
			"used": out.npc_use.has(str(n))})
	var f := FileAccess.open(args[1], FileAccess.WRITE)
	f.store_string(JSON.stringify(out, "  "))
	f.close()
	print("analysis written: ", args[1])
	quit(0)


func _count(d: Dictionary, k: int, loc: int) -> void:
	var key := str(k)
	if not d.has(key):
		d[key] = []
	if not loc in d[key]:
		d[key].append(loc)


func _text_lang(gd: GameData, lang: String, id: int) -> String:
	return gd.text(id, lang)


func _place_lang(gd: GameData, loc: int, lang: String) -> String:
	return _text_lang(gd, lang, LocExt.NAME_BASE + loc)
