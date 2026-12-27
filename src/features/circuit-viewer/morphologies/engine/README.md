# Circuit morphology engine

Draws a circuit's cells: its somas, its morphologies over them, a pack's boxes at the levels the view needs, the spikes and the electrodes. The in-depth reference: how each part works, and why it is done that way. For the overview (which circuit is drawn how, the hosts, the status and where to change what) see [../../README.md](../../README.md). How the morphologies are read is in [../load/README.md](../load/README.md).

Positions are in µm around the circuit's centre, which the view orbits. Timings are on an M4 Pro in Chrome.

## Two tiers

`CircuitView` ([circuit-view.ts](circuit-view.ts)) holds everything both tiers share: the data, the cell table, the detail, the stream, the pick, the spikes and the dots. A tier adds its renderer and its materials:

- `CircuitMorphologyGPU` ([webgpu/circuit-morphology-gpu.ts](webgpu/circuit-morphology-gpu.ts)): three's WebGPU renderer, with the culling, the ambient occlusion and the spikes' bloom of its own.
- `CircuitMorphologyViewer` ([circuit-morphology-viewer.ts](circuit-morphology-viewer.ts)): WebGL 2, straight onto the antialiased canvas.

Both are a `SceneView` ([viewer-3d/engine/scene-view.ts](../../../viewer-3d/engine/scene-view.ts)): the cameras, the controls, the glide and the render-on-demand loop the morphology and EM viewers share.

```mermaid
flowchart TD
  start(["createCircuitView"]) --> chosen{"WebGL 2 chosen<br/>in the debug tools?"}
  chosen -- yes --> gl(["WebGL 2"])
  chosen -- no --> lost{"A WebGPU view gave out<br/>on this page?"}
  lost -- yes --> gl
  lost -- no --> gpu{"navigator.gpu?"}
  gpu -- no --> gl
  gpu -- yes --> probe{"probeWebGPU: an adapter, not a fallback one,<br/>buffers of 512 MiB at least, a device?"}
  probe -- no --> gl
  probe -- yes --> start2{"The engine starts, three's<br/>hooks are as expected?"}
  start2 -- no --> gl
  start2 -- yes --> webgpu(["WebGPU"])
```

- The WebGPU engine's module is fetched while the device is asked for ([create-view.ts](create-view.ts)). The device is asked with every feature the adapter has, as three asks for its own device: three's shaders depend on some of them (`float32-filterable`, `subgroups`, `clip-distances`). Buffers go up to 2 GiB ([probe.ts](probe.ts)).
- The engine reaches into a few of three's private parts, all listed in [webgpu/three-hooks.ts](webgpu/three-hooks.ts): the GPU object behind each of three's (`backend.get`), to bind buffers of its own; the timestamps of a frame; three's own loop; and the fields of `GTAONode` the occlusion's setup reads (`GTAO_PARTS`). `three` is pinned to one release in `package.json`, so a bump is its own change and runs `three-hooks.test.ts`. `checkHooks` checks the one the engine cannot do without, `backend.get`, once the renderer is ready. A release of three without it is `Unfit`, and the view is drawn with WebGL 2 rather than broken.

Once drawing, a WebGPU view can give out:

| What | Then |
| --- | --- |
| The device is lost | `onLost`: the view is made again. After the first reset it is tried once more on WebGPU, as the browser often hands out a new device; after a second, it and every view made after on the page are drawn with WebGL 2, and the status says so. |
| The arena's buffers are out of memory | The arena is made again without its base, on the same device. Where there was no base to drop, or that fails too, the view and every one after are drawn with WebGL 2. |
| The culling cannot run | Every box in view counts as seen, and every segment is drawn |
| The somas' culling cannot run | The cloud is drawn by pieces, as on WebGL 2 |
| The ambient occlusion cannot run | Frames are drawn without it; where only the glow failed, without the glow; where only the occlusion's wide term failed, without that term |

A WebGL 2 view whose context the browser takes back, most often the oldest where a page asks for more than it allows, tells `onLost` too, and is made again on WebGL 2, the cells it was given handed to the new one. After three lost graphics a view is not made again: `CircuitCells` says the graphics were reset and offers to reload the page.

## Detail

A pack holds three levels, or the coarser two for a circuit whose three are too many; each box of space is drawn at one of them, or not at all. `chooseDetail` ([detail.ts](detail.ts)) chooses, box by box:

1. The box, grown by a quarter of its side (`REACH`), as a box holds segments whose far end it holds, is tested against the frustum.
2. In view, the µm a device pixel spans where the box comes nearest the eye picks the coarsest level whose tolerance is within 2 of them (`DETAIL_PIXELS`).
3. **The floor** (`DetailRules.wholeFloor`): the finest level at which every box of the pack fits the budget. Every box is drawn at least at it, in view or not, so that a small circuit is drawn finest whatever the view, and turning it reads nothing. A circuit whose finer levels are all over the budget has no floor.
4. Of a pack still coming in, a box is wanted no finer than its bytes in allow (`readableAt`).
5. **The budget.** A box over it by itself goes to the finest level it fits at, so that it does not take the others with it. Then, over it, boxes go coarser a level at a time, those farthest from what the view turns about first. Still over it at the coarsest, every box in view is left out: their somas are drawn, and the status says to zoom in. The budget counts segments in blocks of 64, as the arena holds them, and on WebGPU only those finer than the base, which is always drawn.

The budgets are 4M segments on WebGPU and 2M on WebGL 2 (`SEGMENT_BUDGET`). `chooseDetail` runs before a frame where the camera, the view's size, the rules, the motion, the seen boxes or the bytes in have changed, in `beforeDraw` rather than with the frame's other work, as the near and far planes are set by then.

On WebGPU with a base, a box in view may go finer than its base only while the culling sees it (*Seen boxes*).

## The stream

`DetailStream` ([detail-stream.ts](detail-stream.ts)) brings the arena to what the view wants:

- **Reads.** One batch in flight, of at most 250,000 segments, from the pack's worker. The bases of the boxes in view first, then the finer levels wanted, nearest the focus first, then the other bases. A box that fails to read is left out, and not asked for again.
- **Finer only at rest.** While the view moves, nothing finer is read, and with a base nothing at all: a turn draws what is there.
- **Coarser at once.** A box wanted coarser goes back to its base, or out, with no read. A box wanted at the floor keeps what it has until its level is read.
- **Placing** is paced to 4 MB of upload a turn of the loop, those that make room first, so that a frame stays short. A box's arrays are detached once it is placed, or dropped unplaced, rather than left for the collector: after a whole load they were most of a gigabyte of the Male CNS's page.

### Seen boxes

With a base, the culling marks the blocks it found seen or just hidden, and the marks are read back a frame or two late (`see`).

- A box marked within the last 30 reads is seen while the view moves. At rest, within the last 4 reads of frames drawn at rest (`LINGER`).
- A box not seen keeps the level it has while the view rests, finer or coarser, so that no frame at rest takes away what it hides.
- As the view moves, a box not seen goes back to its base. One let go of at rest is not asked for again until the view moves or the rules change.
- The frame after a box is put or taken out, or a base in view comes in, tests against kept segments that have lost what the box had drawn, or lack the base, so it sees through. Its marks do not count (`SEES_THROUGH`), and at rest one more frame is drawn, whose marks do. Otherwise a box behind it would count as seen, and could take the budget from the boxes really seen.
- A read still on its way when a box is put or taken out no longer counts at rest, as a block it marked may now hold another box.

## The arena

`SegmentArena` ([segment-arena.ts](segment-arena.ts)) holds the segments drawn: the two ends with their radii, and a word of cell and section type. On WebGL 2 that is 36 bytes a segment, the ends as eight floats. On WebGPU it is 24, the ends packed into five words ([../load/packed-ends.ts](../load/packed-ends.ts)): the pack's worker hands them over packed, the arena holds and uploads them so, and the segments' vertex stage and the culling's segment test unpack them ([webgpu/packed-ends-wgsl.ts](webgpu/packed-ends-wgsl.ts)). The arena unpacks a block at a time only to work out the box round it.

- A box's segments start a block of 64 and its last block is padded with holes. Each block keeps the box round its segments, which the culling tests.
- A box taken out leaves a hole: its words are marked `HOLE`, which the shaders draw nothing of, and its blocks are emptied. Only those words are uploaded.
- A box goes into the smallest hole it fits, or at the end. Where neither has room, every box is moved down to close the holes. The arena has room for the most the budget allows and a quarter more, so that this is seldom needed.
- Only what lies before the end is drawn and uploaded.

**The base.** On WebGPU, where the coarsest level of every box fits one storage binding, the arena starts with room for each box at it, in box order, never moved. A box put at a finer level has its base made holes in the same upload, and its base shown again when it is taken out. So every draw of the arena draws each box once. The base's ends are written to the GPU as they are read and kept nowhere on the page: to hide a base and show it again the arena needs only its words and its blocks, which it keeps. The culling's depth prepass, which draws last frame's kept segments, never tests against geometry the frame does not draw, with no second copy of the arena to swap between. It may test against less than the frame draws, for the one frame after a box is put or taken out (*Seen boxes*).

On WebGL 2 the arena is three's instanced attributes, uploaded by range. On WebGPU it is buffers the engine owns and three binds (`shareBuffer` in [webgpu/three-hooks.ts](webgpu/three-hooks.ts)), uploaded with `writeBuffer` and drawn by indirect draws from the culling's lists ([webgpu/arena-gpu.ts](webgpu/arena-gpu.ts)).

## Culling, on WebGPU

A frame:

```mermaid
flowchart TD
  kept["Last frame's kept segments<br/>drawn to depth, 4× multisampled"] --> resolve["Resolve: the farthest sample<br/>of each pixel, in µm"]
  resolve --> pyramid["Pyramid: the farthest of each 2 × 2,<br/>level by level"]
  pyramid --> blocks["Blocks: each block's box<br/>against the frustum and the pyramid"]
  blocks --> segs["Segments of the blocks left:<br/>2 × 2 texels, then along their rows"]
  segs --> lists["Seen list, and kept list:<br/>seen, or hidden by under 3 µm"]
  lists --> draw["The seen list drawn,<br/>flat and tubes, by indirect draws"]
  lists -. "next frame" .-> kept
  lists -. "marks, read back" .-> seen(["Seen boxes"])
```

- One compute pass does it all ([webgpu/culling.ts](webgpu/culling.ts), [webgpu/culling-wgsl.ts](webgpu/culling-wgsl.ts)): one workgroup a block, one thread a segment.
- The occluders are last frame's kept segments, not this frame's drawn twice. A segment hidden by up to 3 µm (`KEEP_UM`) is kept too: as the view moves, what was seen parts in thin cracks, and with nothing behind them every block would show through one. The next frame draws every kept segment to depth, so a deeper shell costs frame time: on the whole Male CNS, 10 µm kept 2.4M segments to show 0.7M, and took 5 ms a frame more.
- **The width tested.** A segment is tested no thinner than it is drawn, 0.75 px of radius (`MIN_RADIUS`), and at twice that while a spike replay is loaded, when a glowing cell is drawn at twice. Tested at twice with nothing lit, the whole Male CNS drew 0.68M segments in place of 0.60M and took 0.8 ms a frame more.
- **Hidden cells.** While the cell table hides cells (a table row under the pointer, a filter), their segments go on neither list and mark no block, and the kept list is left as it was, with last frame's seen segments drawn to depth beside it. Tested against only the cells on show, every hidden segment would count as seen and be kept, and the frame they came back in would draw them all to depth: on the whole Male CNS that loses the device on Apple GPUs ("Too much geometry to support memoryless render pass attachments").
- **A stale kept list.** A kept list made for another view hides little, and a frame tested behind it sees nearly the whole arena: after a jump of the view (`resetView`, a turn to an axis, a big step of a drag), or as hidden cells come back after a turn. A pass that draws that many segments into the frame's memoryless buffers loses the device on Apple GPUs. Two things stop it. Where the view is far from the kept list's ([webgpu/kept-view.ts](webgpu/kept-view.ts)) and no cell is hidden, the frame is tested twice: the first test makes the kept list again, the second is run behind it, and its lists are the ones drawn. And a last pass caps the seen draws at 6M segments (`MOST_SEEN`), whatever the tests saw: such a frame draws part of what it saw, its marks are left out, and another follows it. After 30 such frames on end (`CLAMPED_FRAMES`) no more follow, and a read after those is taken as it is, so the boxes it marked are read on. The depth before the tests is drawn into buffers that are stored, so the kept list may be of any length.
- The kept list is as long as the arena, so no frame overfills it. The seen list has room for what its draws take, `MOST_SEEN` flat segments from its start and as many tubes back from its end, and is no longer than the arena (`seenRoom`). The test writes no more of either: what is seen past that is counted and not drawn. The counts, the draws' arguments and the marks are read back from a pool of 8 buffers. Where none is free, the last test is read once one is, so that the last before the view rests always is. A read of an arena since replaced is dropped.
- **Somas** are culled the same way, one thread a soma tested as a sphere, where they are drawn opaque and alone ([webgpu/soma-culling.ts](webgpu/soma-culling.ts)). After a jump of the view, the first test draws the cloud's pieces to depth instead of the somas kept: those kept for another view hide little in this one, nearly every soma would be seen, and the driver would hold hundreds of MB more until the view rests.

WebGL 2 has no culling of its own: three culls the cloud's pieces by their bounds, and the detail is chosen by frustum and pixels alone.

## Somas

The cloud ([soma-cloud.ts](soma-cloud.ts)) draws a soma as a low hexagonal pyramid shaded as a sphere, or as a flat quad once under 3 px across (back to pyramids over 3.6 px).

- It is cut into pieces of nearby somas in Morton order, at most 512 pieces, so that three culls those out of view and draws the near ones first. Past 100,000 somas the order is worked out in a worker (`loadMortonSorted`), and the pieces are made once it is in, the cloud drawn whole meanwhile. Somas that come in later (`growSomas`) are ordered there too, those on show kept until then. A soma with no position is left out.
- Translucent, it is drawn whole, in the page's order, so that blending does not follow the pieces: each soma is the cell of its instance, and the mesh, made the first time, is kept hidden while the somas are opaque.

With morphologies, each soma is a quad ray-cast as a sphere ([impostors.ts](impostors.ts)).

- On WebGPU, a soma under 32 device pixels across is drawn as a flat disc instead: its quad stands at the sphere's nearest point and its fragments write no depth of their own, so those hidden are not shaded (`BALL_FROM_PX` in [webgpu/gpu-uniforms.ts](webgpu/gpu-uniforms.ts)). It is lit as the sphere, so what changes is where it meets its neighbours: discs overlap where spheres would cut into each other, and a fibre touching a soma's rim may go under it. With every soma of the Male CNS ray-cast in depth, the whole circuit took 3.3 ms more a frame at 2560×1600 and 5.3 ms more at 3456×2234.
- The picks draw the same two kinds, so that a pick finds the cell the look shows. The line through what covers a lit cell draws every soma as a sphere: it tests no depth.

## Segments and shading

- **Segments** are one quad each. On WebGL 2 a quad is shaded as a cylinder across its width at one depth, the tube's nearest.
- On WebGPU, a segment wider on screen than 48 device pixels is ray-cast as a rounded cone that meets the next in a round joint, writing its own depth (`TUBE_FROM_PX` in [webgpu/gpu-uniforms.ts](webgpu/gpu-uniforms.ts)). From 12 px, CA1's 300 cells took 15 ms more a frame zoomed 16 times in; from 48 px, 2.6 ms. A tube discards what lies behind the farthest depth before the tests, so that it is not shaded under what covers it.
- **The look** is the morphology viewer's Studio ([looks.ts](../../../viewer-3d/engine/looks.ts)). On WebGPU the materials are three's node materials, tone mapped as on WebGL 2.
- **Ambient occlusion**, on WebGPU at rest ([webgpu/occlusion-gpu.ts](webgpu/occlusion-gpu.ts)): GTAO at half resolution, from a surface target the cells write beside their colour.
  - Its depth is linear, in two 16-bit halves: the depth buffer's own steps were about 2 µm a millimetre away, which banded a far sphere.
  - Moving frames leave it out, but keep their resolution: they are drawn through targets of the canvas's size, which a cut in resolution would make again.

## Picking, cells and spikes

- **Pick** (`numberAround` in [circuit-view.ts](circuit-view.ts)): the cells are drawn as ids, `cell + 1` across a pixel's bytes, into a small target round the pointer, and read back asynchronously; the id nearest the middle wins. Of morphologies read a cell at a time, the same read gives the segment, so the section and its offset.
- **The cell table** ([cell-table.ts](cell-table.ts)): a texel a cell, in rows of 2,048, the widest texture WebGL 2 promises. Its colour, or none for hidden, or by section; a glow texture rewritten each frame of a replay for the cells lit, only the rows they are in uploaded (on WebGPU written to three's texture straight, as three would upload it whole); the crowding. A segment's word keeps the cell in 24 bits (`CELL_MASK`), so a view takes 16.7M cells at most.
- **Spikes** ([spike-light.ts](spike-light.ts)): the time since a cell's last spike is read back from its glow, which falls by e every afterglow. From it, a band runs out from the soma along the fibres at 400 µm a second of the wall clock, the whole cell kept a quarter lit behind it. In the cloud, a soma swells and is drawn opaque. On WebGL 2 the band is always drawn on the morphologies. On WebGPU it is drawn while the scene settings' Spike glow switch is on, with a bloom and a line drawn through the cells in front of a lit one.
- **The segments read the spikes only while a replay is loaded**, on WebGPU. Their look materials come in two kinds: one lit by the spikes, and one that reads nothing of them (no glow or soma texel, no band, no spike colour) and draws what an unlit cell is drawn as. Both kinds are on the same quads, and each frame is drawn with the kind for whether a replay is loaded (`drawBySpikes`, by the materials' `visible`), the switch the tests' width follows. The materials are made as with no replay loaded, so a frame the switch missed would draw no segment twice. With none loaded, the whole Male CNS takes 0.5 ms a frame less moving and 0.9 ms less with the occlusion, all of it in the scene's pass. With the perspective camera the scene's pass takes 0.3 ms less without the occlusion and 0.4 ms more with it; why was not found. The somas and the depth before the tests keep one kind: a second drew the somas 0.03 ms faster, and the depth's pass no faster.
- **Electrodes, synapses and markers** ([electrodes.ts](electrodes.ts)): discs with a ring, drawn over the cells; synapses depth-tested among them. A host's contacts may be drawn among the cells too (`among`), in two passes with opposite depth tests: solid, ringed and with a halo where nothing is nearer, and blended where something is, with no halo, to read as behind it, and fainter the further across the array. Blended contacts write no surface for the ambient occlusion, as every dot over the cells does. Over morphologies the depth test says little, as most contacts have a branch in front of them, so such contacts are drawn over the cells instead: with a halo, larger and more opaque on the near side of their array, and with their depth squeezed in front of all else, so that the near ones still cover the far ones. The page tests their hits. The electrodes and voxels count in `clipBounds`, so the clip range keeps them however far they lie from the cells; `bounds`, and so the framing, holds the cells alone.
- **Voxels** ([voxels.ts](voxels.ts)): a host's boxes, each with its own size, colour and opacity, blended among the cells and under the electrodes, as a report's field through the tissue. They are not picked. They are drawn far to near: a host gives them as planes of rows (`IVoxelLattice`), and `VoxelOrder` walks those from the outside in, towards the eye. No two boxes that do not overlap can then be blended the wrong way round, whatever their shape, which their centres' depth does not promise. The order changes only as the eye crosses the gap between two boxes, and is written only then, so that a turn of the view costs three binary searches a frame in place of a sort. A layer may have a frame of its own (`TVoxelFrame`), for a grid turned away from the circuit's axes: its boxes and lattice stay square in that frame, the eye is taken into it for the order, and the mesh is turned out of it, so that neither the order nor the shaders of either tier change. There are two passes, with opposite depth tests: at its own opacity where nothing is nearer, and fainter where something is. The hidden pass goes first and shares the mesh's geometry and order, which keeps the blending far to near, since what is hidden at a pixel lies behind the surface there and the rest in front of it. A frame with boxes has no ambient occlusion: the occlusion reads one surface per pixel, and a box would leave its own in place of what shows through it.

## Settings

| Name | Where | Value | What it sets |
| --- | --- | --- | --- |
| `SEGMENT_BUDGET` | `detail.ts` | WebGPU 4M (finer than the base), WebGL 2 2M | The most segments drawn at once |
| `DETAIL_PIXELS` | `detail.ts` | 2 | The device pixels a level's tolerance may span |
| `BATCH_SEGMENTS` | `detail-stream.ts` | 250,000 | The most segments asked of the worker at once |
| `PLACED_SEGMENTS` | `detail-stream.ts` | 4 MiB of them | Placed in a turn of the loop |
| `LINGER` | `detail-stream.ts` | 30 reads moving, 4 at rest | How long a box counts as seen |
| `BLOCK` | `segment-arena.ts` | 64 | Segments a block, as culled and as the budget counts |
| `LEAST_BUFFER`, `MOST_BUFFER` | `probe.ts` | 512 MiB, 2 GiB | The least binding WebGPU must give, the most asked for |
| `KEEP_UM` | `webgpu/culling-wgsl.ts` | 3 µm | How far behind what hides it a segment is kept, to hide others |
| `BLOCK_TEXELS`, `ROWS` | `webgpu/culling-wgsl.ts` | 8, 4 | Where a test moves to a coarser level of the pyramid |
| `MOST_SEEN` | `webgpu/culling-wgsl.ts` | 6M | The most segments the seen draws draw in a frame |
| `STALE_TURN`, `STALE_ZOOM_OUT`, `STALE_PAN` | `webgpu/kept-view.ts` | 15°, 1.5×, 0.25 view heights | How far the view may be from the kept list's before a frame is tested twice |
| `TUBE_FROM_PX` | `webgpu/gpu-uniforms.ts` | 48 | From how wide a segment is a tube |
| `BALL_FROM_PX` | `webgpu/gpu-uniforms.ts` | 32 | From how wide a morphology's soma is ray-cast in depth |
| `AO_SCALE`, `AO_RADIUS_CSS`, `AO_SAMPLES` | `webgpu/occlusion-gpu.ts` | 0.5, 32, 16 | The occlusion's resolution, reach and samples |
| `QUADS_BELOW_PX`, `PYRAMIDS_ABOVE_PX` | `soma-cloud.ts` | 3, 3.6 | When a soma is a quad |
| `PULSE_UM_PER_S` | `spike-light.ts` | 400 | How fast a spike runs out from the soma |
| `MIN_RADIUS` | `impostors.ts` | 0.75 device px | The least radius a fibre is drawn with, so that a thin one far away is not left in dashes |
| `GLOW_WIDTH` | `impostors.ts` | 2 | How many times that radius a cell glowing in full is drawn at the least, and tested at while a replay is loaded |

## Limitations

- No test runs a real WebGPU device. The tiers' logic runs on a fake one (`fake-gpu.ts`), and the arena drawn the WebGPU way runs on the WebGL 2 view.
- Zoomed in on the largest circuits, the GPU process holds over 2 GB at rest, which the driver keeps rather than the engine.
- With a base, the base is read before the finer levels, even where the floor will draw every box finer.
- On WebGL 2 the budget draws the whole fly brain, whose coarsest level is 18.6M segments, as somas alone.
- A soma is a sphere: the soma's traced outline is not drawn.

## Considered, and left out

- **Simplifying in the browser.** The levels are made once by the pack's writer, where the browser would make them at each visit.
- **Two copies of the arena, swapped between frames,** so that the prepass never reads a box at two levels. The base hidden in the same upload already ensures that.
- **Sorting the segments by Morton order in the pack's writer.** A run's points are coded one from the last, so another order is another format; the worker sorts each box as it reads it instead.

## Layout

```
circuit-view.ts            CircuitView: what both tiers share, the frame's work, pick, spikes, dots
create-view.ts             which tier draws a view, and WebGL 2 for the page once WebGPU gave out
probe.ts                   the WebGPU adapter and device, or why not
circuit-morphology-viewer.ts   the WebGL 2 tier
detail.ts                  the level each box is drawn at, the floor, the budget
detail-stream.ts           the boxes read, placed and let go of; seen boxes
segment-arena.ts           the segments drawn, in blocks with holes, the base
impostors.ts               segments and somas as quads, on the Studio look; the pick
soma-cloud.ts              the somas alone, in pieces
cell-table.ts              a texel a cell: colour, glow, crowding
spike-light.ts             how a spike lights a cell
electrodes.ts              electrodes, synapses and markers as discs
voxels.ts                  a host's translucent boxes
webgpu/
  circuit-morphology-gpu.ts   the WebGPU tier: the frame, its fallbacks, the timing
  arena-gpu.ts             the arena's buffers, shared with three
  culling.ts, culling-wgsl.ts   the culling and its read-back
  depth-pyramid.ts         the depth prepass's target and the pyramid
  soma-culling.ts          the somas' culling
  impostors-gpu.ts         segments, tubes and somas as node materials; the line through
  soma-cloud-gpu.ts, dots-gpu.ts, cells-wgsl.ts   the cloud, the dots, the cell table, in WGSL
  occlusion-gpu.ts         the ambient occlusion and the glow
  gpu-uniforms.ts          the uniforms the nodes read
  three-hooks.ts           what the engine reaches into three for
  error-scope.ts, usage.ts helpers
```

Tests: `src/__tests__/circuit-morphologies/`: the tiers (`create-view.test.ts`), the WebGL 2 view end to end (`circuit-morphology-viewer.test.ts`), the detail, the stream and the arena, with a fuzz run of random views (`detail-stream-fuzz.test.ts`), the culling's lists and read-back, the somas' culling, three's hooks, the impostors, the cloud and the cell table.
