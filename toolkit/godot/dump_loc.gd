extends SceneTree
## Sims DS Expansion Toolkit - dump the layout of a location: entries, items, scripts with dialogue text.
##   godot --headless --path <editor>/godot --script res://s2x/dump_loc.gd -- rom.nds <loc> [lang] [out.txt]

func _init() -> void:
	var args := OS.get_cmdline_user_args()
	var gd := GameData.new()
	if not gd.open(args[0]):
		printerr("cannot open: ", gd.error)
		quit(2)
		return
	var loc := int(args[1])
	var lang: String = args[2] if args.size() > 2 else "en"
	var pr := EditProject.new(gd)
	pr.dir = "user://s2x/dump"
	var lay := pr.load_layout(loc)
	var s := "location %d %s\n" % [loc, gd.place(loc)]
	for e in lay.entries:
		s += "entry %d at (%d, %d, %d) angle %d\n" % [e[0xC], e.decode_s16(0), e.decode_s16(2), e.decode_s16(4), e.decode_s16(6)]
	for b in lay.blocks.size():
		var blk: Layout.Block = lay.blocks[b]
		s += "\n=== block %d: %d groups, %d scripts\n" % [b, blk.groups.size(), blk.scripts.size()]
		for g in blk.groups.size():
			s += " group %d (spawn as %d)\n" % [g, g + 1]
			for i in blk.groups[g].items.size():
				var it: Layout.Item = blk.groups[g].items[i]
				var name := ""
				if it.type == 1:
					name = gd.text(GameData.NPC_NAME_BASE + it.get_field("npc"), lang)
				s += "  [%d] type %d at (%d, %d, %d) %s %s\n" % [i + 1, it.type, it.x, it.y, it.z, JSON.stringify(it.typed()), name]
		s += LayScript.disassemble(blk.scripts, gd, lang, blk) + "\n"
	if args.size() > 3:
		var f := FileAccess.open(args[3], FileAccess.WRITE)
		f.store_string(s)
		f.close()
	else:
		print(s)
	quit(0)
