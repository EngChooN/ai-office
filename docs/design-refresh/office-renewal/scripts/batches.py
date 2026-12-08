# 가구 생성 묶음 — 상품 id → 영어 그림 지시문. 1차 견본에서 쓸 것(PILOT)은 다시 만들지 않는다
import json, os, sys
HERE = os.path.dirname(os.path.abspath(__file__))

PILOT = {  # 상품 id → pilot1 그림
    'desk-white': 'furn/0', 'chair-ergo': 'furn/1', 'sofa-green': 'furn/3', 'bookshelf': 'furn/5',
    'partition-low-fabric': 'furn/6', 'partition-wall-glass': 'furn/7', 'lv-vending': 'furn/9',
    'whiteboard': 'furn/11', 'coffee-machine': 'furn/13', 'floor-lamp': 'furn/15',
    'cork-board': 'wall/8', 'hanging-clock': 'wall/4', 'hanging-frame': 'wall/2',
}

LARGE = [  # 128px 묶음
    ('pool-table', 'green felt pool table with balls and cues'),
    ('piano', 'black grand piano with open lid and bench'),
    ('rocket', 'life-size white and red space rocket model on launch stand'),
    ('dino', 'tyrannosaurus rex fossil skeleton on a museum base'),
    ('helipad', 'rooftop helipad: square concrete pad with yellow H circle and small lights'),
    ('lv-stage', 'auditorium stage platform with wooden floor, podium and microphone'),
    ('lv-hall-seats', 'one row of five red auditorium theater seats'),
    ('lv-long-table', 'long white cafeteria dining table with benches on both sides'),
    ('climbing-wall', 'indoor bouldering climbing wall panel with colorful holds and a mat'),
    ('sushi-belt', 'conveyor belt sushi counter with colorful plates'),
    ('lv-glass-table', 'large glass conference table with eight black chairs'),
    ('greenhouse', 'mini glass greenhouse with plants inside'),
]

B = [
    [('fern', 'small fern in a pot'), ('cactus', 'three small cactus pots on a tray'), ('flower-pot', 'pot of colorful flowers'),
     ('monstera', 'big monstera plant in a pot'), ('fig-tree', 'tall fiddle leaf fig tree in a pot'), ('bonsai', 'bonsai tree on a low wooden stand'),
     ('mini-desk-plant', 'tiny succulent pot for a desk'), ('sakura-pot', 'small pink cherry blossom tree in a pot'),
     ('cherry-tree', 'indoor cherry blossom tree, pink petals'), ('maple-tree', 'small red autumn maple tree in planter'),
     ('lv-stair-plants', 'set of three potted plants of different heights'), ('lv-grass-pot', 'square planter box with grass'),
     ('partition-wall-green', 'tall green plant wall partition, living moss and leaves'), ('fishbowl', 'round goldfish bowl on a small stand'),
     ('aquarium', 'tropical fish aquarium tank on a wooden cabinet'), ('parrot', 'colorful parrot on a perch stand')],
    [('lava-lamp', 'purple lava lamp'), ('arc-lamp', 'modern arc floor lamp with curved arm'), ('globe', 'desk globe on wooden stand'),
     ('holo-globe', 'holographic blue floating earth above a round projector base'), ('easel', 'painting easel with a canvas'),
     ('clock-tower', 'tall wooden grandfather clock'), ('trophy', 'glass cabinet full of gold trophies'),
     ('trophy-shelf', 'small glass shelf with shiny trophies'), ('statue', 'golden statue of a founder on a pedestal'),
     ('gold-bar', 'open steel safe full of gold bars'), ('diamond', 'giant sparkling diamond on a pedestal'),
     ('chandelier', 'crystal chandelier'), ('hanji-lamp', 'korean hanji paper lamp with lattice pattern'),
     ('lunar-lantern', 'korean blue and red silk lantern on a stand'), ('spotlight', 'stage spotlight on a tripod'),
     ('lv-floor-sign', 'office floor directory sign board on a stand')],
    [('sofa-pink', 'pink two-seat sofa'), ('beanbag-blue', 'blue beanbag chair'), ('massage-chair', 'black massage chair'),
     ('lv-studio-sofa', 'small cozy beige sofa'), ('lv-waiting-sofa', 'grey lobby waiting sofa, three seats'),
     ('lv-lounge-sofa', 'luxury curved navy lounge sofa'), ('lv-reading-chair', 'brown leather reading armchair'),
     ('lv-hall-bench', 'simple wooden bench'), ('lv-hammock', 'striped hammock on a wooden frame'),
     ('lv-sleep-pod', 'white futuristic sleep pod capsule'), ('tea-table', 'low korean tea table with teapot and floor cushions'),
     ('rug-round', 'round fluffy rug on the floor'), ('rug-persian', 'rectangular red persian rug on the floor'),
     ('red-carpet', 'long red carpet runner with gold posts and rope'), ('yoga-mat', 'rolled-out purple yoga mat on the floor'),
     ('fireplace', 'brick fireplace with burning fire')],
    [('desk-pastel', 'office desk with mint pastel top and monitor'), ('desk-bamboo', 'bamboo wood office desk with monitor'),
     ('desk-walnut', 'dark walnut office desk with monitor'), ('desk-standing', 'standing desk with tall legs and monitor'),
     ('desk-gaming', 'black gaming desk with RGB light strip and dual monitors'), ('desk-glass', 'glass top office desk with monitor'),
     ('desk-executive', 'large wooden executive desk with gold trim and triple monitors'), ('desk-hologram', 'futuristic white desk with floating blue hologram screens'),
     ('desk-gold', 'solid gold office desk with monitor'), ('lv-folding-desk', 'cheap folding table used as a desk with old laptop'),
     ('lv-cubicle-desk', 'office cubicle desk with grey fabric walls and monitor'), ('lv-ceo-desk', 'big CEO desk with leather top, lamp and nameplate'),
     ('space-console', 'mission control console desk with three screens'), ('lv-meeting-table', 'rectangular wooden meeting table'),
     ('lv-reception', 'curved white lobby reception desk with orange logo'), ('lv-projector', 'projector on a small cart')],
    [('chair-mesh', 'grey mesh office chair'), ('chair-wood', 'simple wooden chair'), ('chair-pink', 'office chair with pastel pink cushion'),
     ('chair-ball', 'blue yoga gym ball used as a chair'), ('chair-gaming', 'red and black racing gaming chair'),
     ('chair-leather', 'brown leather executive office chair'), ('chair-egg', 'white egg chair with orange cushion'),
     ('chair-neon', 'black gaming chair with glowing cyan neon lines'), ('chair-throne', 'royal red and gold throne'),
     ('lv-folding-chair', 'grey metal folding chair'), ('lv-bar-stool', 'tall wooden bar stool'),
     ('robot', 'cute white office assistant robot on wheels'), ('vr-booth', 'VR booth with headset and black platform'),
     ('ai-core', 'glowing AI core server tower with blue lights'), ('drone-dock', 'delivery drone resting on a charging dock'),
     ('lv-telescope', 'brass telescope on a tripod')],
    [('arcade', 'retro arcade game cabinet'), ('jukebox', 'colorful retro jukebox'), ('gacha', 'capsule toy gacha machine'),
     ('claw', 'claw crane prize machine with plush toys'), ('foosball', 'foosball table'), ('dartboard', 'dartboard on a wooden stand'),
     ('punching-bag', 'red punching bag on a stand'), ('treadmill', 'treadmill running machine'), ('lv-dumbbell', 'dumbbell rack with weights'),
     ('lv-pingpong', 'blue ping pong table with net'), ('popcorn', 'red popcorn machine cart'), ('cotton-candy', 'pink cotton candy machine cart'),
     ('icecream', 'ice cream freezer chest with glass top'), ('record-shelf', 'vinyl record shelf with turntable on top'),
     ('neon-sign', 'standing neon sign board saying SHIP IT'), ('planetarium', 'small planetarium dome projector with stars')],
    [('mini-fridge', 'small mini fridge'), ('lv-fridge', 'tall two-door kitchen fridge'), ('lv-kettle-shelf', 'small shelf with electric kettle and mugs'),
     ('lv-espresso-bar', 'cafe espresso bar counter with coffee machine'), ('cold-brew', 'glass cold brew coffee drip tower'),
     ('lv-salad-bar', 'salad bar counter with bowls of vegetables'), ('watermelon-bar', 'watermelon juice stand cart'),
     ('wine-cellar', 'glass door wine cellar fridge'), ('snack-basket', 'wicker basket full of snacks'), ('lv-bbq', 'rooftop barbecue grill'),
     ('fire-pit', 'round outdoor fire pit with flames'), ('air-purifier', 'white air purifier'), ('umbrella-stand', 'umbrella stand with two umbrellas'),
     ('magazine-rack', 'magazine rack with magazines'), ('lv-mailbox', 'red standing mailbox'), ('lv-hanger', 'coat rack with coats')],
    [('partition-low-glass', 'low glass partition panel'), ('partition-wall-white', 'tall white partition wall panel'),
     ('partition-wall-wood', 'tall wooden partition wall panel'), ('partition-low-fabric-1', 'short one-cell low grey fabric partition'),
     ('partition-low-wood', 'low wooden partition panel'), ('partition-wall-wood-1', 'short one-cell tall wooden partition'),
     ('partition-wall-brick', 'tall red brick partition wall'), ('lv-tall-bookshelf', 'tall library bookshelf full of books'),
     ('lv-trophy-case', 'tall glass trophy display case'), ('lv-tool-shelf', 'wall shelf with tools and toolbox'),
     ('lv-hall-of-fame', 'hall of fame wall board with golden name plates'), ('book-stack', 'stack of books on the floor'),
     ('box-pile', 'pile of cardboard delivery boxes'), ('lv-shower', 'glass shower booth'), ('cat-tower', 'cat tower with an orange cat'),
     ('dog-bed', 'dog bed with a small corgi')],
    [('pumpkin', 'jack-o-lantern pumpkin'), ('ghost', 'white ghost balloon floating'), ('xmas-tree', 'decorated christmas tree'),
     ('snowman', 'snowman with carrot nose'), ('beach-parasol', 'blue and white striped beach parasol with lounge chair'),
     ('lv-fountain', 'stone plaza fountain'), ('tv', 'flat TV on a low wooden TV stand'),
     # 앱 기본 소품(상점 밖)과 같은 그림체 예비분
     ('x-water-cooler', 'office water cooler'), ('x-printer', 'office printer copier'), ('x-filing', 'grey metal filing cabinet'),
     ('x-desk-white-2', 'white office desk with monitor, seen from the other side (monitor back facing viewer)'),
     ('x-chair-back', 'orange office swivel chair seen from behind'), ('x-door', 'wooden office door with frame, closed'),
     ('x-stairs', 'small indoor staircase going up'), ('x-elevator', 'elevator doors in a frame'), ('x-trash', 'small office trash bin')],
]

if __name__ == '__main__':
    items = json.load(open(os.path.join(HERE, '../items.json')))
    need = {i for k, i, _, _ in items if k in ('furn', 'desk', 'chair', 'lv')}
    have = set(PILOT) | {i for i, _ in LARGE} | {i for b in B for i, _ in b}
    print('빠짐:', sorted(need - have))
    print('목록 밖:', sorted(i for i in have - need if not i.startswith('x-')))
    print('묶음 크기:', [len(b) for b in B], len(LARGE))
    dup = [i for b in B for i, _ in b]; print('중복:', {i for i in dup if dup.count(i) > 1})
