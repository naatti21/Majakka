# Kaiku 3D models

Drop a sculpted, rigged Kaiku here as a `.glb` file and list it in `models.json`. The map then
draws that species from the file with its idle animation; species without a file keep the
procedural model from `../creatures.mjs`.

```json
{"FLINTAIL":{"file":"flintail.glb","height":1,"yaw":0,"clip":"Idle"}}
```

- `height`: height in creature units (1 = procedural creature height). Default 1.
- `yaw`: degrees that turn the model to face +z (towards the viewer at bearing 0).
- `clip`: animation to loop. Default: the first animation in the file.

Budget per model for phones: under 15 000 triangles, one 1024 px texture set, under 1.5 MB.
Original designs only (see `species.mjs` for each Kaiku's look); keep the source file and
its licence notes next to the `.glb`.
