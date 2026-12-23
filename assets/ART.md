# Bloom vs. Gloam art

The troop portrait atlas [bestiary.jpg](bestiary.jpg) was created with the built-in image generation tool. The first supplied illustration was the style and palette reference. Art is packed as a three-by-three square JPEG for the two offline HTML files. The field, castles, monsters, spells and vegetation use original procedural Three.js, canvas and vector art.

[courts.jpg](courts.jpg) is the original pair of illustrated courts. Each of the four keeps on the battlefield has a separate 3D model. [equipment.webp](equipment.webp) contains thirty-two transparent views of the actual weapons, armor and keeps. Regenerate those frames with `npm run art:equipment` after a model change.

## Bloom crest

The built-in image generation tool made [Bloom’s flower](bloom.webp). The coral petals echo the sword squad, the leaf curls follow the watchtower and the iris keeps the sun’s upward glance. Both editions embed the full 256 px square as WebP at quality 0.88. The original sun in the last cell of the bestiary now appears in the browser tab. [Its 32 px PNG](sun.png) is a capture of the original circular portrait on a transparent page.

<details>
<summary>Bloom illustration prompt</summary>

```text
Use case: stylized-concept.
Asset type: one square illustrated faction portrait for a tiny circular RTS game icon, full bleed.
Primary request: Design the original Bloom crest as a very clear, weird, delightful garden cyclops. A single enormous upward-right gazing psychedelic eye is the whole heart of a simple coral-red and watermelon pink flower with 7 plump round petals. Thin mint rim around the eye. Cream sclera, concentric lemon, coral, vivid green and dark plum pupil with a single highlight. NO mouth. Two large lush green leaves cradle the flower and two twisting fern-green vines spiral up around it, with big pointed lime leaf sprays radiating out behind the petals. Green should dominate the image, like a wild green pinwheel around a single coral blossom. A couple of little four-point yellow cartoon sparkles fill the gaps.
Composition: tightly framed and almost radial. The blossom spans 65 percent of the image width. Eye spans 40 percent. Leaves and curling vines reach right out to the edges, tips can crop, full silhouette fills a circular crop. Deep grape purple background extending to every edge and into the four corners. No drawn border or containment circle.
Style: lovingly hand-inked 1970s psychedelic garden cartoon, supple jaunty contours, heavy consistent very dark aubergine ink outline around every shape, simple flat vibrant blacklight candy screen-print colors with subtle paper grain and minimal cel shadows. Neon spring green, acid lime and turquoise foliage, raspberry highlights. Big bold shapes legible at 32px. A little eccentric, cheery, curious.
One single picture, NO grid, lettering, typography, additional eyes, faces, body, sun rays, UI, graffiti, glossy 3D, gradients or fine fussy detailing.
```

</details>

## Image prompt

Use case: stylized-concept. Use the attached illustration as a STYLE AND COLOR reference for entirely original surreal creature designs. Produce a single SQUARE 3x3 sprite sheet of nine different tiny fantasy creature portraits, 9 perfectly equal square cells, 3 columns by 3 rows exactly, edge to edge solid backgrounds, no margins no frames, NO LETTERS or captions. Each creature features originally hand-drawn slightly wobbly thick dark plum ink outlines, flat luminous matte cel colors, very subtle printed grain, a whimsical surreal psychedelic indie comic / zine character design with a hint of folk art, bizarre expressions, huge hypnotic high contrast eyes. Very simple bold graphic silhouettes with faces taking up MOST of each square, immediately readable as 65px icons. Intense chromatic color scheme of coral, blueberry violet, sunny acid lemon, pink, mint and deep eggplant. No shiny armor, NO gradients except sparse risograph texture, no game icon frames or bevels, absolutely no 3D or realism. No writing anywhere. Closely match the playful weirdness of the reference. Each square is a head & shoulders portrait seen in 3/4, facing right. TWO LITTLE FOUR POINT STAR SPARKS visible on the solid vivid color background behind each. Keep the key subject center.
Top row from left to right:
1) Flower knight. A round mint cyclops head with one giant staring yellow eye surrounded by bright coral pink flower petals, brandishing a curved ivory sword blade. Lavender background.
2) Bunny pikeman. A grinning bright lemon-yellow long floppy eared goblin rabbit with enormous bug eyes, holding a red and cream spiral-striped spear with long point coming up on the right, on a bright turquoise background.
3) Snail rider. A tiny dark hooded gnome with two small white eyes riding a giant plump turquoise flying snail with long antenna eyestalks and bright pink orange spiral shell. Apricot orange background.
Middle row left to right:
4) A hooded forest spirit archer with black void face, two yellow oval eyes, a jagged spring green leafy hood drawing a pink bow and arrow, on deep hot pink.
5) Fat wise teal TOAD WIZARD with third eye, brilliant yellow staring eyes and a magical staff, on warm yellow.
6) Mighty green and cyan serpentine axolotl DRAGON with yellow frills, white pointy teeth and antlers, sunset rainbow plumage, against deep purple.
Bottom row left to right:
7) A tiny round grumpy purple mushroom warrior with coral spotted mushroom cap, hugging a round black bomb with lit fuse, behind him is bright mint.
8) The moon moth, a cosmic plush pink moth with ornate vibrant psychedelic wings, big multicolored hypnotic eyespots and a crescent moon forehead, on midnight purple.
9) A giant radiant yellow sun with a single big green eye in its center looking up, rough undulating wiggly rays on deep purple, an emblem.
Remember strict square 3 by 3 atlas ONLY. No white edges, no type, no grid lines, perfectly equally sized squares.

## Original Tide and Cinder

The built-in image generation tool used [bestiary.jpg](bestiary.jpg) as the style reference for two original 3 × 3 sheets. [tide-cinder.webp](tide-cinder.webp) packs their six painted characters and the middle emblem from each final row. The upper row belongs to Tide and the lower to Cinder. Columns hold swords, pikes, cavalry, archers, jelly or smith, leviathan or phoenix, and the faction crest. CSS uses the unit type so changes to recruit order keep the same art. The curling wave and the phoenix eye are also the crests in the setup screen, lobby and HUD. The [vector sheet](factions.svg) supplies the four basic Gloam units.

Each 418 px source tile had two pixels trimmed from each edge to keep ink from adjacent cells out of the picture. The game uses 256 px tiles in a 1792 × 512 WebP at quality 0.8. Both builds embed the same atlas. Run `node tests/faction-models.mjs` to check the portraits alongside their 3D counterparts.

### Tide prompt

```text
Use case: stylized-concept. Game art asset for a surreal RTS.
Use the attached 3 by 3 square atlas from this game as the STYLE, TEXTURE, COLOR AND COMPOSITION REFERENCE. Paint a NEW SET of NINE original creature portraits, arranged in an identical SQUARE 3x3 grid of 9 EXACTLY EQUAL EDGES square cells. Exactly three columns, three rows. Edge-to-edge colored backgrounds touching without borders. Zero gaps, zero margins, zero lettering. Each separate icon fills ONE square completely. Keep each subject's face centered in its individual cell, without overlap into any other cell. Retain the reference's handmade dark plum line weight, gently wobbly ink, playful simple shapes, flat matte electric silkscreen inks with faint risograph speckle, and exuberant psychedelic underground zine character designs. All eyes have the distinctive huge hypnotic high contrast round concentric rings of lemon, magenta and jade set in warm ivory like the reference. Expressive slightly unhinged, weird and charming. Big clear silhouettes legible at 65px. Fill each square with its character's face or the rider and beast, as close and bold as the reference. Small four-point star sparks in the negative space. Each background a different single vivid flat color. No realistic lighting, no 3D, no polished generic fantasy game art, no microdetail, no modern app gradients, no comic panels or lettering.
These six characters are the TIDE faction, a reef carnival of sea creatures in foam aqua, rich cobalt, golden yellow and salmon coral, with pearls, curling fins and little spirals. Broaden the poses and facial expressions. ALL portrait subjects looking or going to the RIGHT. Match original images for colors and 3/4 poses, but DIFFERENT species.
Top row exactly from left to right:
1. A grinning aquatic knight. Mint axolotl face with six frilly salmon coral gill fans, idiotically happy grin and two intense eyes. He brandishes ONE ivory curved sword on the right side. Lavender backdrop.
2. A startled round bright golden pufferfish soldier with spikes, teal fin tips and puckered orange tube lips and huge bulging eyes. Gripping ONE long candy-striped pike with a clear white spearhead at the top right. Turquoise backdrop.
3. A tiny round blue one-eyed anglerfish rider with a dangling yellow lure on a large grinning vermilion crab with raised red pincers, prominent stalk eyes and blue shell markings. Bright peach-orange backdrop. No spear.
Middle row exactly from left to right:
4. An aqua cuttlefish archer with a swept pointed hood-like mantle, yellow forehead star, red-orange fins and curling tiny tentacle beard, drawing a clear pink bow with a single horizontal ivory arrow pointing right, just like the archer pose of the reference. Hot pink backdrop.
5. A floating psychedelic electric blue and aqua jellyfish, plump translucent scalloped bell, two weird dizzy eyes, gold star, hypnotic tentacles like glowing strings of pearls and short lightning bolts, acid lemon yellow backdrop.
6. A majestic flying koi leviathan, close portrait. A huge sea-dragon fish with undulating neck, open fanged mouth, long curling saffron whiskers, brilliant cream belly and a magnificent spray of layered coral and gold fins. Deep blue and mint scales. Deep violet backdrop.
Bottom row: three DIFFERENT crest options for this same faction, each a strong bold centered round emblem with one big rainbow staring eye, filling the cell like the sun emblem in the reference. All on solid deep eggplant. Left a nautilus with vivid spiral shell and squid tentacles that curl under it. Middle a huge curled foaming aqua tidal wave with a single huge eye inside and splash tendrils on top. Right a deep sea blue little ocean planet cyclops encircled with a bright turquoise ring of curling foam and pink comet fins. All three are separate sharply legible emblem options.
Remember 3 columns and 3 rows exactly, perfectly equal independent square portraits and straight boundaries like the reference. No frames, margins, gutters, labels or type.
```

### Cinder prompt

```text
Use case: stylized-concept. Game art asset for a surreal RTS.
Use the attached 3 by 3 square atlas from this game as the STYLE, TEXTURE, COLOR AND COMPOSITION REFERENCE. Paint a NEW SET of NINE original creature portraits, arranged in an identical SQUARE 3x3 grid of 9 EXACTLY EQUAL EDGES square cells. Exactly three columns, three rows. Edge-to-edge colored backgrounds touching without borders. Zero gaps, zero margins, zero lettering. Each separate icon fills ONE square completely. Keep each subject's face centered in its individual cell, without overlap into any other cell. Retain the reference's handmade dark plum line weight, gently wobbly ink, playful simple shapes, flat matte electric silkscreen inks with faint risograph speckle, and exuberant psychedelic underground zine character designs. All eyes have the distinctive huge hypnotic high contrast round concentric rings of lemon, magenta and jade set in warm ivory like the reference. Expressive slightly unhinged, weird and charming. Big clear silhouettes legible at 65px. Fill each square with its character's face or the rider and beast, as close and bold as the reference. Small four-point star sparks in the negative space. Each background a different single vivid flat color. No realistic lighting, no 3D, no polished generic fantasy game art, no microdetail, no modern app gradients, no comic panels or lettering.
These six characters are the CINDER faction, a carnival of volcanic woodland creatures in bright vermilion, hot pink, deep blackberry plum, golden saffron and little mint embers. Broaden the poses and facial expressions. ALL portrait subjects looking or going to the RIGHT. Match original images for colors and 3/4 poses, but DIFFERENT species.
Top row exactly from left to right:
1. A tiny mischievous bright cherry-red imp swordsman in a charcoal plum hood with two curling yellow horns, two hypnotic bulging eyes, small bright candle flame on top of his head, open fanged grin, brandishing a single curved ivory sword clearly silhouetted on his right. Lilac backdrop.
2. A cheeky bright orange fire fox with long flaming red ears tipped yellow, cream cheeks, two massive concentric eyes, little purple nose and pink protruding tongue. It grips one long candy-striped pike with a large ivory point on the upper right. Aqua backdrop.
3. A tiny red one-eyed horned fire imp rider going full tilt on a large charging black-purple boar with huge ivory tusks, a coral snout and a blazing pink-orange mane. Acid yellow backdrop. No spear.
Middle row exactly from left to right:
4. An alert saffron and red fire owl archer, sweeping flame-feather ear tufts, violet eyebrows, small beak and enormous weird round eyes. Holding a drawn pink bow with horizontal arrow aiming right VERY clearly like reference. Deep turquoise backdrop.
5. A hulking grumpy purple volcanic rock golem blacksmith made of broken blocky obsidian boulders, flame erupting from his crown, bright orange seams of molten lava and a big iron square-headed hammer on a stick held up on right. Deep hot pink backdrop.
6. A majestic blazing rainbow phoenix in profile, a big hypnotic eye and golden beak open, flaming yellow-orange-pink crest waving left, proud neck and layers of red, pink, lemon, mint and coral feathers in the glowing mane. Deep purple backdrop.
Bottom row: three DIFFERENT crest options for this same faction, each a strong bold centered round emblem with one big rainbow staring eye, filling the cell like the sun emblem in the reference. All on solid deep eggplant. Left a mad curling vermilion and golden fireball with pink flame plumes whipping up. Middle a big disembodied golden eye framed by two pink phoenix wings, a burning coral crown and a single molten teardrop. Right a black volcanic planet cyclops encircled with a bright golden ring of licking flames and tiny pink comets. All three are separate sharply legible emblem options.
Remember 3 columns and 3 rows exactly, perfectly equal independent square portraits and straight boundaries like the reference. No frames, margins, gutters, labels or type.
```


## Gloam and Dune · V4.1

The built-in image generation tool created the four new [Gloam portraits](gloam.webp) and the second row of the [Tide and Dune atlas](tide-cinder.webp). The first six squares and the center of the bottom row of the Dune sheet supply the recruits and crest. The two Gloam specialists still use the original bestiary. Each tile is 256 pixels square.

### Gloam prompt

```text
Use case: style-transfer. Game recruitment atlas. NEW square 2 × 2 sprite sheet of exactly FOUR painted GLOAM monster portraits from this game's character line-up, facing right, each one full bleed square. The first image shows the required artist's style and quality example. The second contact sheet only shows who they are. Redraw exactly the four basic characters in the second row, columns 2,3,4,5 of that contact sheet, in the detailed style of the first image, especially its bottom left mushroom and bottom middle moth. No other rows or characters, no UI or frames from that sheet.
Layout is crucial: ONLY FOUR SQUARES of identical size in a precise 2 by 2 grid. Exactly one vertical and one horizontal color break at the image midpoint. Completely edge-to-edge flat solid bold colored backgrounds in every square, each touching its neighbors directly. Zero margins, zero grid lines, zero gutters, no labels, lettering, signatures or text anywhere. Every subject fully separated. All four are the same portrait scale, characters cropped large at the chest except rider and mount. Big clean silhouettes legible at 55px.
Style like the first image: lush, strange, handmade psychedelic moonlit silkscreen bestiary, thick rounded, slightly wobbly dark plum ink contours against bright pools of luminous matte cel color with faint printed grain, subtle ink shading as in a beautiful indie fantasy comic. Exaggerated, irreverent, lively expressions and huge hypnotic concentric pink, lemon and turquoise ring eyes anchored in a warm cream eyeball. Soft lunar violet, blueberry indigo, lavender, hot pink, mint and lemon yellow. Two little four-point gold star sparks on the background per cell. No generic glossy mobile game art, no 3D, no gradients, no realism, no human faces, no simple flat vector clipart.
TOP LEFT ONLY: A dreamy lavender mushroom swordsman. Very broad dark violet midnight mushroom cap with pale butter yellow round spots, pink underside and one golden crescent moon jewel at center, large round rainbow-eyed face and smiling tiny fangs, lavender leaf mantle. Brandishing a curved gleaming pale ivory cutlass with pink and gold hilt UP on the right. Vivid mint backdrop. No bomb.
TOP RIGHT ONLY: A surprised short round blueberry-purple BAT with enormous pointed ears with rosy inside, a little upturned bat nose, shining hypnotic eyes, tiny happy vampire fangs, small scalloped dark violet bat wings and a golden crescent moon pendant. Gripping a SINGLE long hot pink-and-cream spiral-striped pike with a large sharp ivory spearhead in upper right. Apricot orange backdrop.
BOTTOM LEFT ONLY: A tiny adorable one-eyed moon witch wearing a floppy curled indigo wizard hat with a gold crescent, pastel pink ruff, riding on the back of a large chubby purple FROG steed bounding to the right. Tiny witch grips pink and gold reins. The frog has enormous bulging multicolor hypnotic eyes with bright yellow STAR-shaped pupils, an ivory belly and glowing turquoise spots. Show both clearly together. No spear or weapon whatsoever. Sunny lemon yellow backdrop.
BOTTOM RIGHT ONLY: A hooded mouse-eared midnight spirit archer with two huge round pink-inner mouse ears, deep indigo hood and a gold crescent at forehead. Inside hood the face is pure eggplant black void with two small, luminous pale yellow oval eyes. Bright pink paws, lavender collar. One paw holding a pink curved crescent moon bow while the other draws the string of a single horizontal ivory arrow, aiming RIGHT across the picture. Sky turquoise backdrop.
Final asset must be only the four illustrations in a precise 2 by 2 contact sheet. No frames or letters.
```

### Dune prompt

```text
Use case: style-transfer. Game recruitment atlas. Redraw the attached game's TWO reference sprite atlases as ONE new perfectly square portrait sprite sheet in the same family, replacing all characters with original DUNE desert creatures. Both images show exactly the required shape, rendering, pose scale, texture and pop. Use nine precisely equal squares in exactly three columns by three rows. The different solid background colors meet flush at 1/3 and 2/3 of image width and height. ZERO margins, no grid lines or borders. Absolutely no letters, labels, watermark or UI. This sheet will be cut apart as nine separate icons.
Style: psychedelic folk silkscreen fantasy zine with tangy hot pink and turquoise accents over sunny honey gold, warm ivory and deep lapis blue. Handmade dark purple chubby ink contour, crisp slightly wobbly curves, bold matte color shapes, faint risograph speckle and tender cel shading, two tiny four-point sparks on each solid colored field. Irreverent bestiary of joyful weirdos. Match those giant, expressive, offbeat hypnotic concentric rainbow eyes with lemon, magenta and turquoise rings in an ivory eyeball. Friendly, a little unhinged. No realistic lighting, no glossy modern fantasy app painting, no anime, no generic game frames, NO FIRE OR FLAMES, no graphic violence. Single clear silhouette per square, LARGE FACE AND WEAPON legible at 55px. Tight chest-up 3/4 portraits looking to the RIGHT, filling each cell to its edges as in both source images. Preserve important face and hand details within each cell. Each subject fully separate.
Top row left to right, strict order:
1. A sandy golden fennec fox swordsman, HUGE pointed ears with pink interiors, one tufted cream muzzle, daring cheeky smile, turquoise jewel collar, gripping a single gleaming ivory scimitar with deep curve and gold hilt up the right edge. Violet backdrop.
2. A tiny long-eared sandy jerboa desert mouse soldier, big round bright eyes, prominent whiskers, buck teeth and tufted cheeks, comically startled expression, pink scarf. Grips a single tall red-and-ivory spiral striped pike with an ivory triangular spearhead at top right. Mint turquoise backdrop.
3. Cavalry. A tiny round hooded nomad in a bright pink wind-blown scarf with two yellow eyes peeking out of a deep indigo void, holding curved reins, RIDING A HUGE stout armored turquoise scarab beetle as a steed rightward. Big shiny round beetle eyes, whimsical curled horn, domed turquoise wing case with gold bands, little running legs. Show both rider and beetle clearly. NO weapons. Apricot peach backdrop.
Middle row left to right, strict order:
4. A short round golden burrowing OWL archer. Huge fierce hypnotic eyes and bold cream brows, spotted honey wings, gripping a bent turquoise bow with one wing and pulling the string of ONE straight ivory horizontal arrow aiming to the RIGHT with the other. Hot pink backdrop.
5. Mighty desert falcon in profile, open hooked gold raptor beak, warm ivory head, lapis blue and turquoise striped wings, long black kohl eye marking, radiant Egyptian gold circular solar disc headdress, prominent fan-shaped ceremonial necklace. Deep indigo backdrop.
6. TOWERING stocky sandstone golem guardian shown close up: massive layered ochre buff and cream carved sandstone slabs and a square head with grumpy glaring hypnotic eyes under heavy brows, turquoise inlaid diamond jewels. Huge fist raises a blocky carved stone slab HAMMER at right. Berry coral background.
Bottom row, three independent small medallion art pieces:
7. Jewel scarab icon with opal wings on dark purple.
8. IMPORTANT CREST for a circular faction emblem. A huge dark eclipsed midnight sun, haloed by a golden corona and pointed triangular gold rays, ONE enormous central cream eye with a bright turquoise iris. Two sinuous overlapping golden desert sand dunes below it. No fire. On plain deep plum. Fit all core marks inside a circle in the square.
9. Golden desert hourglass icon with one big hypnotic eye and pink scarves against dark purple.
Remember preserve the reference composition, not species. A single perfectly regular three by three grid. No frames. No writing anywhere.
```

## Alternate hero portraits

The built-in image generation tool created the four original illustrations in [human-heroes.webp](human-heroes.webp). The 2×2 atlas uses the same order as the standard portraits. The battlefield models use articulated Three.js geometry and share their corresponding heroes’ animation and combat timing.

## Hero portraits · V5

`heroes.webp` contains Briar, Vesper, Marina and Khepri in reading order. The portraits were generated together using the game’s original bestiary for visual reference. The animated models in `src/hero-models.js` use their own geometry.

```
Create ONE perfectly square, full bleed 2-by-2 character portrait texture atlas for our psychedelic strategy game set in a moonlit forest. The attached image is the game's existing nine-square illustration sheet, a STYLE reference ONLY. This deliverable MUST have FOUR new square portraits only, precisely two columns by two rows, with boundaries EXACTLY at x=50% and y=50%. Do not repeat any of the original characters. Four spectacular, original, instantly distinct mythic hero characters in the exact same soft hand-inked drawing style as the attached sheet. Exquisitely clear with beautiful thick smooth deep plum contours, saturated candy colors, dark pink little expressive details, very delicate grain, playful irreverent high fantasy. Flat, hand-painted, two-tone cel shading. Psychedelic concentric rainbow irises like the reference, completely different enchanting expressions and poses. A few simple golden four-point diamond sparkles in the open spaces only. Every hero in a close-up three-quarter view turned to the RIGHT, from the upper chest, fills the square generously. Prominent eyes. Headgear and faces fully inside their square. One plain vivid colored background per tile reaching right to the edge of the tile. No lines dividing tiles. No overlap between tiles. No panel borders, typography, letters, labels, cards, margins, UI or logo.
TOP LEFT, Bloom. A regal young anthropomorphic mint-turquoise forest stag with sweeping branching golden antlers sprouting tiny green leaves and clustered brilliant pink cherry blossoms. A charming bright cream muzzle and tufted jaw, delighted sparkling big rainbow eyes, a thick mane layered like peony petals. Sturdy leaf shoulder armor, carrying a crooked blooming branch scepter. Dark grape-purple background.
TOP RIGHT, Gloam. A roguish violet-black shadow cat with pointed ears and a crooked cheeky fang smile, a gold crescent moon diadem between ears, glittering hypnotic yellow and magenta eyes, lavender star-speckled dramatic high-collared cape and bright pink cravat. Wields a curved luminous sickle like a golden crescent moon with one curled paw at the right edge. Strong saturated pink-coral background.
BOTTOM LEFT, Tide. An exuberant rose-pink octopus sea queen with big lime, teal and gold concentric eyes, high delicate crown of branching golden coral holding an enormous white pearl above the brow. Curly gracefully spiralling pink, peach and lilac tentacles with chunky turquoise suckers, one holds a tall turquoise staff topped with a luminous pearl and two small fins. Vibrant aqua turquoise background.
BOTTOM RIGHT, Dune. A proud black jackal-headed desert warrior prince with tall slim upright black ears, long black muzzle, Egyptian-style striped lapis and turquoise headdress edged gold, with a golden sun disk between his ears. Confident, determined rainbow eyes, large gold and turquoise jeweled collar, holding a golden khopesh with an elegant hook-shaped blade. Hot marigold sand-yellow background. No fire. Remember, ONE 2 x 2 full-bleed square grid of FOUR illustrations.
```
