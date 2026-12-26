"""Recipe of every texture layer: where it comes from and how it is prepared. Order and ids: `src/kit/materials/table.ts`."""
from __future__ import annotations

from dataclasses import dataclass
from typing import Callable

import leaves
import ornament
import synth
from fetch import open_source
from process import Layer, make_layer


@dataclass(frozen=True)
class Recipe:
    sources: tuple[str, ...]
    note: str
    build: Callable[[], Layer]
    #: Height is an opacity mask (leaves).
    mask: bool = False


def photo(source: str, note: str, **options) -> Recipe:
    return Recipe((source,), note, lambda: make_layer(open_source(source), **options))


def drawn(build: Callable[[], Layer], note: str, *sources: str, mask: bool = False) -> Recipe:
    return Recipe(sources, note, build, mask)


#: What lies at the feet or stands at eye height: 1024 px on computers.
SHARP = (
    'plaster', 'plaster-worn', 'concrete', 'limestone', 'ashlar-rough', 'brick-red', 'brick-byzantine', 'brick-old', 'wood-siding', 'wood-dark', 'wood-deck',
    'asphalt', 'asphalt-worn', 'cobble', 'paving-slab', 'paving-interlock', 'granite-slab', 'grass', 'dirt', 'gravel', 'sand', 'rubble', 'travertine', 'facade-mosaic',
    'leaf-broad', 'leaf-plane', 'grass-blades',
)

RECIPES: dict[str, Recipe] = {
    'plaster': photo('acg:Plaster002', 'painted lime plaster', flatten=0.85, grit=0.05),
    'plaster-worn': photo('acg:PaintedPlaster015', 'old plaster with chipped paint', chroma=0.8, flatten=0.5),
    'concrete': photo('acg:Concrete034', 'smooth cast concrete', flatten=0.9, grit=0.11, contrast=0.8, cross=True),
    'limestone': photo('ph:sandstone_blocks_08', 'dressed ashlar with fine joints', contrast=1.9, flatten=0.4, relief=5, ao=1.6),
    'ashlar-rough': photo('ph:large_sandstone_blocks_01', 'weathered city-wall ashlar', flatten=0.7),
    'marble': photo('acg:Marble012', 'white marble with grey veins', chroma=0.4, flatten=0.3),
    'brick-red': photo('acg:Bricks101', 'regular brick, light joints', chroma=0.9),
    'brick-old': photo('acg:Bricks097', 'old brick with lime traces', chroma=0.9, flatten=0.7),
    'roof-tile': photo('ph:clay_roof_tiles_02', 'barrel tiles (alaturka kiremit)', chroma=0.7, flatten=0.4),
    'wood-siding': photo('acg:WoodSiding009', 'painted lapped boards', chroma=0.3),
    'wood-dark': photo('acg:Wood061', 'planed wood grain', chroma=0.6),
    'wood-deck': photo('acg:Planks023A', 'weathered planks', chroma=0.6),
    'metal-brushed': photo('acg:Metal009', 'brushed metal', chroma=0.2),
    'metal-rust': photo('acg:Rust003', 'streaked rust', chroma=0.8, flatten=0.6),
    'corrugated': photo('acg:CorrugatedSteel003', 'weathered corrugated sheet', chroma=0.4, contrast=0.55, flatten=0.6),
    'asphalt': photo('acg:Asphalt027A', 'even asphalt', chroma=0.6, flatten=0.8, contrast=1.15, rough_contrast=1.4, polish=0.12),
    'asphalt-worn': photo('acg:Asphalt026A', 'cracked asphalt', chroma=0.4, contrast=1.5, flatten=0.6, rough_contrast=1.3, polish=0.1),
    'cobble': photo('acg:PavingStones046', 'granite setts (Arnavut kaldırımı)', chroma=0.7, flatten=0.5, rough_contrast=1.3, polish=0.4),
    'paving-slab': photo('acg:PavingStones038', 'square concrete slabs', chroma=0.6, flatten=0.5, polish=0.15, grit=0.04),
    'paving-interlock': photo('acg:PavingStones078', 'interlocking pavers (kilitli parke)', chroma=0.6, flatten=0.6, polish=0.2, grit=0.05),
    'grass': photo('acg:Grass004', 'short grass', chroma=0.6, flatten=0.6),
    'dirt': photo('acg:Ground103', 'dry soil', chroma=0.7, flatten=0.7),
    'gravel': photo('acg:Gravel023', 'crushed stone', chroma=0.6),
    'sand': photo('acg:Ground080', 'beach sand', chroma=0.6, flatten=0.7),
    'rock': photo('acg:Rock030', 'layered rock', chroma=0.6, flatten=0.5),
    'fabric': photo('acg:Fabric030', 'plain weave', chroma=0.3, flatten=0.8),
    'leather': photo('acg:Leather025', 'grained leather', chroma=0.4),
    'tile-white': photo('acg:Tiles107', 'glazed wall tiles', chroma=0.3),
    'parquet': photo('acg:WoodFloor057', 'herringbone parquet', chroma=0.6),
    'bark': photo('acg:Bark012', 'furrowed bark', chroma=0.6, flatten=0.6),
    'rubble': photo('acg:Bricks084', 'rubble wall in lime mortar', chroma=0.8, flatten=0.6),
    'roof-tile-marseille': photo('ph:roof_09', 'interlocking tiles (Marsilya kiremidi)', chroma=0.7, flatten=0.5),
    'bark-plane': photo('acg:Bark009', 'flaking bark of the plane tree', chroma=0.8, flatten=0.4),
    'terrazzo': photo('acg:Terrazzo013', 'cast terrazzo (karo mozaik)', chroma=0.7),
    'brick-byzantine': drawn(synth.byzantine, 'bands of brick and ashlar, as on the land walls', 'acg:Bricks084'),
    'lead-sheet': drawn(synth.lead_sheet, 'dome lead with rolled seams'),
    'copper-patina': drawn(synth.copper_patina, 'verdigris on copper sheet'),
    'granite-slab': drawn(synth.granite_slab, 'sawn granite slabs', 'acg:Granite005A'),
    'travertine': drawn(synth.travertine, 'travertine slabs', 'acg:Travertine001'),
    'facade-mosaic': drawn(synth.facade_mosaic, '2 cm glass mosaic of apartment blocks (BTB)'),
    'curtain-wall': drawn(synth.curtain_wall, 'office glazing, 4 x 2 panels'),
    'carpet': drawn(ornament.carpet, 'mosque carpet, tone on tone'),
    'metal-plate': drawn(synth.metal_plate, 'tread plate', 'acg:DiamondPlate003'),
    'iznik': drawn(ornament.iznik, 'İznik tiles of 25 cm'),
    'mosaic': drawn(ornament.mosaic, 'gold-ground wall mosaic'),
    'stained-glass': drawn(ornament.stained_glass, 'coloured glass in plaster tracery (revzen)'),
    'kilim': drawn(ornament.kilim, 'flat-woven rug'),
    'hedge': drawn(leaves.hedge, 'clipped hedge', 'acg:LeafSet024', 'acg:LeafSet001'),
    'leaf-broad': drawn(leaves.broad, 'eight twigs of a broad-leaved tree', 'acg:LeafSet024', mask=True),
    'leaf-plane': drawn(leaves.plane_tree, 'eight twigs with lobed leaves (plane, maple)', 'acg:LeafSet010', mask=True),
    'leaf-cypress': drawn(leaves.cypress, 'eight cypress sprays', 'acg:LeafSet019', mask=True),
    'leaf-ivy': drawn(leaves.ivy, 'eight shoots of ivy', 'acg:LeafSet017', mask=True),
    'leaf-pine': drawn(leaves.pine, 'eight pine twigs', mask=True),
    'leaf-blossom': drawn(leaves.blossom, 'eight blossoming twigs', mask=True),
    'leaf-palm': drawn(leaves.palm, 'palm frond', mask=True),
    'grass-blades': drawn(leaves.grass_blades, 'lawn, clover, tall grass and meadow flowers', mask=True),
}
