# 橙野 · 奉节脐橙

独立的 Next.js 应用。首页从夔门江面出发，沿着李白的诗进入峡谷，跟随杜甫的诗转向右岸橙园，最后聚焦一颗奉节脐橙。下滑或回滚可以控制镜头，左右轻扫与画卷箭头可跳转章节。点击诗句读全诗，在枝头风味一节点击脐橙本身或「切开看看」切换果肉示意图。右上角声波按钮控制环境音。首屏右上角直接跳到本页选购区，诗句下方的报价入口打开独立选购页。面向有购买意向的访客，优先分享独立选购页。

| 路径 | 用途 |
| --- | --- |
| `/` | 夔门、诗词、橙园、切果、滚动看装箱和选购 |
| `/#film`、`/shop#film` | 滚动查看「从果肉到装箱」，可直接跳到四个镜头，点「选一箱」回到当前页的选购区 |
| `/fengjie` | 白帝城与夔门，从十元纸币上的夔门读到四首唐诗、鱼复和夔州 |
| `/shop` | 独立选购，无需加载水墨长卷。支持四款商品预选，见下表 |
| `/guide` | 挑选与验收指南，`/guide#estimate` 可按人数分摊价格，输入净果重后估算个数、天数和净果单价 |
| `/season` | 奉节脐橙成熟期、供应期与品种说明 |
| `/game` | 一粒橙光，带一粒汁胞穿过五章，回到橙树枝头 |
| `/game/basket` | 一篓好橙，沿江弹球采橙，十二关共 36 星 |

当前四款均指向[同一条闲鱼商品](https://www.goofish.com/item?id=1112497288543)，从重庆奉节发货，全国包邮。按整箱毛重计价，包含纸箱和包装。链接参数仅控制网站预选，买家需要在闲鱼再次选择品种和斤数。网站未连接实时价格或库存。

| 规格 | 含箱毛重 | 箱价 | 选购链接 |
| --- | --- | --- | --- |
| 纽荷尔 | 10 斤 | 40 元 | `/shop?pack=small` |
| 纽荷尔 | 20 斤 | 80 元 | `/shop?pack=large` |
| 福本 | 10 斤 | 50 元 | `/shop?pack=fuben-small` |
| 福本 | 20 斤 | 100 元 | `/shop?pack=fuben-large` |

[大陆渠道发布手册](./docs/campaign/发布手册.md)收录与在售商品配套的文案。闲鱼三张原图在 `docs/campaign/goofish/`，网站分享图卡在 `public/cards/`。原预热视频使用旧的净果重算例，留档备查，不用于本批报价。

## 从果肉到装箱

首页诗句下方和商品相册左上角均可进入。向下滚动看果粒、切面、整果和装箱，向上滚动回看。也可以点底部的镜头名称跳转。网页用 vgpu 和 WebGPU 按滚动位置实时绘制，停稳后不再绘制。不支持 WebGPU 或开启省流量时显示四张分镜图。开启「减少动态效果」后只需点选镜头，不固定滚动区域。

[渲染和素材清单](./docs/film.md)记录了图片来源、许可、运动模型、网页材质制作和 16 秒独立高清版的导出方法。网页只读取 `public/film/` 下的本地材质和静态图，不加载视频。日常构建无需 FFmpeg 或显卡。果品和概念包装仅作示意。

## 一粒橙光

从首页「一粒橙光」或[本地游戏页](http://127.0.0.1:3018/game)进入。汁胞是橙肉里包着果汁的薄囊。这趟横版冒险里，你始终操控同一粒汁胞。它的细柄朝上，跑起来会像一绺头发向后飘。急停时须尖向前甩，带着果肉晃两下才站稳。从橙皮上出发，一路向右，回到橙树枝头就能通关。每章藏着一朵橙花，漏掉的花可以回头找。

| 动作 | 键盘 | 触屏与时机 |
| --- | --- | --- |
| 移动、跳跃 | 左右键或 A、D 移动，空格、↑ 或 W 跳跃 | 点前方移动，点下一块平台助跑起跳。空中再跳一次能二段跳，长按跳跃可滑翔或乘风上升 |
| 攀爬、蹬墙 | 向右贴住树干，按住跳跃 | 同时按方向和跳跃攀爬，松开跳跃再按一次蹬墙 |
| 借树干弹射 | 贴墙只按住向右，等叶尖亮起，松开右键的同时跳跃 | 细柄勾紧后，松开向右按钮并按跳跃，可直接弹向左上方的花铃 |
| 弹射、坠击、下潜 | 在地面按住 S 或 ↓，用左右键瞄准，松开弹射 | 按住果肉或须尖往后拉，松手沿叶尖弹出。空中按 S 坠击，能震开泉眼。水中按住 S 下潜，靠近气泡换气 |
| 借力、冲刺 | 按 E 或 Shift，按住可用方向键瞄准，松开借力 | 水珠连线亮起时再跳。按住叶片键拖动瞄准，也能借飞蛾或抛出的花灯起跳。附近没有目标时向前冲刺 |
| 反弹刺种 | 等刺种飞近，轻按 E | 轻点叶片键将刺种弹回。手动瞄准时，汁胞沿叶尖方向飞，刺种向反方向射出。只有弹回的刺种能打破花苞 |
| 发光、抛花灯 | 按 J 或 X 攻击飞蛾，蓄满力再松开抛出花灯 | 用星光键发光或蓄力。路上的金色小灯能补回一点生命 |

- 点章名、左上角的生命和橙花计数，或按 M 打开地图。[五章攻略](./docs/game-research.md#五章怎么走)列出主路和每章可尝试的技巧。可从已走过的章节出发，也可以点「放大看汁胞」，按住果肉轻捏，拖动翻看。拨动上方的须尖，整粒果肉会跟着歪过去，松手后回弹。键盘用 Shift 加左右键拨动。查看特写时游戏暂停。
- 按 Esc 或切出页面会暂停冒险。失足后从安全落脚点继续。「重新出发」清空橙花和机关进度，保留已解锁的章节。
- [五章地图](./app/game/ascent/path.ts)依次经过琥珀心室、紫藤根井、镜河水车、蒸泉裂谷和云上橙园。[物理模拟](./app/game/ascent/world.ts)每秒更新 120 次，显示时插值。[镜头](./app/game/ascent/camera.ts)根据地形和移动距离调整构图。
- 进度和声音设置保存在本机的 `chengye:ascent:solo:v1`。首次读取旧存档时沿用已解锁的章节和声音设置。禁用本地存储时，进度只保留在本页。首次操作后才加载原声，右上角可静音。

## 一篓好橙

从「一粒橙光」的暂停菜单或[本地弹球页](http://127.0.0.1:3018/game/basket)进入。点按熟橙，或按住拖动再松手，摘光所有熟橙过关。移出画板松手可取消。键盘用上下键换目标、左右键调整、Shift 加左右键微调，空格或回车发射，Esc 暂停。

- 同一球每多摘一颗，单颗得分增加 100 分。连摘三颗或更多会为下一球解锁整条金色预览线。末端亮星表示此时出手能被船篓接住，返还一球。
- 从青石借力，到橙片强弹、移动闸口和随风摆动的熟橙，每个反弹物每球只触发一次。剩余球数决定星级，过关时每个余球加 100 分。查看「玩法说明」可见本关星级要求。
- 已通关的各关最高分和最高星数分别写入本机的 `chengye:harvest:v1`。存储不可用时保留本轮进度。游戏无需登录，音效通过 Web Audio 在操作后播放。
- [关卡](./app/game/levels.ts)使用 600 × 760 的逻辑坐标，[预览和实投](./app/game/engine.ts)共用每秒 120 步的物理模拟。连摘时，收获的橙子会飞出画板进入计数器。

### 两款游戏的绘制与测试

两款游戏都需要支持 WebGPU 的浏览器并开启硬件加速。每款游戏只有一张画布，共用延迟加载的 [vgpu 渲染器](./app/game/gpu.ts)。素材载入失败可以重试。图形设备中断时，本局状态保留在页面内，点「重试」可继续。

首次进入时，嫩叶标出游戏的启动进度。图集下载占 72%，按实际接收的字节更新。其余进度随渲染模块载入、图集解码、设备就绪和着色器编译完成而推进。画面准备好就能操作，无需等待进度条淡出。背景插画、后续章节和首次操作后才播放的音乐不计入进度。

前景精灵和各级缩小贴图（mip）预先打包在两张图集里。冒险用 `public/game/ascent/atlas.webp`，弹球用 `public/game/basket.webp`。修改 [冒险前景原图](./scripts/game/art/)、弹球贴图或图集绘制代码后，手动运行一次 `pnpm --filter orange assets:game`，将生成的图集随改动一起提交。日常构建直接使用这两张图集。五章背景单独存放在 `public/game/ascent/`，依次为 `amber.webp`、`marrow.webp`、`cistern.webp`、`chimney.webp` 和 `terraces.webp`。

[玩法调研](./docs/game-research.md)解释关卡和动作的取舍。[美术和渲染说明](./docs/game-art.md)记录建模、光效和素材来源。

`test` 检查关卡、战斗、存档、单指操作和镜头。`test:nav` 在浏览器里检查触控、键盘、导航和中断恢复。改动着色器后，在支持 WebGPU 的环境中运行相应的检查。

```sh
pnpm --filter orange exec vgpu check app/game/fruit.wgsl --require-validation
pnpm --filter orange exec vgpu check app/game/sprites.wgsl --require-validation
pnpm --filter orange exec vgpu check app/game/water.wgsl --require-validation
pnpm --filter orange exec vgpu check app/game/aura.wgsl --require-validation
pnpm --filter orange exec vgpu check app/game/spray.wgsl --require-validation
```

## 开发与部署

在仓库根目录使用 Node.js 22 及以上版本和仓库锁定的 pnpm 版本。

```sh
pnpm install --frozen-lockfile
pnpm --filter orange dev
pnpm --filter orange lint
pnpm --filter orange type-check
pnpm --filter orange test
pnpm --filter orange test:nav
pnpm --filter orange build
pnpm --filter orange check:build
pnpm --filter orange start
```

开发端口为 3018。部署时选择 `apps/orange` 作为项目根目录，允许构建时读取工作区共享包。使用支持 Next.js 的平台或在 Node.js 服务器上运行 `build` 和 `start`。服务器默认监听 3000 端口，可用 `PORT` 覆盖。启用 HTTPS 以便使用 WebGPU。无需数据库。旧的 `out/` 目录不会随构建更新，请勿发布。

七个页面均在构建时预渲染。Cache Components 保留最近访问的页面状态，Partial Prefetching 让同一页面的链接共用预取内容。页内章节通过锚点滚动，无需预取。首次运行导航测试前执行 `pnpm --filter orange exec playwright install chromium`，详见[导航测试说明](./instant-nav.rig.md)。测试会覆盖本地构建。发布时不要设置 `ORANGE_NAV_TEST`，重新运行 `build` 和 `check:build`，检查通过后再上线。

预览文件 Fengjie.html 是独立的在售快照，无需开发服务器，不会随 build 更新。预览快照、推广素材压缩包和渠道清单不进 Git。

## 页面和交互

站点使用 Tailwind CSS v4。`postcss.config.mjs` 复用 `@repo/ui/postcss.config`，`app/globals.css` 引入工作区主题，定义纸色、字体、断点、共用控件和水墨遮罩。长卷和内容页的布局与交互状态写在 TSX 的工具类里。游戏用独立的 CSS Module 排布画板、计分卷轴和操作按钮。导航叠在首屏上，进入正文或选购区后随画面滚出。首页长卷内保留章节间的平滑滚动。

- `/fengjie` 支持横拖画面或小船，也可点「并排对照」、两个山名或用滑块方向键。实景来自 [Tan Wei Liang Byorn 在白帝城拍摄的瞿塘峡](https://commons.wikimedia.org/wiki/File:Qutang_Gorge_on_Changjiang.jpg)，按 [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) 使用，已缩放、转为 WebP 并按屏幕裁切。
- 首页入峡时，《早发白帝城》的后两句随红帆推进分行显现。镜头转向橙园时，杜甫笔下的枫林橘树接着入画。点诗句读全诗，可从弹窗直达下列画卷。
- `/fengjie#denggao` 随滚动逐联读《登高》。朱圈从飞鸟、落叶移向登台人和酒杯，秋江渐次着色，读到尾联落下「夔州」印。可拖动朱圈、点诗句或按「重读」回到首联。
- `/fengjie#baidi` 从《早发白帝城》的城楼移向轻舟，过峡后展开[江上长卷](./docs/poetry-river-prompt.md)。`#kuizhou` 与 `#zhuzhi` 可定位到杜甫、刘禹锡的两首绝句。上滑可沿原路重读。
- 《登高》和《早发白帝城》标题旁的「创作背景」可查看完整画面、原诗、写作背景和资料出处。禁用脚本时用原生折叠栏展开。详见[两幅诗画的史料与生成记录](./docs/poems-in-context.md)。
- 两段画卷沿用页面原生滚动。停驻时点按诗句或地名会同步到对应阅读位置，键盘选择直接定位，切换横竖屏时保留阅读进度。开启「减少动态效果」或内容高于屏幕时取消停驻，保留手动选择。禁用脚本时顺序显示四首诗和全部注解。
- [十元背面](./docs/ten-yuan.webp)取自[《中国人民银行文告》第 7 页](https://wuhan.pbc.gov.cn/chubanwu/114566/114579/4356048/4356262/2021100915341668702.pdf#page=7)的 2019 年版背面图，保留 1654 × 827 像素，转为 WebP。开发预览可点按纸币放大，竖屏可横滑或查看全图。原图没有添加水印。
- 公开使用前核对[《人民币图样使用管理办法》](https://www.pbc.gov.cn/zhengwugongkai/attachDir/2025/11/2025111914480152976.pdf)和获批范围。生产构建默认展示水墨与实景，链接到文告，纸币图片路由返回 404。取得相应许可后，按下表配置公开署名并重新构建。页面在纸币中部独立渲染「图样」标识，原文件保持不变。不要把开发预览当作公开站点。

## 画卷调试

![夔门、橙园与主果的镜头构图示意，不含网页文字与实时雾效](./docs/Kuimen.webp)

- `app/use-journey.ts` 读取页面滚动距离，按 0、1、2 三个锚点定位章节。修改章节间距时调整 `app/journey.tsx` 的 `--chapter`。
- `app/fengjie/use-reading.ts` 用画卷顶部和可滚动距离计算当前读到的诗句，`app/fengjie/verse.ts` 根据该位置计算朱圈、画面和帆船的坐标。调整每联阅读距离时修改 `app/globals.css` 中的 `--beat`。在桌面和手机上检查正反向滚动、点选后继续滚动及带锚点进入。
- `app/camera.ts` 按透视投影计算松枝、近崖、远峰的推进速度，依次控制向右岸转向、果实移入和背景失焦。果实与点击区共享同一组坐标。重新构图后运行 `pnpm --filter orange test:camera`。
- `app/ink.ts` 采样夔门和橙园两张底图，按江面透视生成波纹与反光，用远近两层江雾和墨迹转场连接两岸。前景松枝与脐橙独立绘制，主果合焦时仅虚化橙园。首屏横幅和竖幅按屏幕方向加载。启用减少动态效果时，以章节切换替代连续动画。
- 上线前在桌面和手机检查三个锚点、反向滚动、切果、读诗和选购。开启与关闭硬件加速各检查一次，并确认横竖屏切换后标题与主果不重叠。

## 上架与搜索收录

[百度与必应中国自然搜索](./docs/search.md)记录关键词分工、上线前结果、验证字段、IndexNow 增量通知和复查方法。

Vercel 项目 `orange` 连接 `ban12-project/ban12-site`，根目录为 `apps/orange`。使用 Next.js 预设，允许读取根目录外的工作区包，开启跳过未受影响项目。影响本站的提交推送到 `main` 后自动部署到 [orange.ban12.com](https://orange.ban12.com)，其他分支生成预览。

仅在 Production 设置 `NEXT_PUBLIC_SITE_URL=https://orange.ban12.com`。本地与预览环境保持留空。

选购区「看产区实拍」指向 `/season#photos`，由读者自行打开原报道。报道中的果园和果实用于了解产区，不能用来证明在售批次的品相或来源。商用授权未确认前不把原图放进商品相册、分享图或推广包。

环境变量在构建时读取。可在部署平台配置，或写入本目录的 .env.local。更改后重新构建。

| 变量 | 含义 |
| --- | --- |
| NEXT_PUBLIC_SITE_URL | 正式站点的完整 HTTPS 根地址。留空时预览页禁止收录，填写后生成规范链接、分享信息和站点地图 |
| NEXT_PUBLIC_BAIDU_SITE_VERIFICATION | 可选，百度站点验证标签的公开 content 值，仅正式首页使用 |
| NEXT_PUBLIC_BING_SITE_VERIFICATION | 可选，必应 msvalidate.01 标签的公开 content 值，仅正式首页使用 |
| INDEXNOW_KEY | 可选，生产构建和提交进程使用的 IndexNow 专用值，需提前注入进程环境，详见搜索说明 |
| NEXT_PUBLIC_GOOFISH_SMALL | 两个品种的 10 斤装商品 ID，未设置时使用已核实的商品，显式空字符串关闭 |
| NEXT_PUBLIC_GOOFISH_LARGE | 两个品种的 20 斤装商品 ID，未设置时使用已核实的商品，显式空字符串关闭 |
| NEXT_PUBLIC_UMAMI_SRC | 可选的 Umami 统计脚本 URL |
| NEXT_PUBLIC_UMAMI_ID | 与统计脚本配套的网站 ID |
| NEXT_PUBLIC_RMB_CREDIT | 仅在已获许可且适用时填写完整公开署名，包含被许可人名称、许可批准文件号和产品制作单位名称。此变量不会申请或核验许可 |

### 改价、换批和下架

正式构建的首页用 WebSite 标注站名，选购页用 ProductGroup 关联可跳转的规格。规格链接共用 /shop 规范地址，只有已核价的规格才输出 Offer。产季、白帝城与夔门、选购和指南分别使用月历、诗画、价格和分箱图卡。两款游戏各自使用开场实机画面。替换或关闭任一箱重后，首页隐藏起价，选购和指南的分享封面回退到通用水墨图。运行 `check:build` 可核对各页标题、描述、分享图片，以及结构化报价和页面价格是否一致。

1. `app/catalog.ts` 中的公开商品 ID 和单价决定选购区报价。变价时核对选橙指南、页面描述、自动化测试、图卡及发布手册。换实拍时同步更新对应图片说明。包装未单独称重前，不从整箱毛重推算果数。
2. 如用新商品替换某一箱重，只填写已核对的闲鱼数字 ID。新 ID 不沿用旧价和包邮说明。只要有一档替换或关闭，整套在售图卡就会隐藏。确认新商品内容后再更新代码和素材。
3. 全部停售时把两个变量都显式设为 `""` 并重新构建。删除变量会恢复默认商品。临时验证可在仓库根目录运行 `NEXT_PUBLIC_GOOFISH_SMALL='' NEXT_PUBLIC_GOOFISH_LARGE='' pnpm --filter orange build`。单品种库存仍以闲鱼为准，网站不收款、不记录订单。
4. 配置 HTTPS 正式根域名后重新构建。不设置域名时，网页禁止收录，分享仅使用已核实的闲鱼链接。价格表和分量图的可选二维码直达闲鱼。其余图卡有域名时回到站内，无域名时也可直达闲鱼。所有二维码均在本地生成。
5. 运行 `pnpm --filter orange campaign`，它会校验构建产物，再写入 `apps/orange/campaign-output/baidu.txt` 和 `channels.tsv`。前者是七个规范网址，后者是八条推广链接。没有正式域名时不生成，命令不联网、不自动提交。更改配置后重新构建并重新生成，勿使用上一次输出。
6. 核对线上 `/robots.txt`、`/sitemap.xml`、页面规范链接及分享封面。按[百度站点验证](https://ziyuan.baidu.com/college/articleinfo?id=1485)指引选文件验证时，将平台下载的验证文件按原名称放进本应用 `public/` 后重建。完成验证再到[普通收录](https://ziyuan.baidu.com/linksubmit/index)提交。是否收录和排名由搜索平台决定。
7. 先在手机、微信内置浏览器和电脑上逐一验证商品链接、商品码、图卡码与规格归属。脚本只能核验地址格式和静态输出，无法证明卖家身份、库存或 App 唤起效果。页面加载依赖本地字体与资源，默认没有第三方统计请求。公网访问速度需使用实际站点从目标地区验证。

### 渠道与复盘

可选配置两个 Umami 变量，先确认脚本在目标地区可用并做好统计披露。脚本不可用不阻断购买。分享推广链接请用 `utm_source`，内链仅传递 `app/catalog.ts` 中已知渠道。未指定已知渠道时，百度与必应来源域只写入点击事件，站内链接不附加搜索参数。商品链接只带商品 ID。不要在推广链接里写电话、地址或账号。

| 事件 | 用途 |
| --- | --- |
| shop_intro、shop_header、shop_taste、how_to_buy | 区分首屏报价、页头、切果章节和购买说明入口 |
| film_intro、film_gallery、film_chapter、shop_film | 从首页或相册进入、点击镜头名称、前往选购区 |
| season_compare、shop_return | 从产季正文看箱价、从购买说明回到规格区 |
| orchard_photos | 从商品相册查看产区实拍出处 |
| estimate_shop、guide_shop、season_shop、fengjie_shop | 从内容页到选购页 |
| pack_select、enquiry_copy | 选择品种和规格、复制对应的提问 |
| cards_open、card_save、page_copy、page_share | 图卡、链接和系统分享的操作意向 |
| goofish、item_copy、item_qr | 闲鱼出站、复制链接、展开或收起二维码 |

出站点击、扫码入口点击和分享意向不能当作订单。实际咨询、付款和售后请在闲鱼核对。二维码可能跨设备，无法由本站精确归因。

## 内容和视觉参考

- [网页字体及授权](./app/fonts/README.md)记录了题诗、引句和标题的字体来源。调整文案时注意检查子集是否覆盖新增汉字。

- [奉节县人民政府](https://www.cqfj.gov.cn/zjfj/jjfz/202410/t20241011_13698027.html)列出产区成熟时间。[重庆市地方志办公室](https://dfz.cq.gov.cn/zqlswh/ntcp/202311/t20231102_12510864.html)记录品种与单果 180–250 克的参考范围。
- [橙枝素材生成记录](./docs/branch-prompt.md)。图卡排版沿用站内书法标题与水墨画，旧预热视频由长卷镜头和 WGSL 渲染，配合原创合成音色。

- [奉节县人民政府的诗词文化介绍](https://www.cqfj.gov.cn/zjfj/fjwl/btwh/202410/t20241016_13711895.html)与[重庆历史名人馆的《夔州歌十绝句》](https://cqlsmrw.szkjchina.com/home/mjmz/info/id/1406/catId/16.html)用于核对诗人与地名。
- [重庆市农业农村委员会的产季说明](https://nyncw.cq.gov.cn/zwxx_161/qxlb/202605/t20260528_15712482.html)描述产区整体供应期。单个商家的供货时间取决于当季批次。
- Awwwards 案例 [Lusion v3](https://www.awwwards.com/sites/lusion-v3) 和 [The Goonies](https://www.awwwards.com/sites/the-goonies) 用于参考滚动叙事和画面交互。
- 画卷里的红帆串联夔门和地名沿革，灵感来自 Awwwards 的 [Atlas of Uzbekistan](https://www.awwwards.com/sites/atlas-of-uzbekistan)。秋江图逐联着色的交互参考了 The FWA 的 [Unhued](https://thefwa.com/w/unhued)。
- [glsl-studies](https://github.com/gokayfem/glsl-studies) 的水彩边缘和涟漪主题提供视觉参考。app/ink.ts 使用独立编写的 WGSL 着色器处理纸面纹理过渡、雾气与波纹。WebGPU 不可用时显示 CSS 画卷。用户开启减少动态效果时跳过 GPU 初始化。
