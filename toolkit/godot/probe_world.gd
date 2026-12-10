extends SceneTree
## Probe walkable coordinates in existing locations' BSP trees (floor below, open space above)
## and inspect cut/unused text strings in the Spanish/English banks.
##   godot --headless --path <editor>/godot --script res://s2x/probe_world.gd -- rom.nds

func _init() -> void:
	var args := OS.get_cmdline_user_args()
	var gd := GameData.new()
	if not gd.open(args[0]):
		printerr("cannot open: ", gd.error)
		quit(2)
		return
	var pr := EditProject.new(gd)
	pr.dir = "user://s2x/probe"

	var probes := {
		5: [
			["Near Car / Town Sq", Vector3(-375, 16, -48)],
			["Town East Road N", Vector3(-200, 2, -25)],
			["Town East Road S", Vector3(-200, 2, 20)],
			["Town West of Hotel", Vector3(-540, 17, -110)],
			["Town North Plaza", Vector3(-520, 17, -170)],
			["Between CityHall & Jail", Vector3(-318, 12, 22)],
			["Near Jail East", Vector3(-220, 2, 26)],
			["Near Town Plaza Mid", Vector3(-430, 17, -75)],
			["Near Town Plaza East", Vector3(-340, 16, -80)],
			["East Pasture North", Vector3(-110, 2, -60)],
		],
		24: [
			["Saloon Entry", Vector3(28, 1, 40)],
			["Saloon Arcade Spot", Vector3(-22, 1, 52)],
			["Saloon West Floor", Vector3(-42, 1, 20)],
			["Saloon East Floor", Vector3(42, 1, 20)],
			["Saloon South West", Vector3(-42, 1, 50)],
			["Saloon Upstairs E", Vector3(44, 24, -45)],
		],
		27: [
			["2F Entry", Vector3(0, 1, 12)],
			["2F SW Door Spot", Vector3(-38, 1, 4)],
			["2F SW Wall", Vector3(-38, 1, 0)],
			["2F NW Corner", Vector3(-38, 1, 82)],
			["2F NE Corner", Vector3(38, 1, 82)],
		],
		2: [
			["Atrium NE Entry5", Vector3(118, 1, -255)],
			["Atrium NE Wall", Vector3(128, 1, -271)],
			["Atrium NE Door", Vector3(132, 1, -274)],
		],
		9: [
			["Desert Entry", Vector3(110, 8, -107)],
			["Desert South Mid", Vector3(0, 8, 220)],
			["Desert Oasis Candidate", Vector3(50, 9, 410)],
			["Desert Mine Candidate", Vector3(-220, 9, 150)],
			["Desert North-West", Vector3(-120, 8, -90)],
		],
		3: [
			["Basement Entry0", Vector3(110, 27, 0)],
			["Basement Mid", Vector3(0, -3, 60)],
			["Basement South", Vector3(0, -3, 140)],
			["Basement Vault Side", Vector3(-95, -4, -35)],
		],
		13: [
			["HotelLobby Entry0", Vector3(0, 2, 66)],
			["HotelLobby East", Vector3(59, 2, 12)],
			["HotelLobby East Wall", Vector3(76, 2, 12)],
		],
	}
	for loc in probes:
		var bsp := pr.load_bsp(loc)
		print("=== Loc %d (%s) ===" % [loc, gd.place(loc)])
		for p in probes[loc]:
			var v: Vector3 = p[1]
			var floor_y := _find_floor(bsp, v.x, v.y + 8, v.z)
			var air := _is_empty(bsp, Vector3(v.x, (floor_y if floor_y > -900 else v.y) + 3.0, v.z))
			var air_hi := _is_empty(bsp, Vector3(v.x, (floor_y if floor_y > -900 else v.y) + 9.0, v.z))
			print("  %-26s (%6.1f, %5.1f, %6.1f) -> floor=%.1f air3=%s air9=%s" % [p[0], v.x, v.y, v.z, floor_y, air, air_hi])

	# Also scan for interesting cut/unused strings
	var bank := gd.bank("es")
	var unused_cnt := 0
	var samples := []
	for i in bank.count():
		var t := bank.text(i)
		if "NOT USED" in t.to_upper() or "UNUSED" in t.to_upper() or "XXX" in t.to_upper() or "TEST" in t.to_upper():
			unused_cnt += 1
			if samples.size() < 25:
				samples.append("0x%04X: %s" % [i, t.replace("\n", " ")])
	print("\n=== Cut/Unused text markers: %d ===" % unused_cnt)
	for s in samples:
		print("  ", s)
	quit(0)


func _is_empty(bsp: Bsp, p: Vector3) -> bool:
	return bsp.find_cell(p).is_empty()


func _find_floor(bsp: Bsp, x: float, y_start: float, z: float) -> float:
	var y := y_start
	for _k in 80:
		if not _is_empty(bsp, Vector3(x, y, z)):
			return y
		y -= 0.5
	return -999.0
