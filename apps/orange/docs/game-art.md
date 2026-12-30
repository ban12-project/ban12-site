# 橙野游戏画面与素材

## 一粒橙光

[开场画面](../public/game/ascent/cover.jpg)与文末的弹球游戏封面都由本地 Chromium 以 1200 × 630、1 倍像素密度实机截取，使用 vgpu，保存为质量 93 的 JPEG。

### 一粒汁胞

参考单粒果肉照片，沿[弯曲的中轴](../app/game/vesicle.ts)收出细长的浅色柄，另一端圆钝。主角直立时，浅色的须尖朝上，圆润的果肉托在橙皮上。二段跳和借力时绕长轴转身，落地时依然是果肉先接触平台。[网格](../app/game/fruit.ts)和[材质](../app/game/fruit.wgsl)共同表现果汁厚度、膜面微纹和掠射高光。原照片未打包进游戏。

[主角](../app/game/ascent/hero.ts)只有一粒，碰撞半径始终为 17。拾到橙花会散出花瓣，花灯能补回生命。回到树上时同一粒汁胞掠过镜头，转身落在枝间。从地图或结局可以进入[特写](../app/game/ascent/detail.tsx)，拖动旋转，按住轻捏，拨动须尖可以带动整粒果肉。特写复用当前设备、网格与着色器，退出后回到原处。

### 受力和弹射

[弹性响应](../app/game/ascent/elastic.ts)用阻尼振子模拟汁胞的轴向伸缩、加减速时的侧向剪切，以及细柄的弯曲。以触地前的速度驱动压缩，分开计算起跳与落地。着色器按每一层的局部轴向伸缩率反向调整宽度和厚度，近似保持体积。按[变形后轮廓的最低点](../app/game/ascent/contact.ts)对齐平台。这套参数用于游戏手感，未经真实果肉力学实验标定。

- 须根和须尖各自有一个阻尼振子。两段圆弧在接点处共用切线。须根和须尖弯曲的角度共同驱动果肉摆动。起跑时细柄先向后飘，果肉稍后倾斜。刹住时须尖越过静止位置，果肉跟着向前摆，在水下回摆得更轻。站立时以果肉底部为支点，腾空后支点靠近重心。摆动只影响画面，落脚点和弹射轨迹保持不变。两段都属于同一张汁胞网格，抓取点和绳头随变形后的尖端移动。[投影与运动测试](../tests/ascent-stalk.test.ts)覆盖须尖与果肉的时间差、急停回摆、借力定格和五章落脚。
- 地面蓄力时，须尖牵出一根细丝，绕过果肉固定在橙皮上。细丝从须尖沿切线伸出，依据固定点与果肉的位置决定绕行方向。拉动汁胞会改变抛射方向。[弧线](../app/game/ascent/sling.ts)在世界副本里按每秒 120 步推演，叶尖指向飞行方向。蓄满后原地保持同一角度可复用结果。改变方向、开门或泉潮逼近时重算。
- 贴着树干松开跳跃，继续按住向右，细柄会勾住树干，汁胞受拉变长。蓄满时叶尖和跳跃键一起亮起。松开方向的同时再跳，可以直接弹到花铃旁。滑翔时同一根细柄会牵住脐橙叶，借力时会勾住目标。

### 运镜和场景

运镜参考了 GameSpot 的[连续跳跃实机片段](https://www.youtube.com/watch?v=QUw1Lrvtr8I&t=28s)。约 30–32 秒，角色横穿树洞，同一块平台的横移幅度小得多。游戏里的取景范围与跟随速度按本作的跳跃高度和触屏距离设定，视频没有打包到网页。[动作与关卡调研](./game-research.md)另列了移动、战斗、探索和逃脱的参考资料。

[相机](../app/game/ascent/camera.ts)沿平滑的地形线移动。短步、原地起跳和静止时的须尖摆动都不会带动画面。持续跑动时，果肉向后倾得越明显，镜头越早跟进，给前方留出空间。急停后镜头沿原方向减速，折返时按实际走过的距离转向。蹬墙起跳时保留攀附高度，跃出水面时限制跟拍速度。高跳时提前抬高取景范围。[镜头测试](../tests/ascent-camera.test.ts)覆盖刹停、折返、出水、蹬墙和重生。借力瞄准时，镜头和场景一起定住。高跳或滑翔接近章名时，章名淡出，保留原有镜头轨迹。失足后短距离平移回落脚点。泉潮追上主角时若与起点相隔数屏，先收拢视野，重置镜头，再在安全岸边展开。

[五章路线](../app/game/ascent/path.ts)共 33 块主路落脚点，另有 8 块支路平台。打开[地图](../app/game/ascent/chart.tsx)可查看走过的章节和收花情况。[场景](../app/game/ascent/landscape.ts)在相邻远景间交叠，沿不同深度移动树干、平台、花粉与前景叶片。破土时根层向两边裂开，玩家仍能操作。

| 远景 | 主要玩法 | 透明图层原稿 |
| --- | --- | --- |
| [琥珀心室](../public/game/ascent/amber.webp) | 助跑、蓄力起跳，借水珠越过缺口 | [橙皮](../scripts/game/art/husk.webp)、[蕨叶](../scripts/game/art/fern.webp) |
| [紫藤根井](../public/game/ascent/marrow.webp) | 爬树干折返或弹射碰铃，反弹刺种破门 | [苔藓树根](../scripts/game/art/rootisle.webp)、[刺藤](../scripts/game/art/thicket.webp) |
| [镜河水车](../public/game/ascent/cistern.webp) | 走上层捷径，或潜水换气找花 | [岩台](../scripts/game/art/shale.webp)、[发光层孔菌](../scripts/game/art/mushroom.webp) |
| [蒸泉裂谷](../public/game/ascent/chimney.webp) | 坠击开泉、乘风、躲过上涨的泉潮 | [橙花](../scripts/game/art/blossom.webp) |
| [云上橙园](../public/game/ascent/terraces.webp) | 在树冠间滑翔、连续反击，回到枝头 | [枝叶](../scripts/game/art/ladder.webp)、[橙枝](../scripts/game/art/bough.webp)、[母树](../scripts/game/art/tree.webp) |

### WebGPU 绘制

[vgpu 渲染器](../app/game/gpu.ts)把纹理图集、汁胞网格、环境粒子、水面和近景放在同一渲染通道内。按可见范围裁剪，在不同图层之间复用实例缓冲。屏幕用四重多采样，绘制分辨率上限为 409.6 万像素，最长边不超过 4096。GPU 忙时最多保留两份已提交的工作和一份[最新待画场景](../app/game/submissions.ts)。每 60 次请求里若有至少 8 帧被更新的画面替代，自动降低一档绘制分辨率。连续六组都有余量才逐档恢复。物理模拟、触控范围和界面文字的分辨率保持不变。设备中断可重试，浏览器不支持 WebGPU 时会显示要求。

- [环境光与花粉](../app/game/aura.wgsl)只接收 48 字节的相机和角色参数，由实例编号生成位置、远近和亮度。安全平台的位置只上传一次。汁胞经过时将近处花粉推开，脚边的叶片迎风倒伏，随后回弹。镜河两岸与河床对应游泳边界，水草会因汁胞游过而弯曲。
- [水面](../app/game/water.wgsl)按可见的水域计算波纹、入水冲击、泳迹、气泡和上涌的热泉。
- [飞溅](../app/game/spray.wgsl)以一组 16 粒计算弹道和翻转。在 CPU 端一次只描述碰撞位置、时间、效果种类和随机种子，普通碰撞上传 24 字节，破土的四组碎屑上传 96 字节。

上表中的五张远景和十张透明图层使用内置 ImageGen 生成。远景按章节按需读取。其余图层与[脐橙叶](../scripts/game/leaf-art.ts)、[虫、花铃和机关](../scripts/game/wild-art.ts)一起离线烘焙。替换原稿后，在仓库根目录运行 `pnpm --filter orange assets:game`。此脚本使用本地 Chromium 做离线栅格化，生成两张含五级缩小图的 [WebP 图集](../app/game/atlas.ts)。游戏启动时直接解码并上传各级纹理。

### 本地性能抽样

对生产构建做一次 Chromium / Metal 抽样，适配器报告为 AMD RDNA 1。使用 Playwright 设置视口和像素比。先等画面稳定，再在起点按住 S，或从镜河左岸向右入水并按住下潜，每段约 3.4 秒。下面统计浏览器实际调用 `GPUQueue.submit` 的间隔。回调耗时从动画帧回调开始算到提交为止，不包含 GPU 执行时间。这里的频率不能代表屏幕呈现率或真机性能。

| 动作 | 视口 | 绘制尺寸 | 每秒提交 | 提交间隔 P95 | 回调耗时 P95 |
| --- | --- | --- | ---: | ---: | ---: |
| 蓄力 | 1280 × 800，2 倍 | 2560 × 1600 | 60.02 | 18.2 ms | 0.6 ms |
| 下潜 | 1280 × 800，2 倍 | 2560 × 1600 | 60.00 | 18.6 ms | 1.0 ms |
| 蓄力 | 390 × 844，3 倍 | 780 × 1688 | 60.01 | 18.3 ms | 0.8 ms |
| 下潜 | 390 × 844，3 倍 | 780 × 1688 | 60.03 | 18.8 ms | 0.9 ms |

急停后保留 1.1 秒的活跃绘制时间，让回弹和跟拍自然收尾。在 1280 × 800、两倍像素比下，向左跑 420 ms 后松开，从松开后第 120 ms 起采样 850 ms。AMD RDNA 1 在回摆期间每秒提交 60.02 次，稳定后回到 30 次。另一次使用低功耗偏好做比对，Intel Gen 9 在同样的回摆期间每秒提交 55.16 次，绘制尺寸自动降至 2150 × 1344。游戏沿用浏览器的默认显卡选择。一次未指定偏好的冷启动样本在同一窗口内仅测到每秒 48.36 次提交。不同显卡和队列负载会影响短时结果。

额外在完成回调中人为加入 92 ms 延迟，1160 × 722 视口下的绘制尺寸由 2320 × 1444 降至 1948 × 1212，再降至 1624 × 1010。解除延迟后两档都能恢复，松开蓄力仍落在下一块橙皮。这个实验验证队列拥堵时的行为。[队列回归测试](../tests/game-gpu.test.ts)另用可控的提交完成信号验证降档条件、恢复等待、丢帧和暂停。

### 声音

[归枝](../public/game/ascent/home.m4a)为 Sound 生成的 68 秒原创器乐，游戏在玩家首次操作后加载。[播放器](../app/game/ascent/audio.ts)把首尾 1.28 秒做等功率交叉淡化。跳跃、弹射、花铃、借力和破土声由 Web Audio 的振荡器、滤波和短噪声包络产生。

<details>
<summary>原声生成提示词</summary>

```text
An original, purely instrumental soundscape for exploring a vast luminous subterranean citrus orchard and leaping back into sunlight, seamless repeating loop. Gently flowing 82 bpm. Begin immediately with a close warm felt piano, sparse bell-like droplets, a plucked guzheng, and a velvety low bowed string bed, opening to a lilting breathy bamboo flute and small uplifting chamber strings, then settling gently back to the suspended opening harmony in the last eight seconds. Beautiful original slow-evolving melodic phrases, intimate, mysterious, delicately hopeful, shimmering sense of depth with soft reverb tails, enough open space for soft gameplay sound effects. Maintain a consistent low relaxing intensity and a soft pulse. No vocals or human sounds, no drums, no heavy bass or abrupt changes. Start and end quietly with the same mood and key so a gentle loop crossfade is possible.
```
</details>

### 一粒橙光的插画提示词

<details>
<summary>琥珀心室 · amber.webp</summary>

```text
Use case: stylized-concept
Asset type: single original full-bleed game background painting, landscape 16:9 widescreen. A lavish painterly Chinese fantasy botanical adventure about one translucent citrus juice vesicle.
Art direction: extraordinarily detailed handmade animated-film matte painting with rich layered gouache and oil-brush textures, atmospheric depth and luminous soft scattered light. Bold organic silhouettes and fine hand-painted filigree, strong value layering, beautiful and dreamlike but grounded materials. Side-scrolling gameplay camera looking straight across at a grand-scale landscape. Compose an environment only. The center vertical crop should also read as a beautiful mobile background. No playable character, foreground floor, platforms, UI, logo or typography anywhere. No borders, collage, inset artwork, map, signage, watermark or identifiable media references. Aim for a distinctive elegant illustration, not photography or vector shapes.
Scene: THE AMBER HEART. A tiny explorer inside the cavernous heart of a fallen navel orange where it has cracked open under the roots of the orchard. Giant luminous curved segments made of clusters of jewel-like elongated amber orange pulp sacs form stalactite-like ceilings at the upper left and right. Veins of pale silver pith like delicate vaulted arches descending into midnight indigo shadow. Rain from above trickles down a few thin threads. At center-right, high in the far distance, a very recognizable backlit golden citrus slice cross section is a round stained glass skylight with amber volumetric sun shafts, partially occluded by silhouetted branches; reflected in a turquoise underground lagoon in the lower eighth. Strong color dialogue of ultramarine, petrol teal and glowing tangerine and lemon, dark inky foreground corners with tiny iridescent fungi and blossoms. Keep the middle horizontal lane (40-70 percent height) a quiet cool atmospheric blue void behind the future little orange hero and terrain.
```
</details>

<details>
<summary>紫藤根井 · marrow.webp</summary>

```text
Use case: stylized-concept
Asset type: single original full-bleed game background painting, landscape 16:9 widescreen. A lavish painterly Chinese fantasy botanical adventure about one translucent citrus juice vesicle.
Art direction: extraordinarily detailed handmade animated-film matte painting with rich layered gouache and oil-brush textures, atmospheric depth and luminous soft scattered light. Bold organic silhouettes and fine hand-painted filigree, strong value layering, beautiful and dreamlike but grounded materials. Side-scrolling gameplay camera looking straight across at a grand-scale landscape. Compose an environment only. The center vertical crop should also read as a beautiful mobile background. No playable character, foreground floor, platforms, UI, logo or typography anywhere. No borders, collage, inset artwork, map, signage, watermark or identifiable media references. Aim for a distinctive elegant illustration, not photography or vector shapes.
Scene: THE RIBBON ROOTS. A monumental underground forest of impossible spiraling tree roots and silvery citrus pith fibers, deep view into the distance down an indigo and amethyst abyss. In the upper left and right quarters two giant tapering helix trunks twist diagonally up and out of the frame, entwined by dozens of tiny gossamer glowing purple-violet bell flowers like lanterns, white star pollen. Moss greens and dark teal shadows, accents of golden sap inside the roots like lightning under bark, cyan bioluminescent thread strands. The distant central archway has diffused periwinkle backlight, wispy lavender fog, high above rippling black water. Uneven asymmetrical shapes at different distances, tiny flickers of light high in the distance, mysterious and aristocratic. The wide middle lane (40-70 percent height) remains subdued and softly lit with atmospheric indigo, clearly behind the future hero and platforms. No citrus cross section in this scene.
```
</details>

<details>
<summary>镜河水车 · cistern.webp</summary>

```text
Use case: stylized-concept
Asset type: single original full-bleed game background painting, landscape 16:9 widescreen. A lavish painterly Chinese fantasy botanical adventure about one translucent citrus juice vesicle.
Art direction: extraordinarily detailed handmade animated-film matte painting with rich layered gouache and oil-brush textures, atmospheric depth and luminous soft scattered light. Bold organic silhouettes and fine hand-painted filigree, strong value layering, beautiful and dreamlike but grounded materials. Side-scrolling gameplay camera looking straight across at a grand-scale landscape. Compose an environment only. The center vertical crop should also read as a beautiful mobile background. No playable character, foreground floor, platforms, UI, logo or typography anywhere. No borders, collage, inset artwork, map, signage, watermark or identifiable media references. Aim for a distinctive elegant illustration, not photography or vector shapes.
Scene: THE WATER CLOCK. A huge sunken canyon beneath the roots of an orange orchard, visible rippling blue-green pool in the bottom 12 percent. A very old, oversized carved wooden Chinese irrigation waterwheel shrouded in moss and pale citrus blossom vines in the distant left third, a second fragment of a broken aqueduct with pillars in the far distance. Thousands of hair-thin waterfalls drop from impossibly high into the lake, a narrow blue shaft of skylight high in the upper right, tiny white blossoms wash downstream, curling roots tunnel out of rocky layers. Teal blue, icy cerulean, tourmaline and a touch of warm splash lighting in the upper left. Vast shadowy negative space of overlapping misty blue planes in the centre, so the tiny protagonist and gameplay added later will be visible. Sense of water and air under immense pressure. Make the waterwheel unmistakable but behind the play area.
```
</details>

<details>
<summary>蒸泉裂谷 · chimney.webp</summary>

```text
Use case: stylized-concept
Asset type: single original full-bleed game background painting, landscape 16:9 widescreen. A lavish painterly Chinese fantasy botanical adventure about one translucent citrus juice vesicle.
Art direction: extraordinarily detailed handmade animated-film matte painting with rich layered gouache and oil-brush textures, atmospheric depth and luminous soft scattered light. Bold organic silhouettes and fine hand-painted filigree, strong value layering, beautiful and dreamlike but grounded materials. Side-scrolling gameplay camera looking straight across at a grand-scale landscape. Compose an environment only. The center vertical crop should also read as a beautiful mobile background. No playable character, foreground floor, platforms, UI, logo or typography anywhere. No borders, collage, inset artwork, map, signage, watermark or identifiable media references. Aim for a distinctive elegant illustration, not photography or vector shapes.
Scene: THE SAP GEYSER. Dramatic vertical view into a treacherous deep limestone chimney under a citrus orchard. A star-shaped crack HIGH overhead where an enormous network of tangled orange tree roots claws at daylight, rays of molten amber in the upper third shining diagonally down into moody burgundy and blue-black steam. Walls studded with rimlit smokey quartz shards and little amber pools of sap. Fine threads of hot golden sap cascade between narrow dark slate rock chimneys to bottom corners; distant plumes of mist below. Camera looking across the abyss. Lower middle is a quiet hazy mid-dark blue-violet space behind upcoming gameplay, contrasting clearly with warm golden translucent citrus player. Not a volcano, organic warm sap and underground hot springs; looming and kinetic, a sense of ascent into daylight.
```
</details>

<details>
<summary>云上橙园 · terraces.webp</summary>

```text
Use case: stylized-concept
Asset type: single original full-bleed game background painting, landscape 16:9 widescreen. A lavish painterly Chinese fantasy botanical adventure about one translucent citrus juice vesicle.
Art direction: extraordinarily detailed handmade animated-film matte painting with rich layered gouache and oil-brush textures, atmospheric depth and luminous soft scattered light. Bold organic silhouettes and fine hand-painted filigree, strong value layering, beautiful and dreamlike but grounded materials. Side-scrolling gameplay camera looking straight across at a grand-scale landscape. Compose an environment only. The center vertical crop should also read as a beautiful mobile background. No playable character, foreground floor, platforms, UI, logo or typography anywhere. No borders, collage, inset artwork, map, signage, watermark or identifiable media references. Aim for a distinctive elegant illustration, not photography or vector shapes.
Scene: THE ORCHARD ABOVE THE CLOUDS. Breakthrough into an endless, breathtaking starry sunrise high over the three gorges along the Yangtze river, the homeland of Chinese navel oranges. Elegant blue ink-wash mountains with towering pale limestone natural gates framing the faraway serpentine silver-blue river on the right, emerald orange grove terraces sweeping up the cliffs on the left, Chinese timber orchard huts with tiled roofs tiny in the middle distance. A few tiny swallows far overhead. Deep shafts of amber light in the upper left behind a sculptural cloudbank, layers of darker blue-teal pine and orchard trees in foreground lower left and right corners with sparse hanging orange fruits near the outer border only. Breathtaking sense of vertigo as if on a branch at the top of a mountain. Cool turquoise and alpine mist in the quieter central lane, painterly powdery rose clouds and orange alpenglow at the very top, uplifting and serene. No giant tree in the center or central branches blocking view.
```
</details>

<details>
<summary>带橙络的果皮 · husk.webp</summary>

```text
A bespoke painterly fantasy game sprite, for an original premium 2.5D side-scrolling platform adventure exploring the interior of a fallen citrus fruit at microscopic scale. A SINGLE coherent floating platform, fully isolated in the center of a 2:1 transparent canvas. TRUE transparency, wide landscape format, clean contour, no halo, no flat ground, no background, no additional objects. Orthographic SIDE ELEVATION. An uninterrupted straight level HORIZONTAL playable walkable top edge extends from left to right for at least 89 percent of the entire width. Top edge at 13% down from the top. Only a hint of the top plane is visible. Spills below the top, tapering vertically, the bottom contour very irregular and asymmetric, varying thickness. Fill the image nearly edge-to-edge, spare 2-3 percent margin. Absolutely no plants above the top edge taller than 5% height. No text, no UI, no character, no symbols, no arrows. Large sweeping shapes with gorgeous small brushwork. Deliciously tactile, stylised hand-painted gouache, chiaroscuro warm rim light from upper right and strong cool shadow underneath, intricate hand painted detail like rich animation background paintings. Avoid repeating grid, photographic, wooden plank, block, symmetrical, monochromatic and hard polygonal looks. Make a deeply torn curling ledge of actual fresh orange RIND as viewed from UNDERNEATH, lit by an amber slit of sunlight within. Narrow glistening cool green moss tracing a brilliant enticing thin orange horizon. Bright pale white wet stringy alveolar pith and inner layer just underfoot, nested curved layers of orange skin, dimpled, the long graceful underside is burnt umber on one end and deep midnight blue shadow at the other. A few long dangling pith threads carrying one or two clear dew stars, tuft of tiny clover on one side. Moody, vivid color contrast. Readable at icon size.
```
</details>

<details>
<summary>枝叶平台 · ladder.webp</summary>

```text
A bespoke painterly fantasy game sprite, for an original premium 2.5D side-scrolling platform adventure exploring the interior of a fallen citrus fruit at microscopic scale. A SINGLE coherent floating platform, fully isolated in the center of a 2:1 transparent canvas. TRUE transparency, wide landscape format, clean contour, no halo, no flat ground, no background, no additional objects. Orthographic SIDE ELEVATION. An uninterrupted straight level HORIZONTAL playable walkable top edge extends from left to right for at least 89 percent of the entire width. Top edge at 13% down from the top. Only a hint of the top plane is visible. Spills below the top, tapering vertically, the bottom contour very irregular and asymmetric, varying thickness. Fill the image nearly edge-to-edge, spare 2-3 percent margin. Absolutely no plants above the top edge taller than 5% height. No text, no UI, no character, no symbols, no arrows. Large sweeping shapes with gorgeous small brushwork. Deliciously tactile, stylised hand-painted gouache, chiaroscuro warm rim light from upper right and strong cool shadow underneath, intricate hand painted detail like rich animation background paintings. Avoid repeating grid, photographic, wooden plank, block, symmetrical, monochromatic and hard polygonal looks. A sprouting cantilever branch, long lovely horizontal wiggly orange tree limb stretching out sideways ending in an elegant pointed curl, braided with a fresh folded green navel orange leaf. It tapers off to the right. A lush horizontal line of glowing warm yellow-green moss traces the level running surface, cool blue-green underneath. A few dangling glossy rich dark green leaves lit from behind, midrib veins, white orange blossoms with golden pollen clustered under the lip, ivory curls and a couple of wet clear dew stars. Bright lively dappled sunlight catches the upper edge. Dramatic layered depth, dark blue green underside.
```
</details>

<details>
<summary>湿润岩层 · shale.webp</summary>

```text
A bespoke painterly fantasy game sprite, for an original premium 2.5D side-scrolling platform adventure exploring the interior of a fallen citrus fruit at microscopic scale. A SINGLE coherent floating platform, fully isolated in the center of a 2:1 transparent canvas. TRUE transparency, wide landscape format, clean contour, no halo, no flat ground, no background, no additional objects. Orthographic SIDE ELEVATION. An uninterrupted straight level HORIZONTAL playable walkable top edge extends from left to right for at least 89 percent of the entire width. Top edge at 13% down from the top. Only a hint of the top plane is visible. Spills below the top, tapering vertically, the bottom contour very irregular and asymmetric, varying thickness. Fill the image nearly edge-to-edge, spare 2-3 percent margin. Absolutely no plants above the top edge taller than 5% height. No text, no UI, no character, no symbols, no arrows. Large sweeping shapes with gorgeous small brushwork. Deliciously tactile, stylised hand-painted gouache, chiaroscuro warm rim light from upper right and strong cool shadow underneath, intricate hand painted detail like rich animation background paintings. Avoid repeating grid, photographic, wooden plank, block, symmetrical, monochromatic and hard polygonal looks. An asymmetric torn shelf of deep cool indigo basalt strata held by intertwined twisting plum roots. A thin continuous layer of soft vibrant turquoise lichen crowns this pitch dark organic rock, some very tiny salmon flower tips along the rim. A few trailing ferns and beautiful hanging threads with tiny amber seed lanterns. Very dark navy underneath and glowing cold teal verdigris, thin warm amber rim and strands of gold mineral. A feeling of mystery and cascade. Narrow at one end. Make it feel heavy, majestic, ancient and firmly grounded, not a box.
```
</details>

<details>
<summary>橙花 · blossom.webp</summary>

```text
For an original cinematic side-scrolling action game set in a flourishing Chinese navel orange orchard. Isolated single object on TRUE fully transparent background. Exquisite painterly animation background illustration with fine gouache textures and deep dramatic lighting, a tactile, believable botanical silhouette, lush true colors. Broad clear silhouettes and contrasts legible at small sprite sizes. Thin pale gold light catches the upper left perimeter. No shadows cast onto a background, no backdrop, no extraneous figures, no text, no graphics, no border. Fill the frame, leave a narrow margin, entirely uncut, no rectangular edge. Square format. Looking head on at ONE magnificent star-like citrus sinensis navel ORANGE BLOSSOM flower with FIVE softly cupped long slender white ivory petals, organic and elegant. Its center glows with a tiny cluster of exquisitely detailed golden filaments with yellow tips, warm buttery reflected light, subtle veins and cool blue pearly shadows in translucent petals. A pair of small deep green pointed orange leaves behind it peeking out from the left and right sides, remain subordinate. Macro, crisp cutout. Radial, rounded shape only, no branch, no stem, no other flowers or buds.
```
</details>

<details>
<summary>刺藤门 · thicket.webp</summary>

```text
For an original cinematic side-scrolling action game set in a flourishing Chinese navel orange orchard. Isolated single object on TRUE fully transparent background. Exquisite painterly animation background illustration with fine gouache textures and deep dramatic lighting, a tactile, believable botanical silhouette, lush true colors. Broad clear silhouettes and contrasts legible at small sprite sizes. Thin pale gold light catches the upper left perimeter. No shadows cast onto a background, no backdrop, no extraneous figures, no text, no graphics, no border. Fill the frame, leave a narrow margin, entirely uncut, no rectangular edge. Portrait format height about three times width. A long strictly VERTICAL organic column forming a magic thorn barrier. Several long dark ink plum and midnight navy thick long gnarled roots twisting into organic braided knotwork. Thorns tapering long and sharp, curl out from either side covered with hot carmine crimson sap with glinting pink luminous tips. Wild tiny crimson shoots and curls cling on. Just a few tiny thorn leaves. Beautiful flowing asymmetric sculptural silhouette, winding and tall. Upper end splits into three dark grasping wispy hooks, bottom into short gripping tendrils. Opaque body, narrow and continuous, no portal, no arch, no vines spanning across. For an imposing dark fantasy thorn gate. Nothing else.
```
</details>

<details>
<summary>苔藓树根 · rootisle.webp</summary>

```text
Use case: stylized-concept
Asset type: transparent isolated 2D side elevation terrain sprite painted for a premium dark luminous fantasy side-scrolling game. ONE single floating ledge cut out on transparent background. Landscape 2:1.
Create a beautifully detailed MASSIVE horizontal interwoven gnarled ancient root ledge. Seen side-on, the wide horizontal cluster of dark twisted wooden ROOTS makes a coherent wedge of knotted wood hanging down, broken into pointed tendrils at the base. It tapers into long hanging roots and wisps that drape down below, a couple of thin curly vines spilling off each side. The entire TOP EDGE left-to-right is a nearly perfectly LEVEL, very flat, soft, walkable strip of rich dark emerald moss with a clearly legible THIN radiantly glowing turquoise rim and very fine short blades of grass catching the light. No plant sticks up much above the level top. Add a few pinprick amber buds, tiny cyan glowing blue-white flowers, and small ferns along its sides. Cool teal rim lights catching the root grain and velvet darkness under the lip. Lower mass disappears into a midnight navy shadow with very delicate blue-green bounce light. Rich dark blue-green and deep umber bark in shadow, exquisite hand-painted fantasy gouache texture. Avoid rocks, clouds, dirt blocks, waterfalls, buildings, text, geometric shapes, outlines, characters, orange objects. It is ONE complete wide isolated ledge, NO sky/floor or environment behind it. The entire object with both its tips and hanging vines must be inside the image and occupy almost all the width. Transparent all around the entire sprite.
```
</details>

<details>
<summary>发光层孔菌 · mushroom.webp</summary>

```text
Use case: stylized-concept
Asset type: one fully isolated game platform on real transparent background. Landscape 3:2.
A huge bioluminescent shelf mushroom suspended by a gnarled twisting root below it, like a floating island. A SINGLE massive elegant horizontal mushroom cap seen exactly SIDE-ON with a nearly perfectly FLAT and completely LEVEL walkable straight upper edge (critical), and an exquisite skirt of glowing lavender gills visible beneath the wide cap like fine luminous pleated silk in the dark. Moody, deep midnight navy blue gnarled roots trailing down from the middle, with hanging tiny drips of light dangling beneath, tapering to dark blue-black shadow. Indigo and lilac inner light, vivid thin neon pale aqua rim along the flat topmost edge. Small magical pink-violet flecks on the cap, wisps of grassy dark moss. Very detailed hand-painted fantasy landscape prop, richly painted, magical underground forest. Single object, generous side-to-side width, no tall protrusions above cap, no glow outside of the object, no clouds, no environment, no sky, no architecture, no text. Transparent everywhere around the one object, no outline, both sides and tips inside canvas.
```
</details>

<details>
<summary>橙枝 · bough.webp</summary>

```text
Use case: stylized-concept
Asset type: one isolated elevated game terrain platform for an original Chinese citrus orchard fantasy adventure, transparent background. Landscape 2:1.
Draw a single thick floating horizontal tree bough ledge in pure SIDE VIEW, top level and flat. Beautifully hand-painted gouache. Wide dark burnt umber ancient twisting branches with supple curves, densely knotted at center and tapering at ends. The top of the bough is a broad FLAT and LEVEL horizontal ledge edged with green moss kissed by warm golden sunlight and tiny glowing grass. Dark sculptural leafy branches beneath, with a few clusters of glossy fresh sunlit citrus leaves and exquisite WHITE five-petaled citrus blossoms poking out from under the bough at the sides, a few slim curling twigs dangling down at bottom. No oranges or other fruits. The lit top is a thin bright gold green stripe, the rest has a dark, strongly readable shape with painterly teal bounced light in shadows. Richly textured hand painted premium fantasy style, charmingly magical. Absolutely nothing sticking far above the bright level top surface. Wide width, both ends visibly within the canvas with empty space, no ground or environment. Transparent everywhere around the one object, no text or frame.
```
</details>

<details>
<summary>前景蕨叶 · fern.webp</summary>

```text
Use case: stylized-concept
Asset type: A single isolated dark foreground foliage cluster, landscape 3:2, transparent background, for a side scrolling fantasy game. A cluster of dark shadowy indigo and deep petrol blue silhouettes of gracefully arcing giant ferns, layered broad lanceolate citrus leaves and delicate grasses growing from an irregular mass of very dark mossy soil, rising from the bottom edge to medium height. Soft painterly shapes with paper thin highlights of cool turquoise along just a few edges and one cluster of three tiny glowing light blue blossoms near the tip of a fern, a couple of gold buds. Most of the lush beautiful leaves are richly dark and unlit, very dark almost black silhouette. Paint as if in the very near shadowy foreground of a subterranean dark blue bioluminescent forest, side-on. No frame no shadow blobs no lettering no UI. A cutout with absolutely no background, sky, scenery or glow around it.
```
</details>

<details>
<summary>母树 · tree.webp</summary>

```text
Use case: stylized-concept
Asset type: transparent game scenery sprite, portrait 4:5. Isolated complete majestic orange tree. Create the mother orange tree for the end of an original, soulful adventure in a Chinese orange orchard. A gigantic magical ancient spreading citrus tree with an incredibly graceful winding trunk and long curving horizontal boughs, with shining orange blossoms, dark dense green leaves, and a few scattered luminous orange fruits like golden lanterns suspended high up in the broad crown. Its beautiful tree bark has fine seams of glowing golden sap running through it. Sinuous, sweeping roots at the base appear to grasp the ledge below it. Warm golden sunrise light from above left gilding the foliage, shadows are deep cool teal, white blossoms cascading. Beautiful painterly fantasy gouache, meticulous textured brushstrokes. Front elevation, silhouette recognizable and big, delicately open between the three main tiers of branches instead of a single ball of leaves. The ENTIRE tree from its roots at the very bottom all the way up to the top and both tips of canopy must be visible, with some transparent space all around. No environment, no terrain, no ground, no sky, no buildings or creatures, just the magical citrus tree on fully transparent background, no text or character.
```
</details>

## 一篓好橙

[第一关画面](../public/game/cover.jpg)是本地 Chromium 以 1200 × 630 视口、1 倍像素密度、vgpu 渲染游戏时的截图。用 Playwright 直接保存为 JPEG，质量 93。游戏中的山水为插画，不能作为产地或商品实拍。

### 可交互物件

[player.svg](../public/game/player.svg)、[orange.svg](../public/game/orange.svg)、[stone.svg](../public/game/stone.svg)、[slice.svg](../public/game/slice.svg)、[boat.svg](../public/game/boat.svg) 分别是发射的小橙子、熟橙、青石、橙片和竹篓船。计数器和说明使用手写 SVG，场内运动的橙子用立体网格绘制。[图集](../app/game/atlas.ts)把青石、橙片、船、发射口与光晕、果汁、水纹分开排布。[果皮和连摘动画](../app/game/depth.ts)根据景深调整位置与投影大小。卷轴 [scroll.svg](../public/game/scroll.svg) 位于画板外，计分与按钮由 DOM 排版。[游戏标题字](../app/game/game.woff2)的来源和许可见[字体说明](../app/fonts/README.md)。

### 江景

以站内[夔门](../public/kuimen.webp)、[橙枝](../public/branch-compact.webp)和[橙园](../public/grove.webp)为视觉参考，使用内置 imagegen 生成 PNG，再以 `cwebp -q 86 -m 6` 编码成 WebP。三组景色分别用于第 1 至 4 关、第 5 至 7 关、第 8 至 12 关。横幅、方幅和竖幅分别构图，让日月避开控件，留出河面供小船移动。宽高比分界见 [game.module.css](../app/game/game.module.css)。

| 场景 | 横幅 | 方幅 | 竖幅 |
| --- | --- | --- | --- |
| 清晨 | [gorge.webp](../public/game/gorge.webp) | [gorge-square.webp](../public/game/gorge-square.webp) | [gorge-tall.webp](../public/game/gorge-tall.webp) |
| 黄昏 | [dusk.webp](../public/game/dusk.webp) | [dusk-square.webp](../public/game/dusk-square.webp) | [dusk-tall.webp](../public/game/dusk-tall.webp) |
| 月夜 | [night.webp](../public/game/night.webp) | [night-square.webp](../public/game/night-square.webp) | [night-tall.webp](../public/game/night-tall.webp) |

### 弹球插画提示词

#### 清晨横幅

```text
Use case: game-art
Asset type: full-bleed horizontal 16:9 illustrated game scenery only, NO UI.
Edit the first image, an ink painting of Kuimen at the entrance of the Three Gorges, to become a warm, polished, inviting painted landscape for an original Chinese orange orchard arcade game. Keep its wide open pale creamy rice-paper sky, silhouettes of birds, bright vermilion sun in the upper right, distinctly Chinese ink shanshui mountain brushwork with layers of misty peaks. Remove the boat, people, and its reflection entirely. Make it sunny and fresh, in luminous celadon, malachite green, dusty turquoise, apricot and golden ochre. Enrich the picture-book quality with delicate gouache details, atmospheric depth and painterly texture, not photographic. Tall gorge cliffs belong ONLY in the far left and far right quarters; lower their heights so open sky fills the top half above them. A lovely tiny traditional Chinese stone pagoda with upturned eaves and pine trees on the right mountainside, offset near the outer right edge. On both LOWER outer corners near us, create two lush but restrained foreground clusters of several ripe, plump bright golden oranges and dark glossy green citrus leaves in a painterly ink style like the second image. Let them frame the image like orchard boughs entering the landscape from the extreme left and right, cropped at edges.
Composition is critical. This must be a quiet airy sky in the entire central 50 percent of the canvas, fading to pale misty peaks at the bottom, clean light negative space with warm ivory paper texture behind future game pieces. Keep the upper left quadrant bright and mostly empty. At 84% height a single straight horizontal waterline with calm luminous turquoise river occupying the bottom 16%, horizontal shimmering gold reflections across it, open clear center. No objects in the water. No boats. Absolutely no lettering, characters, inscriptions, stamps, icons, game objects, frames, borders, interface, or watermarks. Fill to every edge.
```

#### 清晨方幅

```text
Use case: game-art
Asset type: 1:1 SQUARE tablet edition. Carefully recompose the provided panoramic illustration as a SQUARE. Same terrain, colors and richly detailed Chinese watercolor and gouache technique, painted full-bleed. Only one scene.
Light warm ivory rice paper, turquoise and jade mountains, very small sunrise vermilion sun behind ivory mist near x=83%, y=34% of the canvas from top left, tiny distant geese at upper left of the mountains, tiny pagoda on right crag. Calm jade river water.
The entire upper 55% is quiet open sky with the few specific small edge details above. Keep the middle 62% of the image horizontally very open, with soft mist and distant mountains low below 69% of image height. Steep mountains hug only the outer edges below the halfway line. The waterline lies exactly 84% down from the top. The bottom 16% is open river. Two cropped clusters of ripe juicy yellow-orange navel oranges with green leaves and white flowers sit in the lowest two corners only, below y=78%, allowing space for a boat to be overlaid later. No interface, NO BOAT, no lettering, no stamp, no people, no text or decorative border. Avoid extraneous details. Preserve original illustrated paper texture. Square format.
```

#### 清晨竖幅

```text
Use case: game-art
Asset type: portrait reformat for a phone. Recompose the provided game background as a tall 9:19 portrait Chinese watercolor landscape painting. Match the reference exactly in illustration style, palette and terrain. Keep ALL objects at outer edges, preserving the central gameplay view as open light warm ivory rice-paper sky with just soft delicate texture. The entire top 65% of the phone image is VERY light cream open sky with a small soft pale orange sun peeking through ivory mist off to the far right, tiny distant geese on the left. Draw layered soft turquoise limestone cliffs and mist in the bottom third, distant tiny pagoda and pines on the outer right. Just the bottom 16% of the phone image is calm luminous jade turquoise river water and the reflection of the sun, waterline EXACTLY at 84% of full height. Crop small clusters of richly detailed golden oranges with green leaves and white blossom into the two very lowest corners, hugging the edges below the waterline. Keep river center clear. No boat or people, no stamps, titles, borders, lettering, interface or objects in the middle. Beautiful harmonious picture book painted in ink and gouache on fine warm textured rice paper. Portrait full-bleed 9:19 format.
```

#### 黄昏横幅

```text
Use case: game-art
Asset type: wide landscape scenery only, full-bleed 16:9, no text, no UI. This is the SECOND illustrated background in one continuous Chinese game journey. Edit the first painting for the same composition, delicate detailed hand-painted ink-and-gouache rice paper texture and art direction, but the season and landscape have changed.
Scene: Golden harvest at sunset, floating down the Yangtze River towards the terraced orchards of Fengjie. Use the second supplied painting as a reference for the village with traditional white farmhouses on the riverbank amid terraced orange groves on green hills. Show a small cluster of lovely white walls, overhanging charcoal tile roofs and tiny warmly lit windows, stairs and stone terraces amid small orange trees at the FAR LEFT. Wisps of warm vapor, a couple of small dark swallows near upper right. Far right has ancient Chinese pavilion atop steep turquoise cliffs and red autumn maple leaves trailing down from the outer right edge. Brilliant warm apricot, soft blush and pink sky, bands of light peach clouds, a low glowing yellow sun on the LEFT above the village, dusted mauve distant mountains, deeper teal cliffs edged with gold light. Bottom corners framing the image with delicate clusters of close-up golden oranges, green leaves, red maple foliage. Horizontal sunset peach and copper reflections on turquoise river water.
Preserve the first image's layout EXACTLY: top 20% clear sky. Central 50% MUST be empty luminous soft pale peach sky down to 68% of height with low hazy peach mountains below, providing a QUIET and open almost blank playing area. All detailed forms and dark colors are restricted to the leftmost and rightmost quarters. Straight horizontal waterline at exactly 84% height, a flat calm river across bottom 16%, clear center. No boats, figures or objects in the center. No text, logos, seals, borders, game objects, characters or interface. Illustration only.
```

#### 黄昏方幅

```text
Use case: game-art
Asset type: 1:1 SQUARE tablet edition. Carefully recompose the provided panoramic illustration as a SQUARE. Same terrain, colors and richly detailed Chinese watercolor and gouache technique, painted full-bleed. Only one scene.
Delicate soft pale peach rice paper sky, two tiny swallows on upper right of the mountains, small yellow sunset near x=17%, y=36% of canvas from top left, tiny orange terraces and white stone houses on left hillside and pavilion to far right. Reflected peach dusk on the blue jade river.
The entire upper 55% is quiet open sky with the few specific small edge details above. Keep the middle 62% of the image horizontally very open, with soft mist and distant mountains low below 69% of image height. Steep mountains hug only the outer edges below the halfway line. The waterline lies exactly 84% down from the top. The bottom 16% is open river. Two cropped clusters of ripe juicy yellow-orange navel oranges with green leaves and white flowers sit in the lowest two corners only, below y=78%, allowing space for a boat to be overlaid later. No interface, NO BOAT, no lettering, no stamp, no people, no text or decorative border. Avoid extraneous details. Preserve original illustrated paper texture. Square format.
```

#### 黄昏竖幅

```text
Use case: game-art
Asset type: mobile game painted background only, full portrait 9:19 format. Repaint the FIRST provided image with the landscape elements and palette of the SECOND sunset image. Keep the first image's portrait layout and waterline. Keep the same hand-illustrated Chinese ink and gouache rice-paper texture. The top 65% is quiet open luminous very pale peach and apricot sunset sky, light, warm with soft hazy horizontal cloud accents at the edges. The sun is a soft gold disk behind clouds at the far left edge about 30% down, a few tiny dark swallows on right. On the bottom third far left terraced orange trees, white-walled traditional houses with grey tile roofs tucked into the mountain set against pastel distant hills. Far right a tiny Chinese pavilion on teal cliffs with hints of fiery red maple leaves. Bottom 15% only is flat calm turquoise and copper water with horizontal bands of golden reflection, straight waterline at 85% height. Frame the outermost bottom corners with orange fruits and red maple leaves, entirely below the waterline. Preserve quiet light negative space in the entire center strip, no objects in the water, no boats. Absolutely NO letters, marks, calligraphy, frame, interface, game objects, people or watermark.
```

#### 月夜横幅

```text
Use case: game-art
Asset type: widescreen 16:9 Chinese ink & gouache picture book background for the third stage of a game. NO INTERFACE. Edit the provided painting to show a gorgeous magical festival night just past blue hour in the Yangtze gorges of Fengjie. Preserve the exact open composition, contours of the gorge, the hanging foreground clusters of oranges at two very bottom corners and Chinese illustration on rice-paper style.
Rich midnight teal and ultramarine blue sky, serene and mostly empty with only fine sprinkled stars in the outer quarters. A single luminous pale honey full moon behind thin clouds near the right side at x=82% y=32%. Icy turquoise edges along layered mist-blue mountain ridges, misty gauze. A multi-tiered traditional Chinese pagoda with glowing amber windows atop left cliff. Stone steps, lit houses under the cliffs on the right bank, clusters of tiny bright vermilion lanterns among midnight trees on the farthest right. Lush orange branches and blossoms in the two very lowest corners illuminated by a warm lantern glow. Beautiful gold flecked cyan glimmer reflections stretching down calm deep blue river. Magical and gentle, exceptionally fine wet brush detail.
Critical layout: broad quiet negative space — the whole central 52% is extremely clear rich blue unbroken sky with ONLY subtle rice paper texture down to 70% height; low hazy distant teal mountains below. All the contrast and bright/detailed objects including the moon remain in the outermost left and right quarters. Keep the horizontal waterline at 84% height and bottom 16% clear water with reflections. No objects anywhere in water or center. No boats, no characters, no frames, no text, no UI, no inscriptions or stamps.
```

#### 月夜方幅

```text
Use case: game-art
Asset type: 1:1 SQUARE tablet edition. Carefully recompose the provided panoramic illustration as a SQUARE. Same terrain, colors and richly detailed Chinese watercolor and gouache technique, painted full-bleed. Only one scene.
Deep saturated navy blue giving way to luminous peacock blue, with just a sprinkling of tiny stars on the sides. A small full apricot moon nestled in a few wisps of mist at x=83%, y=34% from top left. A tiny glowing pagoda and stairs at left, tiny window lights and vermilion lanterns in citrus hillside village at right. Golden reflections on a deep blue jade river.
The entire upper 55% is quiet open sky with the few specific small edge details above. Keep the middle 62% of the image horizontally very open, with soft mist and distant mountains low below 69% of image height. Steep mountains hug only the outer edges below the halfway line. The waterline lies exactly 84% down from the top. The bottom 16% is open river. Two cropped clusters of ripe juicy yellow-orange navel oranges with green leaves and white flowers sit in the lowest two corners only, below y=78%, allowing space for a boat to be overlaid later. No interface, NO BOAT, no lettering, no stamp, no people, no text or decorative border. Avoid extraneous details. Preserve original illustrated paper texture. Square format.
```

#### 月夜竖幅

```text
Use case: game-art
Asset: portrait 9:19 painting for mobile, no UI. Recompose the first painting of the Yangtze at NIGHT as a tall narrow portrait image, in the exact layout of the second reference. Preserve the ink-gouache rice paper style and the FIRST image's luminous blue night palette. Upper 66% of painting is unbroken quiet midnight marine-blue night sky with delicate paper texture and a few soft pinprick stars. In upper right near the very right edge at 32% of the height a small soft creamy glowing full moon behind a thin horizontal silk cloud. On the lower third only, far left an ornate tiny illuminated tiered pagoda on blue cliffs with mist, far right Chinese white hillside houses with glowing amber windows, cypress trees and tiny red lanterns among the slopes of the gorges, low layered hazy blue hills fading into mist in the center. Straight horizontal waterline 85% of the way down the canvas, deep blue water across bottom 15% with gold moonlight reflection ripples. The lowest corners, BELOW the waterline, are framed with fresh orange fruits, small white blossoms and dark leaves glowing in golden lantern light. Central strip must be calm empty sky and low pale misty blue mountains. No boat, no figures, no objects in water, absolutely NO titles, symbols, lettering, frame, stamps or game elements. Full bleed vertical painting.
```
