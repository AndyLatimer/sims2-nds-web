class_name S2XSceneBuilder
extends RefCounted
## Procedural low-poly DS-aesthetic 3D scene generator for The Sims 2 DS: Expanded Edition.
## Builds a Godot Node3D hierarchy from a declarative JSON blueprint with procedural textures,
## baked directional vertex lighting, and -col / -nocol tags ready for SceneImport.

var _tex_cache := {}


static func _col(v, fallback := Color.WHITE) -> Color:
	if v is String:
		return Color.from_string(v, fallback)
	if v is Array and v.size() >= 3:
		return Color(float(v[0]), float(v[1]), float(v[2]), float(v[3]) if v.size() >= 4 else 1.0)
	return fallback


static func _vec3(v, fallback := Vector3.ZERO) -> Vector3:
	if v is Array and v.size() >= 3:
		return Vector3(float(v[0]), float(v[1]), float(v[2]))
	return fallback


func _make_texture(kind: String, c1: Color, c2: Color, c3: Color) -> ImageTexture:
	var key := "%s|%s|%s|%s" % [kind, c1.to_html(false), c2.to_html(false), c3.to_html(false)]
	if _tex_cache.has(key):
		return _tex_cache[key]
	var sz := 32
	var img := Image.create(sz, sz, false, Image.FORMAT_RGBA8)
	for y in sz:
		for x in sz:
			var col := c1
			match kind:
				"checker":
					col = c1 if ((x / 8) + (y / 8)) % 2 == 0 else c2
				"tile", "stone":
					var border := (x % 16 == 0) or (y % 16 == 0)
					var alt := ((x / 16) + (y / 16)) % 2 == 0
					var grain := float(((x * 37 + y * 17) & 7) - 3) * 0.015
					col = c3 if border else (c1 if alt else c2).lightened(grain if grain > 0 else 0.0).darkened(-grain if grain < 0 else 0.0)
				"wood":
					var seam := (y % 8 == 0) or ((x + ((y / 8) * 11)) % 32 == 0)
					var grain := sin(float(x) * 0.45 + float(y) * 0.25) * 0.06
					var base := c1 if (y / 8) % 2 == 0 else c2
					col = c3 if seam else (base.lightened(grain) if grain > 0 else base.darkened(-grain))
				"brick":
					var row := y / 8
					var ox := (x + (row % 2) * 8) % 16
					var mortar := (y % 8 == 0) or (ox == 0)
					var alt := ((row + (x / 16)) % 3 == 0)
					col = c3 if mortar else (c2 if alt else c1)
				"stucco", "sand":
					var h := ((x * 73 ^ y * 151) + x * 13) & 15
					var t := float(h) / 15.0
					col = c1.lerp(c2, t * 0.55)
					if h == 0:
						col = col.lerp(c3, 0.35)
				"grass":
					var h := ((x * 53 ^ y * 97) + y * 7) & 15
					col = c1.lerp(c2, float(h) / 15.0)
					if ((x + y * 3) % 13) == 0:
						col = c3
				"water":
					var wave := sin(float(x) * 0.4 + float(y) * 0.2) * 0.5 + 0.5
					var shimmer := ((x + y * 2) % 11 == 0) and (y % 4 == 0)
					col = c3 if shimmer else c1.lerp(c2, wave * 0.7)
				"metal":
					var panel := (x % 16 == 0) or (y % 16 == 0)
					var rivet := (x % 16 == 2 or x % 16 == 14) and (y % 16 == 2 or y % 16 == 14)
					var sheen := float(y % 16) / 16.0 * 0.14
					col = c3 if (panel or rivet) else c1.lerp(c2, sheen)
				"neon":
					var grid := (x % 8 == 0) or (y % 8 == 0)
					var glow := (x % 8 == 1 or x % 8 == 7 or y % 8 == 1 or y % 8 == 7)
					col = c2 if grid else (c3 if glow else c1)
				"carpet":
					var diag := ((x + y) % 8 == 0) or ((x - y + 32) % 8 == 0)
					var dot := (x % 8 == 4) and (y % 8 == 4)
					col = c3 if dot else (c2 if diag else c1)
				"marble":
					var v := sin(float(x) * 0.22 + sin(float(y) * 0.18) * 3.0) * 0.5 + 0.5
					col = c1.lerp(c2, pow(v, 3.0) * 0.75)
					if (x % 16 == 0) or (y % 16 == 0):
						col = col.lerp(c3, 0.35)
				"asphalt":
					var h := ((x * 41 ^ y * 83) + x * 5) & 7
					col = c1.lerp(c2, float(h) / 7.0 * 0.4)
					if (y >= 14 and y <= 17) and ((x / 8) % 2 == 0):
						col = c3
				"stripes":
					col = c1 if ((x / 4) % 2 == 0) else c2
					if y < 3 or y >= 29:
						col = c3
				"circuit":
					var trace := (x == 6 or x == 22 or y == 10 or y == 24) and ((x + y) % 3 != 0)
					var pad := (x % 8 == 6 and y % 8 == 2)
					col = c3 if pad else (c2 if trace else c1)
				"books":
					var shelf := (y % 16 == 0 or y % 16 == 15)
					if shelf:
						col = c3
					else:
						var bk := (x / 4) % 3
						col = c1 if bk == 0 else (c2 if bk == 1 else c1.lerp(c3, 0.5))
						if x % 4 == 0:
							col = col.darkened(0.25)
				"window":
					var frame := (x < 3 or x >= 29 or y < 3 or y >= 29 or (x >= 15 and x <= 16) or (y >= 15 and y <= 16))
					col = c3 if frame else c1.lerp(c2, float(y) / 32.0)
				_:
					col = c1
			img.set_pixel(x, y, col)
	var tex := ImageTexture.create_from_image(img)
	_tex_cache[key] = tex
	return tex


static func _shade_mesh(prim: PrimitiveMesh, base_color: Color, uv_scale: Vector2,
		sun_dir := Vector3(0.45, 0.82, 0.35), ambient := 0.56) -> ArrayMesh:
	var a := prim.get_mesh_arrays()
	var V: PackedVector3Array = a[Mesh.ARRAY_VERTEX]
	var N: PackedVector3Array = a[Mesh.ARRAY_NORMAL]
	var UV: PackedVector2Array = a[Mesh.ARRAY_TEX_UV]
	var C := PackedColorArray()
	C.resize(V.size())
	var sun := sun_dir.normalized()
	for i in V.size():
		var ndl := maxf(0.0, N[i].dot(sun)) if i < N.size() else 0.7
		var hemi := (N[i].y * 0.5 + 0.5) if i < N.size() else 0.7
		var lum := clampf(ambient + ndl * 0.42 + hemi * 0.14, 0.32, 1.15)
		var sc := Color(
			clampf(base_color.r * lum, 0.0, 1.0),
			clampf(base_color.g * lum, 0.0, 1.0),
			clampf(base_color.b * lum, 0.0, 1.0),
			base_color.a
		)
		C[i] = sc.srgb_to_linear()
		if i < UV.size():
			UV[i] = Vector2(UV[i].x * uv_scale.x, UV[i].y * uv_scale.y)
	a[Mesh.ARRAY_COLOR] = C
	a[Mesh.ARRAY_TEX_UV] = UV
	var am := ArrayMesh.new()
	am.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, a)
	return am


func _material(def: Dictionary) -> StandardMaterial3D:
	var mat := StandardMaterial3D.new()
	mat.vertex_color_use_as_albedo = true
	var tex_kind: String = str(def.get("tex", ""))
	if tex_kind != "":
		var c1 := _col(def.get("c1", "#e8e0d0"))
		var c2 := _col(def.get("c2", "#c8bca8"))
		var c3 := _col(def.get("c3", "#60584c"))
		mat.albedo_texture = _make_texture(tex_kind, c1, c2, c3)
	if bool(def.get("double_sided", false)):
		mat.cull_mode = BaseMaterial3D.CULL_DISABLED
	var alpha := float(def.get("alpha", 1.0))
	if alpha < 0.99:
		mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
		mat.albedo_color = Color(1, 1, 1, alpha)
	return mat


func _add_prim(root: Node3D, name: String, prim: PrimitiveMesh, center: Vector3, rot_deg: Vector3,
		def: Dictionary, sun_dir: Vector3, ambient: float) -> void:
	var col := _col(def.get("color", "#ffffff"))
	var uv_arr = def.get("uv", [1.0, 1.0])
	var uv := Vector2(float(uv_arr[0]), float(uv_arr[1])) if (uv_arr is Array and uv_arr.size() >= 2) else Vector2(float(uv_arr), float(uv_arr))
	var mi := MeshInstance3D.new()
	var tag: String = str(def.get("tag", ""))
	mi.name = name + ("-" + tag if tag != "" else "")
	mi.mesh = _shade_mesh(prim, col, uv, sun_dir, ambient)
	mi.mesh.surface_set_material(0, _material(def))
	mi.position = center
	if rot_deg != Vector3.ZERO:
		mi.rotation_degrees = rot_deg
	root.add_child(mi)
	mi.owner = root


func _add_box(root: Node3D, name: String, center: Vector3, size: Vector3, def: Dictionary,
		sun_dir: Vector3, ambient: float) -> void:
	var bm := BoxMesh.new()
	bm.size = size
	var rot := _vec3(def.get("rot", [0, 0, 0]))
	_add_prim(root, name, bm, center, rot, def, sun_dir, ambient)


## Single-sided quad facing along its local +Z (oriented via rot_deg) — back-face culled from outside,
## so the DS follow-camera is NEVER blocked by perimeter walls! Paired with invisible -col boxes.
func _add_wall_quad(root: Node3D, name: String, center: Vector3, width: float, height: float,
		rot_y_deg: float, def: Dictionary, sun_dir: Vector3, ambient: float) -> void:
	var qm := QuadMesh.new()
	qm.size = Vector2(width, height)
	var d := def.duplicate()
	d["tag"] = "nocol"
	_add_prim(root, name, qm, center, Vector3(0, rot_y_deg, 0), d, sun_dir, ambient)


func _add_col_box(root: Node3D, name: String, center: Vector3, size: Vector3) -> void:
	var bm := BoxMesh.new()
	bm.size = size
	var am := ArrayMesh.new()
	am.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, bm.get_mesh_arrays())
	var mi := MeshInstance3D.new()
	mi.name = name + "-col"
	mi.mesh = am
	mi.position = center
	root.add_child(mi)
	mi.owner = root


## Build a complete Node3D scene from a blueprint dictionary.
## Blueprint fields:
##   name: String
##   floor_y: float (top surface of floor; should be entry_y - 1.0, default 0.0)
##   size: [width_x, height_y, depth_z] (optional auto-room enclosure with camera-friendly inward walls!)
##   open_sky: bool (if true, omits ceiling; default false)
##   sun: [x, y, z], ambient: float
##   floor: {tex, c1, c2, c3, color, uv}
##   walls: {tex, c1, c2, c3, color, uv, trim_color}
##   ceiling: {tex, c1, c2, c3, color, uv}
##   parts: Array of {shape: "box"|"cyl"|"cone"|"prism", name, pos:[x,y,z], size:[w,h,d] or r/h,
##                    rot:[rx,ry,rz], tex, c1, c2, c3, color, uv, tag: ""|"nocol"|"col"}
func build(bp: Dictionary) -> Node3D:
	var root := Node3D.new()
	root.name = str(bp.get("name", "ExpandedScene"))
	var floor_y := float(bp.get("floor_y", 0.0))
	var sun := _vec3(bp.get("sun", [0.45, 0.85, 0.35]))
	var ambient := float(bp.get("ambient", 0.58))

	if bp.has("size"):
		var sz := _vec3(bp.size, Vector3(120, 32, 120))
		var w := sz.x
		var h := sz.y
		var d := sz.z
		var wt := float(bp.get("wall_thickness", 2.0))
		var fl: Dictionary = bp.get("floor", {"tex": "tile", "c1": "#d8ccb8", "c2": "#c6b8a0", "c3": "#8c7d66", "uv": [6, 6]}).duplicate()
		fl["tag"] = "nocol"
		var wl: Dictionary = bp.get("walls", {"tex": "stucco", "c1": "#e8d6b8", "c2": "#d8c2a0", "c3": "#b89f78", "uv": [4, 2]})
		# Visual floor (top quad) + clean solid -col floor slab (top at floor_y!)
		var fquad := PlaneMesh.new()
		fquad.size = Vector2(w, d)
		_add_prim(root, "FloorVis", fquad, Vector3(0, floor_y, 0), Vector3.ZERO, fl, sun, ambient)
		_add_col_box(root, "FloorCol", Vector3(0, floor_y - 2.0, 0), Vector3(w + wt * 2.0, 4.0, d + wt * 2.0))
		# 4 inward-facing single-sided visual walls (back-face culled from outside so camera sees in!)
		# QuadMesh faces +Z when rot_y=0:
		#   WallN at z = -d/2 faces +Z (rot_y = 0)
		#   WallS at z = +d/2 faces -Z (rot_y = 180)
		#   WallW at x = -w/2 faces +X (rot_y = 90)
		#   WallE at x = +w/2 faces -X (rot_y = -90)
		_add_wall_quad(root, "WallN", Vector3(0, floor_y + h * 0.5, -d * 0.5), w, h, 0.0, wl, sun, ambient)
		_add_wall_quad(root, "WallS", Vector3(0, floor_y + h * 0.5, +d * 0.5), w, h, 180.0, wl, sun, ambient)
		_add_wall_quad(root, "WallW", Vector3(-w * 0.5, floor_y + h * 0.5, 0), d, h, 90.0, wl, sun, ambient)
		_add_wall_quad(root, "WallE", Vector3(+w * 0.5, floor_y + h * 0.5, 0), d, h, -90.0, wl, sun, ambient)
		# 4 clean convex collision walls behind the quads
		_add_col_box(root, "ColN", Vector3(0, floor_y + h * 0.5, -(d * 0.5 + wt * 0.5)), Vector3(w + wt * 2.0, h, wt))
		_add_col_box(root, "ColS", Vector3(0, floor_y + h * 0.5, +(d * 0.5 + wt * 0.5)), Vector3(w + wt * 2.0, h, wt))
		_add_col_box(root, "ColW", Vector3(-(w * 0.5 + wt * 0.5), floor_y + h * 0.5, 0), Vector3(wt, h, d))
		_add_col_box(root, "ColE", Vector3(+(w * 0.5 + wt * 0.5), floor_y + h * 0.5, 0), Vector3(wt, h, d))
		# Decorative inward baseboard trim (-nocol)
		if wl.has("trim_color"):
			var trim := {"color": wl.trim_color}
			_add_wall_quad(root, "TrimN", Vector3(0, floor_y + 1.1, -d * 0.5 + 0.15), w, 2.2, 0.0, trim, sun, ambient)
			_add_wall_quad(root, "TrimS", Vector3(0, floor_y + 1.1, +d * 0.5 - 0.15), w, 2.2, 180.0, trim, sun, ambient)
			_add_wall_quad(root, "TrimW", Vector3(-w * 0.5 + 0.15, floor_y + 1.1, 0), d, 2.2, 90.0, trim, sun, ambient)
			_add_wall_quad(root, "TrimE", Vector3(+w * 0.5 - 0.15, floor_y + 1.1, 0), d, 2.2, -90.0, trim, sun, ambient)
		if not bool(bp.get("open_sky", false)):
			var cl: Dictionary = bp.get("ceiling", {"color": "#d4d0c8"}).duplicate()
			cl["tag"] = "nocol"
			var cquad := PlaneMesh.new()
			cquad.size = Vector2(w, d)
			_add_prim(root, "CeilingVis", cquad, Vector3(0, floor_y + h, 0), Vector3(180, 0, 0), cl, sun, ambient)

	var parts: Array = bp.get("parts", [])
	for idx in parts.size():
		var p: Dictionary = parts[idx]
		var shape: String = str(p.get("shape", "box"))
		var nm: String = str(p.get("name", "Part_%d" % idx))
		var pos := _vec3(p.get("pos", [0, 0, 0]))
		if bool(p.get("rel_floor", true)):
			pos.y += floor_y
		match shape:
			"box":
				var bsz := _vec3(p.get("size", [4, 4, 4]))
				_add_box(root, nm, pos, bsz, p, sun, ambient)
			"cyl", "pillar":
				var cm := CylinderMesh.new()
				cm.top_radius = float(p.get("top_r", p.get("r", 2.0)))
				cm.bottom_radius = float(p.get("bot_r", p.get("r", 2.0)))
				cm.height = float(p.get("h", 12.0))
				cm.radial_segments = int(p.get("seg", 8))
				cm.rings = 1
				var rot := _vec3(p.get("rot", [0, 0, 0]))
				_add_prim(root, nm, cm, pos, rot, p, sun, ambient)
			"prism", "roof":
				var pm := PrismMesh.new()
				pm.size = _vec3(p.get("size", [10, 6, 10]))
				var rot := _vec3(p.get("rot", [0, 0, 0]))
				_add_prim(root, nm, pm, pos, rot, p, sun, ambient)
	return root
