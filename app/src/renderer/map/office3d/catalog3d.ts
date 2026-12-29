// 물건 번호(itemId) → 3D 모형. 상점 가구·소품·레벨 전용은 예전 그림과 같은 종류의 모형에 잇는다
import type { Want } from './build3d.ts'
import { extra3d, type Cat3d } from '../../../shared/office3d.ts'

export type ModelRef = readonly [model: string, ...args: (string | number)[]]

const OF: Record<string, ModelRef> = {
  fern: ['pot', 11], cactus: ['cactus'], 'flower-pot': ['flowerVase'], monstera: ['monstera'], bookshelf: ['shelf', 4], fishbowl: ['fishbowl'], 'fig-tree': ['tree', 5], 'floor-lamp': ['floorLamp'], 'lava-lamp': ['lavaLamp'], 'beanbag-blue': ['beanbag', '#b9cdea'], 'rug-round': ['rug', '#cfe0f7'], 'coffee-machine': ['coffeeCart'],
  whiteboard: ['whiteboard'], dartboard: ['dart'], globe: ['globe'], tv: ['tvSet'], 'arc-lamp': ['ringLight'], easel: ['easel'], 'sofa-green': ['sofa', '#7fc79a'], 'sofa-pink': ['sofa', '#f09ab0'], 'punching-bag': ['punch'], popcorn: ['popcorn'], arcade: ['arcade'], 'record-shelf': ['recordShelf'], icecream: ['iceFridge'], jukebox: ['jukebox'], bonsai: ['topiary'], gacha: ['gacha'],
  'clock-tower': ['clock'], 'neon-sign': ['neon'], 'partition-low-fabric': ['lowWall', '#cfe0f7', 1.8], 'partition-low-fabric-1': ['lowWall', '#cfe0f7', 0.95], 'partition-low-glass': ['glassPanel', 2.8, 0.9], 'partition-low-wood': ['lowWall', '#ecdcc6', 1.8], 'partition-wall-white': ['whiteWall'], 'partition-wall-wood': ['woodWall', 2.8], 'partition-wall-wood-1': ['woodWall', 0.95], 'partition-wall-brick': ['brickWall'], 'partition-wall-green': ['greenWall'], 'partition-wall-glass': ['glassPanel', 1.9, 1.5],
  'book-stack': ['bookStack'], 'box-pile': ['movingBox'], 'umbrella-stand': ['umbrellas'], 'snack-basket': ['snackBasket'], 'cork-board': ['corkBoard'], 'mini-fridge': ['miniFridge'], parrot: ['parrot'], foosball: ['foosball'], treadmill: ['treadmill'], aquarium: ['aquarium'], 'cat-tower': ['catTower'], 'dog-bed': ['dogBed'], 'rug-persian': ['matRug', '#e9a79b'], 'pool-table': ['pool'], claw: ['claw'], piano: ['piano'], trophy: ['trophy'], statue: ['goldStatue'], 'vr-booth': ['vrBooth'], robot: ['robot'], rocket: ['rocket'], dino: ['dino'], 'gold-bar': ['goldVault'],
  'air-purifier': ['airPurifier'], 'massage-chair': ['massage'], 'magazine-rack': ['magazine'], fireplace: ['fireplace'], 'yoga-mat': ['yoga'], 'climbing-wall': ['climbWall'], 'cold-brew': ['coldBrew'], 'drone-dock': ['droneDock'], 'cotton-candy': ['cottonCandy'], 'sushi-belt': ['sushiBelt'], spotlight: ['spotlight'], 'holo-globe': ['holoGlobe'], 'fire-pit': ['firePit'], greenhouse: ['greenhouse'], 'wine-cellar': ['wineCellar'], planetarium: ['planetarium'], 'red-carpet': ['redCarpet'], 'ai-core': ['aiCore'], helipad: ['helipad'], diamond: ['diamond'],
  pumpkin: ['pumpkin'], ghost: ['ghost'], 'xmas-tree': ['xmasTree'], snowman: ['snowman'], 'lunar-lantern': ['lanterns'], 'cherry-tree': ['blossom', 9], 'sakura-pot': ['blossomPot'], 'maple-tree': ['maple', 4], 'beach-parasol': ['parasol'], 'watermelon-bar': ['juiceBar'], 'hanging-frame': ['frame'], 'hanging-clock': ['wallClock'], chandelier: ['chandelier'], 'hanji-lamp': ['paperLamp'], 'tea-table': ['teaTable'], 'space-console': ['spaceConsole'], 'mini-desk-plant': ['miniPlant'], 'trophy-shelf': ['trophyCase'],
  'lv-folding-desk': ['foldTable'], 'lv-folding-chair': ['foldChair'], 'lv-kettle-shelf': ['kettleShelf'], 'lv-tool-shelf': ['toolShelf'], 'lv-studio-sofa': ['sofa', '#d8c3b0'], 'lv-hanger': ['coatRack'], 'lv-meeting-table': ['meetTable', 2.4], 'lv-cubicle-desk': ['cubicle'], 'lv-glass-table': ['glassTable'], 'lv-projector': ['projector'], 'lv-stair-plants': ['plantShelf'], 'lv-mailbox': ['mailbox'], 'lv-fridge': ['fridge'], 'lv-vending': ['vending'], 'lv-reception': ['reception'], 'lv-waiting-sofa': ['sofa', '#9db8dc'], 'lv-pingpong': ['pingpong'], 'lv-hall-bench': ['bench'], 'lv-floor-sign': ['floorSign'],
  'lv-sleep-pod': ['sleepPod'], 'lv-shower': ['shower'], 'lv-tall-bookshelf': ['shelf', 9], 'lv-reading-chair': ['armchair', '#c9b8a6'], 'lv-dumbbell': ['dumbbells'], 'lv-espresso-bar': ['coffee'], 'lv-bar-stool': ['stool'], 'lv-long-table': ['longTable'], 'lv-salad-bar': ['saladBar'], 'lv-stage': ['stage'], 'lv-hall-seats': ['hallSeats'], 'lv-bbq': ['bbq'], 'lv-hammock': ['hammock'], 'lv-grass-pot': ['pot', 7], 'lv-lounge-sofa': ['cornerSofa', '#b9c6d8'], 'lv-telescope': ['telescope'], 'lv-trophy-case': ['trophyCase'], 'lv-hall-of-fame': ['hallOfFame'], 'lv-ceo-desk': ['bossSuite'], 'lv-fountain': ['smallFountain'],
  desk: ['foldTable'], chair: ['chair'], 'roof-tower': ['kiosk'], 'roof-water-tank': ['waterTank'], 'roof-ac': ['roofAc'], 'roof-antenna': ['antenna'], 'roof-parasol': ['parasol'],
  'prop-printer': ['printer'], 'prop-cabinets': ['cabinet', '#f7f3ea', 1], 'prop-trash': ['trash'], 'prop-lamp': ['floorLamp'], 'prop-plant': ['pot', 5], 'prop-aquarium': ['aquarium'], 'prop-trophies': ['trophyCase'], 'prop-coffeeCorner': ['kettleShelf'], 'prop-kitchen': ['kitchen'], 'prop-cooler': ['cooler'], 'prop-sofa': ['sofa', '#5B93DC'], 'prop-pingpong': ['pingpong'], 'prop-arcade': ['arcade'], 'prop-napPod': ['sleepPod'], 'prop-reception': ['reception'], 'prop-lobbyTrophies': ['trophyCase'], 'prop-bbq': ['bbq'], 'prop-fountain': ['smallFountain'],
  'zone-low-table': ['lowTable'], 'zone-bistro': ['sideTable'], 'zone-high-table': ['barTable'], 'zone-menu-board': ['menuBoard'],
}

export const modelRefOf = (itemId: string): ModelRef | undefined => {
  const e = extra3d(itemId)
  return e ? [e.model] : OF[itemId]
}

/** 밟고 지나고, 다른 물건을 위에 얹을 수 있는 것 */
const FLAT = new Set(['rug', 'matRug', 'yoga', 'redCarpet', 'helipad', 'stepStone', 'pathTile', 'woodDeck'])
export const isFlatItem = (itemId: string) => FLAT.has(modelRefOf(itemId)?.[0] ?? '')

const WANT_OF: Record<Want, readonly string[]> = {
  plant: ['pot', 'cactus', 'flowerVase', 'monstera', 'tree', 'topiary', 'plantShelf', 'planter', 'miniPlant', 'greenhouse', 'greenWall', 'blossom', 'blossomPot', 'maple', 'xmasTree'],
  light: ['floorLamp', 'lavaLamp', 'ringLight', 'neon', 'moonLamp', 'paperLamp', 'fireplace', 'firePit', 'spotlight', 'chandelier', 'lanterns', 'lamp', 'garland'],
  rest: ['beanbag', 'sofa', 'armchair', 'cornerSofa', 'pouf', 'eggChair', 'rocking', 'massage', 'sleepPod', 'bench', 'hammock', 'tepee', 'stool', 'hallSeats', 'teaTable'],
}
/** 방 별에서 어느 항목을 채우는지 */
export const wantOf = (itemId: string): Want | null => {
  const model = modelRefOf(itemId)?.[0] ?? ''
  return (Object.keys(WANT_OF) as Want[]).find((k) => WANT_OF[k].includes(model)) ?? null
}

/** 직원이 앉을 수 있는 물건: [옆으로, 앞으로, 높이][] */
export const SITS: Record<string, { kind: 'sofa' | 'bean'; at: readonly (readonly [side: number, front: number, y: number])[] }> = {
  sofa: { kind: 'sofa', at: [[-0.4, 0.1, 0.09], [0.4, 0.1, 0.09]] },
  armchair: { kind: 'sofa', at: [[0, 0.08, 0.05]] },
  beanbag: { kind: 'bean', at: [[0, 0, 0.02]] },
}

/** 책상·의자(직원별 장비) 색 */
export const DESK_COLORS: Record<string, string> = { 'desk-white': '#ffffff', 'desk-pastel': '#cdeee4', 'desk-bamboo': '#e6dfae', 'desk-walnut': '#c49a78', 'desk-standing': '#dfe6ef', 'desk-gaming': '#b9a8e8', 'desk-glass': '#cfe8fa', 'desk-executive': '#b58a6c', 'desk-hologram': '#a9d8ff', 'desk-gold': '#f0cf7a' }
export const CHAIR_COLORS: Record<string, string> = { 'chair-mesh': '#7d8a9c', 'chair-wood': '#c49a6c', 'chair-pink': '#f090ac', 'chair-ball': '#5fb8a0', 'chair-gaming': '#e0564f', 'chair-ergo': '#3f6fc4', 'chair-leather': '#8a5a3c', 'chair-egg': '#f2c94c', 'chair-neon': '#8a5cf0', 'chair-throne': '#d8a520' }

const CATS: Partial<Record<Cat3d, readonly string[]>> = {
  work: ['whiteboard', 'lowWall', 'glassPanel', 'whiteWall', 'woodWall', 'brickWall', 'greenWall', 'corkBoard', 'foldTable', 'foldChair', 'chair', 'projector', 'meetTable', 'cubicle', 'glassTable', 'printer', 'floorSign', 'reception', 'stage', 'longTable', 'bossSuite', 'easel', 'spaceConsole', 'aiCore', 'roofAc', 'waterTank', 'antenna'],
  store: ['shelf', 'coffeeCart', 'popcorn', 'iceFridge', 'umbrellas', 'snackBasket', 'miniFridge', 'magazine', 'coldBrew', 'cottonCandy', 'sushiBelt', 'wineCellar', 'juiceBar', 'kettleShelf', 'toolShelf', 'coatRack', 'fridge', 'vending', 'mailbox', 'coffee', 'saladBar', 'cabinet', 'trash', 'kitchen', 'cooler', 'bookStack', 'movingBox', 'menuBoard'],
  fun: ['dart', 'tvSet', 'punch', 'arcade', 'recordShelf', 'jukebox', 'gacha', 'foosball', 'treadmill', 'pool', 'claw', 'piano', 'vrBooth', 'yoga', 'climbWall', 'droneDock', 'pingpong', 'dumbbells', 'telescope', 'bbq'],
}
/** 꾸미기 서랍의 분류 — 상점 가구는 모형으로 나눈다 */
export function catOf(itemId: string): Cat3d {
  const e = extra3d(itemId)
  if (e) return e.cat
  const model = modelRefOf(itemId)?.[0] ?? ''
  return (Object.keys(CATS) as Cat3d[]).find((k) => CATS[k]?.includes(model)) ?? wantOf(itemId) ?? 'deco'
}
