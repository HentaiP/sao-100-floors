// 建築／道具共用紋理陣列的層表。順序必須與 .pipeline_tmp/grand/bl/kit.py 的 LAYERS 一致，只能往後加。
// [名稱, 公尺／tile, 粗糙度下限, 粗糙度上限, 金屬度]
// ai_assisted: true
export const KIT_LAYERS = [
  ['plain', 1.0, 0.45, 0.85, 0], ['planks_deck', 2.4, 0, 1, 0], ['wood_weathered', 2.0, 0, 1, 0], ['timber_dark', 2.0, 0, 1, 0], ['wood_light', 1.6, 0, 1, 0], ['rubble_wall', 3.0, 0, 1, 0], ['dressed_stone', 2.0, 0, 1, 0],
  ['roof_slate', 3.0, 0, 1, 0], ['roof_shingle', 3.0, 0, 1, 0], ['thatch', 2.5, 0, 1, 0], ['plaster_aged', 3.0, 0, 1, 0], ['bark', 1.2, 0, 1, 0], ['straw_hay', 1.2, 0, 1, 0], ['log_ends', 1.0, 0, 1, 0], ['canvas', 1.5, 0, 1, 0],
  ['burlap', 0.8, 0, 1, 0], ['rope', 0.24, 0, 1, 0], ['wicker', 0.5, 0, 1, 0], ['rug', 1.2, 0, 1, 0], ['leather', 1.0, 0, 1, 0], ['paper_notes', 1.0, 0, 1, 0], ['iron_forged', 1.0, 0, 1, 0.75], ['copper_kettle', 1.0, 0, 1, 0.85],
  ['salt_granular', 1.2, 0, 1, 0], ['window_leaded', 1.2, 0, 1, 0], ['boat_paint', 1.0, 0, 1, 0], ['wattle_fence', 1.0, 0, 1, 0], ['salt_rock', 6.0, 0, 1, 0], ['flagstone', 4.0, 0.92, 0.72, 0], ['paving_blocks', 4.0, 0.92, 0.70, 0],
  ['cobble_rough', 3.0, 0.95, 0.78, 0], ['moss', 1.5, 0.98, 0.9, 0], ['salt_crust', 3.0, 0.9, 0.68, 0], ['cliff_pale', 8.0, 0.95, 0.8, 0], ['cliff_dark', 8.0, 0.92, 0.72, 0], ['dirt_path', 3.0, 0.97, 0.88, 0],
  // 以下為地形層（36 起）
  ['grass_turf', 2.6, 0.98, 0.86, 0], ['grass_dry', 2.8, 0.98, 0.86, 0], ['heath', 3.0, 0.98, 0.88, 0], ['shingle_beach', 3.0, 0.92, 0.7, 0], ['rock_rubble', 4.0, 0.95, 0.8, 0], ['sand_wet', 4.0, 0.7, 0.45, 0], ['seaweed_mud', 3.0, 0.75, 0.4, 0],
  ['forest_floor', 3.0, 0.98, 0.9, 0], ['field_soil', 3.2, 0.98, 0.9, 0], ['salt_flat', 6.0, 0.85, 0.6, 0],
  // 城塞、遺跡與水晶（46 起）
  ['ashlar', 3.2, 0, 1, 0], ['ashlar_dark', 3.2, 0, 1, 0], ['carved_frieze', 2.0, 0, 1, 0], ['lead_sheet', 2.0, 0, 1, 0.35], ['crystal', 2.0, 0, 1, 0], ['iron_plate', 1.5, 0, 1, 0.8], ['bronze', 1.0, 0, 1, 0.85], ['stained_glass', 1.2, 0, 1, 0],
  ['fallen_plate', 4.0, 0, 1, 0.45], ['crest_cloth', 1.0, 0, 1, 0], ['mosaic_floor', 4.0, 0, 1, 0],
];
/** 風化類別：1 石材（雨痕、苔、整體明暗變化）、2 木材與屋頂、3 金屬、0 其他 */
const STONE = 'rubble_wall dressed_stone flagstone paving_blocks cobble_rough cliff_pale cliff_dark ashlar ashlar_dark carved_frieze plaster_aged rock_rubble mosaic_floor'.split(' ');
const TIMBER = 'planks_deck wood_weathered timber_dark roof_slate roof_shingle thatch lead_sheet boat_paint'.split(' ');
export const KIT_CLASS = KIT_LAYERS.map((l) => (STONE.includes(l[0]) ? 1 : TIMBER.includes(l[0]) ? 2 : l[4] > 0.4 ? 3 : 0));
export const KIT_LAYER_NAMES = KIT_LAYERS.map((l) => l[0]);
export const KIT_INDEX = Object.fromEntries(KIT_LAYERS.map((l, i) => [l[0], i]));
