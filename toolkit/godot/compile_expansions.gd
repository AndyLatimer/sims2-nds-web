extends SceneTree
## Sims 2 DS: Expanded Edition — Master Data-Driven Expansion Compiler.
##   godot --headless --path <editor>/godot --script res://s2x/compile_expansions.gd -- \
##       <base.nds> <plan.json> <out_rom.nds> <out_bps.bps> <report.json> [boot_dir]
##
## Batches all multilingual text bank edits into a single Huffman rebuild per language,
## compiles all procedural 3D scenes (BMD0 + 4x4 tex + BSP), layouts, scripts, conversations,
## messages, hotel furniture, and custom ARM9 arcade games, and exports playable ROM + BPS patch.

const S2XBuilder := preload("res://s2x/scene_builder.gd")

var _gd: GameData
var _pr: EditProject
var _banks := {}   # lang -> TextBank (batched in memory, flushed once!)
var _next_str_id := 0
var _syms := {
	"str": {},
	"loc": {},
	"conv": {},
	"msg": {},
	"flag": {},
	"bit": {},
}
var _report := {
	"packs": [],
	"locations_added": [],
	"locations_modified": [],
	"conversations_added": 0,
	"messages_added": 0,
	"strings_added": 0,
	"strings_edited": 0,
	"arcade_games": [],
	"furniture_edits": 0,
	"warnings": [],
	"errors": [],
}


func _fail(msg: String) -> void:
	printerr("S2X COMPILE ERROR: ", msg)
	_report.errors.append(msg)
	quit(1)


func _check(err: String, ctx: String) -> bool:
	if err != "":
		_fail("%s: %s" % [ctx, err])
		return false
	return true


func _resolve_val(v):
	if v is String and v.begins_with("@"):
		var parts := (v as String).substr(1).split(":", false, 1)
		if parts.size() == 2 and _syms.has(parts[0]) and _syms[parts[0]].has(parts[1]):
			return _syms[parts[0]][parts[1]]
		_fail("unresolved symbol: %s" % v)
		return 0
	return v


func _resolve_script_text(txt: String) -> String:
	var rx := RegEx.new()
	rx.compile("@(str|loc|conv|msg|flag|bit):([A-Za-z0-9_\\-]+)")
	var out := txt
	while true:
		var m := rx.search(out)
		if m == null:
			break
		var kind := m.get_string(1)
		var name := m.get_string(2)
		if not _syms[kind].has(name):
			_fail("unresolved script symbol @%s:%s" % [kind, name])
			return ""
		var val: int = _syms[kind][name]
		out = out.substr(0, m.get_start()) + str(val) + out.substr(m.get_end())
	return out


func _init_text_batch() -> void:
	for l in GameData.LANGS:
		var tb := TextBank.new(_pr.current("text", GameData.BANKS[l]))
		tb.all_strings()
		_banks[l] = tb
	_next_str_id = (_banks["en"] as TextBank).strings.size()


func _set_multilang_batched(id: int, entry) -> bool:
	var es_txt: String
	var en_txt: String
	if entry is String:
		es_txt = entry
		en_txt = entry
	else:
		var d: Dictionary = entry
		es_txt = str(d.get("es", d.get("en", "")))
		en_txt = str(d.get("en", es_txt))
	for l in GameData.LANGS:
		var txt: String = str((entry as Dictionary).get(l, es_txt if l == "es" else en_txt)) if entry is Dictionary else es_txt
		var enc := TextBank.from_str(txt)
		if enc.error != "":
			_fail("text encode (%s, %d): %s" % [l, id, enc.error])
			return false
		var tb: TextBank = _banks[l]
		while tb.strings.size() <= id:
			tb.strings.append(PackedByteArray())
		tb.strings[id] = enc.bytes
	return true


func _add_multilang_batched(sym: String, entry) -> int:
	var id := _next_str_id
	_next_str_id += 1
	if not _set_multilang_batched(id, entry):
		return -1
	if sym != "":
		_syms.str[sym] = id
	_report.strings_added += 1
	return id


func _flush_text_batch() -> bool:
	for l in GameData.LANGS:
		var tb: TextBank = _banks[l]
		if not tb.missing_symbols().is_empty():
			tb.rebuild_tree()
		var data := tb.write()
		if data.is_empty():
			_fail("failed to encode text bank %s" % l)
			return false
		var check_tb := TextBank.new(data)
		if check_tb.all_strings() != tb.strings:
			_fail("text bank %s round-trip mismatch" % l)
			return false
		_pr._store("text", GameData.BANKS[l], data)
	return true


func _build_clean_layout(spec: Dictionary) -> PackedByteArray:
	var lay := Layout.new()
	lay.arg_size_ref = _gd.arg_size
	var entries_spec: Array = spec.get("entries", [[0, 0, 1, 0, 0]])
	for es in entries_spec:
		var eb := PackedByteArray()
		eb.resize(16)
		eb.encode_s16(0, int(es[1]))
		eb.encode_s16(2, int(es[2]))
		eb.encode_s16(4, int(es[3]))
		var ang_deg := float(es[4]) if es.size() > 4 else 0.0
		var ang_rad := deg_to_rad(ang_deg)
		eb.encode_s16(6, roundi(ang_rad * 4096.0))
		eb.encode_s16(8, -3)
		eb.encode_s16(10, -3)
		eb[0xC] = int(es[0])
		lay.entries.append(eb)

	var blocks_spec: Array = spec.get("blocks", [{"groups": [[]], "scripts": ["script 1\n  nop_0b()"]}])
	for bspec in blocks_spec:
		var blk := Layout.Block.new()
		var groups_spec: Array = bspec.get("groups", [[]])
		for gspec in groups_spec:
			var grp := Layout.Group.new()
			for ispec in gspec:
				var t := int(ispec.type)
				var it := Layout.new_item(t, int(ispec.x), int(ispec.y), int(ispec.z))
				var fields: Dictionary = ispec.get("fields", {})
				for fk in fields:
					var fv = _resolve_val(fields[fk])
					if not _check(it.set_field(fk, int(fv)), "item field %s" % fk):
						return PackedByteArray()
				grp.items.append(it)
			blk.groups.append(grp)
		var scr_src = bspec.get("scripts", "script 1\n  nop_0b()")
		var scr_text: String = "\n\n".join(scr_src) if scr_src is Array else str(scr_src)
		scr_text = _resolve_script_text(scr_text)
		var asm := LayScript.assemble(scr_text, _gd.arg_size)
		if asm.error != "":
			_fail("script assemble error: %s\n--- SOURCE ---\n%s" % [asm.error, scr_text])
			return PackedByteArray()
		blk.scripts = asm.scripts
		blk.counts = [blk.scripts.size(), 0, 0, 0]
		lay.blocks.append(blk)

	var errs := lay.limit_errors()
	if not errs.is_empty():
		_fail("layout limit error: %s" % "; ".join(errs))
		return PackedByteArray()
	var data := lay.write()
	if lay.write_error != "":
		_fail("layout write error: %s" % lay.write_error)
		return PackedByteArray()
	return data


func _init() -> void:
	var t_start := Time.get_ticks_msec()
	var args := OS.get_cmdline_user_args()
	if args.size() < 5:
		printerr("usage: compile_expansions.gd -- rom.nds plan.json out.nds out.bps report.json [boot_dir]")
		quit(2)
		return

	var rom_path: String = args[0]
	var plan_path: String = args[1]
	var out_rom: String = args[2]
	var out_bps: String = args[3]
	var report_path: String = args[4]
	var boot_dir: String = args[5] if args.size() > 5 else ""

	var plan = JSON.parse_string(FileAccess.get_file_as_string(plan_path))
	if not (plan is Dictionary):
		_fail("invalid plan.json")
		return

	_gd = GameData.new()
	if not _gd.open(rom_path):
		_fail("cannot open ROM: %s" % _gd.error)
		return

	_pr = EditProject.new(_gd)
	_pr.dir = "user://s2x/build_tmp"
	DirAccess.make_dir_recursive_absolute(_pr.dir)
	for f in DirAccess.get_files_at(_pr.dir):
		DirAccess.remove_absolute(_pr.dir.path_join(f))
	_pr.edits.clear()
	_pr.undo_stack.clear()
	_pr._sync_tables()
	_pr._sync_newlocs()

	for fk in plan.get("flags", {}):
		_syms.flag[fk] = int(plan.flags[fk])
	for bk in plan.get("collect_bits", {}):
		_syms.bit[bk] = int(plan.collect_bits[bk])

	var packs: Array = plan.get("packs", [])
	for pk in packs:
		_report.packs.append(pk.id)

	# PASS 1: Batch ALL strings (overrides, explicit strings, location names, conversation lines, message texts)
	print("[S2X] Pass 1: Batching multilingual strings & registering locations...")
	_init_text_batch()
	for pk in packs:
		var overrides: Dictionary = pk.get("text_overrides", {})
		for id_str in overrides:
			if not _set_multilang_batched(int(id_str), overrides[id_str]):
				return
			_report.strings_edited += 1
		var new_strs: Dictionary = pk.get("strings", {})
		for sym in new_strs:
			if _add_multilang_batched(sym, new_strs[sym]) < 0:
				return

	# Order locations: sellable (price > 0) FIRST so they get IDs 34..39, free (price == 0) AFTER (40..63)
	var ordered_locs := []
	for pk in packs:
		for lspec in pk.get("new_locations", []):
			if int(lspec.get("price", 0)) > 0:
				ordered_locs.append(lspec)
	for pk in packs:
		for lspec in pk.get("new_locations", []):
			if int(lspec.get("price", 0)) <= 0:
				ordered_locs.append(lspec)

	var newloc_arr := []
	var new_loc_specs := []
	var next_loc_id := LocExt.FIRST
	for lspec in ordered_locs:
		var sym: String = str(lspec.id)
		var lid := next_loc_id
		next_loc_id += 1
		if lid > LocExt.MAX_ID:
			_fail("exceeded MAX_ID (%d) at location %s" % [LocExt.MAX_ID, sym])
			return
		var tpl := int(lspec.get("template", 24))
		var name_spec = lspec.get("name", sym)
		var name_es: String = name_spec if name_spec is String else str(name_spec.get("es", sym))
		var name_tid := _add_multilang_batched("", name_spec)
		if name_tid < 0:
			return
		_syms.loc[sym] = lid
		var pe := _pr.price_entry(tpl)
		var price := int(lspec.get("price", 0))
		var score := int(lspec.get("score", 0))
		var alias := int(lspec.get("alias", tpl))
		var offered := bool(lspec.get("offered", price > 0))
		var parent_val = lspec.get("parent", pe[2] if pe[0] > 0 else 5)
		newloc_arr.append({
			"id": lid, "src": tpl, "alias": alias, "name_text": name_tid,
			"price": price, "score": score, "parent": int(parent_val) if not (parent_val is String) else 5,
			"offered": offered,
		})
		new_loc_specs.append({"lid": lid, "sym": sym, "name_es": name_es, "spec": lspec, "parent_raw": parent_val})

	# Pre-allocate conversation & message strings in the SAME text batch!
	var conv_queue := []
	var msg_queue := []
	for pk in packs:
		var convs: Dictionary = pk.get("conversations", {})
		for csym in convs:
			var lines := []
			for ln in convs[csym]:
				var tid: int
				if ln.text is int or ln.text is float:
					tid = int(ln.text)
				elif ln.text is String and (ln.text as String).begins_with("@str:"):
					tid = int(_resolve_val(ln.text))
				else:
					tid = _add_multilang_batched("", ln.text)
					if tid < 0:
						return
				lines.append([tid, int(ln.speaker)])
			conv_queue.append([csym, lines])

		var msgs: Dictionary = pk.get("messages", {})
		for msym in msgs:
			var mspec: Dictionary = msgs[msym]
			var t1: int
			if mspec.t1 is int or mspec.t1 is float:
				t1 = int(mspec.t1)
			elif mspec.t1 is String and (mspec.t1 as String).begins_with("@str:"):
				t1 = int(_resolve_val(mspec.t1))
			else:
				t1 = _add_multilang_batched("", mspec.t1)
				if t1 < 0:
					return
			var t2 := -1
			if mspec.has("t2") and mspec.t2 != null:
				if mspec.t2 is int or mspec.t2 is float:
					t2 = int(mspec.t2)
				elif mspec.t2 is String and (mspec.t2 as String).begins_with("@str:"):
					t2 = int(_resolve_val(mspec.t2))
				else:
					t2 = _add_multilang_batched("", mspec.t2)
					if t2 < 0:
						return
			msg_queue.append([msym, t1, t2])

	# Single Huffman encode for all 6 languages!
	if not _flush_text_batch():
		return

	# Resolve symbolic parent locations and store newlocs once
	for i in new_loc_specs.size():
		var pr_raw = new_loc_specs[i].parent_raw
		if pr_raw is String:
			newloc_arr[i]["parent"] = int(_resolve_val(pr_raw))
	_pr._store_newlocs(newloc_arr)
	_pr._sync_newlocs()
	print("  Texts flushed (+%d strings, %d ms)" % [_report.strings_added, Time.get_ticks_msec() - t_start])

	# PASS 2: Build & import 3D scenes for all new locations
	print("[S2X] Pass 2: Building 3D scenes & BSP collisions for %d locations..." % new_loc_specs.size())
	var builder := S2XBuilder.new()
	for item in new_loc_specs:
		var lspec: Dictionary = item.spec
		var lid: int = item.lid
		var sym: String = item.sym
		var scene_rep := {}
		if lspec.has("scene"):
			var root := builder.build(lspec.scene)
			var si := SceneImport.new()
			var auto_col := bool(lspec.scene.get("auto_collision", true))
			var thick := float(lspec.scene.get("thickness", 0.6))
			if not si.load_scene(root, 1.0, thick, auto_col):
				root.free()
				_fail("scene load_scene failed for %s: %s" % [sym, si.error])
				return
			root.free()
			var max_tex := int(lspec.scene.get("max_tex", 64))
			var tex4x4 := bool(lspec.scene.get("tex4x4", true))
			if not _check(_pr.import_scene_from(lid, si, max_tex, tex4x4), "import_scene(%s=%d)" % [sym, lid]):
				return
			scene_rep = _pr.last_import.duplicate(true)
		elif lspec.has("glb"):
			if not _check(_pr.import_scene(lid, str(lspec.glb)), "import_scene glb(%s=%d)" % [sym, lid]):
				return
			scene_rep = _pr.last_import.duplicate(true)
		_report.locations_added.append({
			"sym": sym, "id": lid, "name_es": item.name_es,
			"price": int(lspec.get("price", 0)),
			"score": int(lspec.get("score", 0)),
			"scene": scene_rep,
		})
	print("  3D scenes compiled (%d ms)" % [Time.get_ticks_msec() - t_start])

	# PASS 3: Commit conversations & messages
	print("[S2X] Pass 3: Installing %d conversations & %d messages..." % [conv_queue.size(), msg_queue.size()])
	for cq in conv_queue:
		if not _check(_pr.add_conversation(cq[1]), "add_conversation(%s)" % cq[0]):
			return
		_syms.conv[cq[0]] = _pr.last_index
		_report.conversations_added += 1
	for mq in msg_queue:
		if not _check(_pr.add_message(mq[1], mq[2]), "add_message(%s)" % mq[0]):
			return
		_syms.msg[mq[0]] = _pr.last_index
		_report.messages_added += 1

	# PASS 4: Layouts for all new locations (two-phase for cross-door references)
	print("[S2X] Pass 4: Writing layouts for %d new locations..." % new_loc_specs.size())
	for item in new_loc_specs:
		var lspec: Dictionary = item.spec
		if lspec.has("layout"):
			var stub := {"entries": lspec.layout.get("entries", [[0, 0, 1, 0, 0]]),
				"blocks": [{"groups": [[]], "scripts": ["script 1\n  nop_0b()"]},
						   {"groups": [[]], "scripts": ["script 1\n  nop_0b()"]}]}
			var stub_bytes := _build_clean_layout(stub)
			if stub_bytes.is_empty():
				return
			_pr._store("layout", _pr.nav_of(item.lid), stub_bytes)
	for item in new_loc_specs:
		var lspec: Dictionary = item.spec
		if lspec.has("layout"):
			var lay_bytes := _build_clean_layout(lspec.layout)
			if lay_bytes.is_empty():
				return
			var chk := Layout.parse(lay_bytes, _gd.arg_size)
			if chk.error != "":
				_fail("layout parseback failed for %s: %s" % [item.sym, chk.error])
				return
			var errs := _pr.script_ref_errors(chk)
			if not errs.is_empty():
				_fail("script ref errors in %s: %s" % [item.sym, "; ".join(errs)])
				return
			_pr._store("layout", _pr.nav_of(item.lid), lay_bytes)

	# PASS 5: Safe additive patches to existing locations
	print("[S2X] Pass 5: Patching existing locations...")
	for pk in packs:
		for patch in pk.get("patch_locations", []):
			var lid := int(_resolve_val(patch.location))
			var added_cnt := 0
			for ispec in patch.get("add_items", []):
				var b := int(ispec.get("block", 0))
				var g := int(ispec.get("group", 0))
				var t := int(ispec.type)
				var fields := {}
				for fk in ispec.get("fields", {}):
					fields[fk] = int(_resolve_val(ispec.fields[fk]))
				if not _check(_pr.add_item(lid, b, g, t, float(ispec.x), float(ispec.y), float(ispec.z), fields),
						"patch loc %d add_item" % lid):
					return
				added_cnt += 1
			for espec in patch.get("edit_items", []):
				var fields := {}
				for fk in espec.get("fields", {}):
					fields[fk] = int(_resolve_val(espec.fields[fk]))
				if not _check(_pr.edit_item(lid, int(espec.block), int(espec.group), int(espec.item),
						espec.get("x", null), espec.get("y", null), espec.get("z", null),
						espec.get("angle_deg", null), null, fields), "patch loc %d edit_item" % lid):
					return
			_report.locations_modified.append({"id": lid, "name": _gd.place(lid), "items_added": added_cnt})

	# PASS 6: Hotel room default furniture
	print("[S2X] Pass 6: Hotel default furniture...")
	for pk in packs:
		for fspec in pk.get("furniture_edits", []):
			var loc := int(fspec.location)
			var idx := int(fspec.index)
			if not _check(_pr.edit_furniture(loc, idx, fspec.get("prop", null), fspec.get("x", null),
					fspec.get("z", null), fspec.get("rot", null)), "edit_furniture(%d, %d)" % [loc, idx]):
				return
			_report.furniture_edits += 1

	# PASS 7: Custom playable arcade games (props 174, 175, 176)
	print("[S2X] Pass 7: Compiling custom arcade games...")
	for pk in packs:
		for aspec in pk.get("arcade_games", []):
			var prop := int(aspec.prop)
			var src: String = str(aspec.source)
			if not _check(_pr.set_arcade_game(prop, src, "script"), "set_arcade_game(%d)" % prop):
				return
			var comp := ArcadeScript.compile(src)
			if comp.get("error", "") != "":
				_fail("arcade compile error prop %d (line %s): %s" % [prop, comp.get("line", "?"), comp.error])
				return
			var vm := ArcadeVM.new()
			vm.load(comp)
			vm.start(false)
			for _f in 60:
				vm.frame(0, 0)
			# Also save a preview PNG of each custom arcade game!
			var preview_dir := report_path.get_base_dir().path_join("arcade_previews")
			DirAccess.make_dir_recursive_absolute(preview_dir)
			vm.start(true)
			vm.frame(0, 0)
			vm.image().save_png(preview_dir.path_join("arcade_%d_title.png" % prop))
			vm.start(false)
			for _f in 15:
				vm.frame(0, 0)
			vm.image().save_png(preview_dir.path_join("arcade_%d_play.png" % prop))
			_report.arcade_games.append({
				"prop": prop, "name": str(aspec.get("name", prop)),
				"code_bytes": (comp.code as PackedByteArray).size(),
				"sprites": int(comp.nsprites),
			})

	# PASS 8: Export patched ROM & BPS patch!
	print("[S2X] Pass 8: Building final ROM & BPS patch...")
	DirAccess.make_dir_recursive_absolute(out_rom.get_base_dir())
	DirAccess.make_dir_recursive_absolute(out_bps.get_base_dir())
	var rom_bytes := _pr.build_rom()
	if rom_bytes.is_empty():
		_fail("build_rom failed: %s" % _pr.build_error)
		return
	var f_rom := FileAccess.open(out_rom, FileAccess.WRITE)
	f_rom.store_buffer(rom_bytes)
	f_rom.close()

	var bps_bytes := Bps.encode(_gd.rom.data, rom_bytes, _pr.last_hints)
	var f_bps := FileAccess.open(out_bps, FileAccess.WRITE)
	f_bps.store_buffer(bps_bytes)
	f_bps.close()

	_report["rom_bytes"] = rom_bytes.size()
	_report["bps_bytes"] = bps_bytes.size()
	_report["symbols"] = _syms

	# Optional: export direct-boot test ROMs for automated headless DeSmuME testing
	if boot_dir != "":
		DirAccess.make_dir_recursive_absolute(boot_dir)
		var boot_targets: Array = plan.get("boot_tests", [])
		for bt in boot_targets:
			var blid := int(_resolve_val(bt.location))
			var bentry := int(bt.get("entry", 0))
			var bpath := boot_dir.path_join("boot_%s_%d.nds" % [str(bt.get("tag", blid)), blid])
			var berr := _pr.export_rom(bpath, [blid, bentry])
			if berr != "":
				_fail("boot ROM export failed for loc %d: %s" % [blid, berr])
				return
			print("  boot ROM -> ", bpath)

	DirAccess.make_dir_recursive_absolute(report_path.get_base_dir())
	var f_rep := FileAccess.open(report_path, FileAccess.WRITE)
	f_rep.store_string(JSON.stringify(_report, "  "))
	f_rep.close()
	print("[S2X] SUCCESS in %d ms! ROM=%d B, BPS=%d B, +%d locs, +%d convs, +%d msgs, +%d strings, %d arcades" % [
		Time.get_ticks_msec() - t_start, rom_bytes.size(), bps_bytes.size(),
		_report.locations_added.size(), _report.conversations_added, _report.messages_added,
		_report.strings_added, _report.arcade_games.size()
	])
	quit(0)
