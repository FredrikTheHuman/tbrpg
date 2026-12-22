# public/assets

| fil | innhold | lages av |
|---|---|---|
| rom.glb | Rommet: geometri og teksturer (WebP), meshopt-komprimert. UV1 = lysmap, `_LYSDAG`/`_LYSMORKT` = hjørnelys | tools/blender/rom.py, rom_pakk.mjs |
| rom-omgivelse-dag.exr, rom-omgivelse-morkt.exr | Ekvirektangulær HDR rendret i Cycles fra (0, 0,15, 0). Samme orientering og radiansskala som three-scenen (midten = +x). Kilde til PMREM, glass og skygger | rom.py env |
| rom-lys-dag.exr, rom-lys-morkt.exr | Diffus lysmap (radians/albedo; lightMapIntensity = π) for alt stort inventar | rom.py bak |
| rom-benk-dag.exr, rom-benk-morkt.exr | Samme for selve benkeplaten, UV = x ∈ [-1,1, 1,1], z ∈ [0,38, -0,42] | rom.py bak |
| rom-benk-farge/-normal (flis 0,40 m), -ruhet/-slitasje (hele platen) | Benkeplatens overflate | rom_teksturer.py |
| rom-utsikt.webp | Utsikten gjennom vinduene, ±90° × ±45° om vinduets normal | rom_lys.py |
| rom.json | Nøkkellys, skyggeretninger, armaturstyrker, vindusmål | rom_lys.py |

Lastes av `src/render/room.ts` (`loadRoom`). Radiansskala: hvit diffus flate på benken ≈ 1,0 i dagslys.
