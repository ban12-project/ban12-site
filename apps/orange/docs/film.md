# 橙野 · 从果肉到装箱

首页的 `/#film` 和选购页的 `/shop#film` 使用滚动驱动的 WebGPU 画布。向下滚动推进镜头，向上滚动原路返回。底部的四个名称可跳到对应的代表画面。「选一箱」保留当前页已选规格。独立高清版为 16 秒、每秒 30 帧的静音视频，含品牌、字幕和示意说明。

通用柑橘照片只用于光影和材质。镜头中的橙子、箱内排列、叶片和外箱图案均为创意渲染，不能据此判断实际品种、果数、批次外观、包装或发货方式。对外使用请保留「果品与包装为渲染示意，非本批实拍」。

## 网页体验

- [滚动控制](../app/film/use-scroll-scene.ts)把固定画面的可滚动距离映射到下面的 0–16 秒时间轴。滚轮、触摸、键盘和按钮都改变同一个滚动位置。镜头可以停在任意时刻，旋转屏幕会保留当前进度。网页没有自动播放计时器、视频文件或逐帧图片序列。
- [浏览器渲染](../app/film/browser.ts)在靠近展示区时加载 vgpu 和本地材质。滚动期间降低光圈采样和像素预算，停稳后再绘制清晰的一帧。着色器在构建阶段通过 `@vgpu/wgsl` 的 Turbopack 规则准备好。请使用 HTTPS 或 localhost 测试，在浏览器的元素面板查看 `#film` 的 `data-renderer`。首帧绘制成功后该值为 `webgpu`。
- 无可用适配器、设备丢失、材质加载失败或开启省流量时，`data-renderer` 为 `stills`，每章用一张静态图。开启「减少动态效果」时取消固定滚动，访客点选镜头。禁用 JavaScript 时保留首张图和选购链接。
- [分镜表](../app/film-shots.ts)中的 `start` 控制字幕切换，`still` 决定按钮落点及静态图取样时刻，`description` 提供画面描述。

## 分镜与渲染

| 时间（秒） | 画面 | 实现 |
| --- | --- | --- |
| 0–4 | 一粒果肉 | 微距掠过汁胞，用切面照片采样起伏、径向胞壁和透射高光，浅景深跟随焦点移动 |
| 4–7.5 | 一瓣酸甜 | 镜头拉远，汁液从旋转的切面拉出、断开。另一半橙子从后方转出，两半在 6.59 秒沿切口合拢 |
| 7.5–11.6 | 一颗脐橙 | 光线掠过油胞，露出果蒂和叶脉。果子转动时叶尖随之向下，镜头拉远跟拍落箱 |
| 11.6–16 | 一箱橙香 | 拉远俯看落箱，果实错时落下并轻微回弹，镜头移到印有「奉节脐橙」的一侧停住 |

参考 [GLSL Studies](https://github.com/gokayfem/glsl-studies) 的[血橙汁胞](https://github.com/gokayfem/glsl-studies/blob/main/food/lib/13_blood_orange_juice_vesicles.glsl)、[柑橘材质](https://github.com/gokayfem/glsl-studies/blob/main/materials/animated/05_citrus.glsl)、[液滴](https://github.com/gokayfem/glsl-studies/blob/main/liquids/lib/05_pinned_drop_slipping_down_a_surface.glsl)和[瓦楞纸剖面](https://github.com/gokayfem/glsl-studies/blob/main/print/lib/02_corrugated_cardboard_cutaway.glsl)研究。网页与独立版共用自行编写的 WGSL。未使用参考项目的预览图或视频。

- [运动模型](../app/film/motion.ts)给出果肉、切口和果皮共用的旋转坐标系。两半从不同深度靠近，切面相贴时坐标轴重合。果皮的材质坐标在转场前后保持连续。
- 五处汁液沿切面向外滑。液滴离开时继承旋转和滑动的速度，用重力和按半径变化的线性阻力计算后续轨迹。小滴先拉长成细丝，再收回近似球形。每滴的长短轴按等体积变化。参考半径 39 毫米和 11 倍慢动作都是创作参数，未测量实物，也未求解完整流体方程。
- [渲染管线](../app/film/pipeline.ts)在网页和离线导出时都运行两遍绘制。[场景着色器](../app/film/citrus.wgsl)追踪切面、果皮、椭球液滴、叶片、果实和纸箱的交点，按前后顺序遮挡，输出浮点颜色和弥散圆半径。[镜头着色器](../app/film/lens.wgsl)按焦距采样光圈，在景深突变处柔化轮廓，压缩高光并收暗四角。切面与整果共用果园的虚化曲线。10.1 秒起桌面逐渐显现，焦距效果也随画面过渡。
- [纸箱图案](../scripts/film/carton.png)是箱面印刷蒙版。红、绿、蓝通道分别控制日轮与印章、山形和文字。印刷设计沿用橙野品牌，中文字采用[站内授权字体](../app/fonts/README.md)。

### 橙皮、光照与果蒂

[橙皮预处理](../scripts/film/rind.ts)按原始分辨率读取 [Olga Lazurenko 的照片](https://www.pexels.com/photo/fresh-organic-oranges-with-vibrant-leaves-29586322/)，从前景橙子提取两份数据。

- `peel.webp` 保留左上方的亮斑、暗侧的红橙色和下方反光的渐变。用相邻果面估算枝叶遮挡的区域。着色器根据表面法线与观察方向分别取样底色和反光。一张照片只能近似估计光场，背面的光照没有实测依据。
- `pores.webp` 从同一颗果子的局部去除大范围明暗变化，提取油胞的细微起伏和两个方向的坡度。纹理随果实旋转，反光随视角变化。油胞主要改变反光，底色只保留少量深浅变化，以免背光处显出成片褐斑。切面外皮、整果和箱中果实共用这套材质。[计算着色器](../app/film/pores.wgsl)在初始化时为这张图生成五级缩小纹理，减轻拉远时细密亮点的闪烁。

果蒂沿果轴嵌入凹窝。凹窝与枝梗根部共用深度参数，五片萼片、枝梗、叶柄和弯曲叶面都在果实自身的坐标系中定位。叶脉与枝皮共用一张材质图。调节果形、叶片或相机后，可用[滚动测试](../tests/film.spec.ts)核对 9.35、10.55 和 11.5 秒的叶片朝向及回滚后的画面。

## 网上素材

以下四张照片采用 [Pexels 许可](https://www.pexels.com/license/)。只在制作时下载原图，网页使用本地副本。

| 本地文件 | 用途 | 原件和作者 |
| --- | --- | --- |
| `36346389.jpg` | 切面和汁胞 | [Mario Spencer · Close-up of Fresh Orange Halves on Table](https://www.pexels.com/photo/close-up-of-fresh-orange-halves-on-table-36346389/) |
| `29586322.jpg` | 橙皮油胞、光照和枝皮 | [Olga Lazurenko · Fresh Organic Oranges with Vibrant Leaves](https://www.pexels.com/photo/fresh-organic-oranges-with-vibrant-leaves-29586322/) |
| `11502755.jpg` | 背景虚化的果树 | [Diogo Cacito · Orange Fruit on Green Leaves](https://www.pexels.com/photo/orange-fruit-on-green-leaves-11502755/) |
| `5869661.jpg` | 柑橘叶面和叶脉 | [Nikita Belokhonov · Fresh Mandarins with Leaves in Light Place](https://www.pexels.com/photo/fresh-mandarins-with-leaves-in-light-place-5869661/) |

果蒂与枝梗的形态还参考了 [Fatma Azizah 的柑橘近照](https://www.pexels.com/photo/close-up-shot-of-a-fresh-orange-fruit-on-orange-background-13517417/)。制作时无需下载这张照片。

以下两份材质使用 CC0 许可。

| 本地文件 | 用途 | 原件和许可 |
| --- | --- | --- |
| `paper.jpg` | 纸板纤维 | [ambientCG · Cardboard 002](https://ambientcg.com/view?id=Cardboard002) · [许可](https://docs.ambientcg.com/license/) |
| `wood.jpg` | 桌面木纹 | [Poly Haven · Weathered Brown Planks](https://polyhaven.com/a/weathered_brown_planks) · [许可](https://polyhaven.com/license) |

## 重新制作

以下命令在仓库根目录执行。日常构建不会运行这些脚本。重新制作需要项目依赖、Node.js 22.6 或以上、可运行 vgpu Node 适配器的 GPU，以及含 libx264 和 libwebp 编码器的 FFmpeg。导出独立版时还需要 Playwright 的 Chromium。未安装浏览器时用 `pnpm --filter orange exec playwright install chromium`。

先在临时目录准备原件。替换照片或改变分辨率时，需同时核对 `rind.ts`、`materials.ts` 和 `citrus.wgsl` 中的裁切位置与采样坐标。

```sh
dir=$(mktemp -d)
for id in 36346389 29586322 11502755 5869661; do
  curl -fLsS --retry 2 "https://images.pexels.com/photos/$id/pexels-photo-$id.jpeg" -o "$dir/$id.jpg"
done
curl -fLsS --retry 2 'https://ambientcg.com/get?file=Cardboard002_1K-JPG.zip' -o "$dir/paper.zip"
unzip -p "$dir/paper.zip" Cardboard002_1K-JPG_Color.jpg > "$dir/paper.jpg"
curl -fLsS --retry 2 'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/weathered_brown_planks/weathered_brown_planks_diff_1k.jpg' -o "$dir/wood.jpg"
```

检查着色器，先输出单帧看构图。最后的数字表示秒数，可以按需修改。

```sh
pnpm --filter orange exec vgpu doctor
pnpm --filter orange exec vgpu check app/film/citrus.wgsl --require-validation
pnpm --filter orange exec vgpu check app/film/pores.wgsl --require-validation
pnpm --filter orange exec vgpu check app/film/lens.wgsl --require-validation
pnpm --filter orange render:film "$dir" wide "$dir/stills" 0.9 5.53 9.35 14.7
pnpm --filter orange render:film "$dir" tall "$dir/stills" 0.9 5.53 9.35 14.7
```

### 网页材质和静态图

`assets:film` 根据[尺寸清单](../scripts/film/materials.ts)压缩八张材质，直接渲染横竖屏各四张静态图。可以单独执行，不依赖视频母片。只改运动或相机时，网页重新构建就会应用修改，分镜图也需同步更新。

```sh
pnpm --filter orange assets:film "$dir" "$dir/web"
cp -R "$dir/web/." apps/orange/public/film/
```

### 独立视频

`render:film` 不传单帧时间时渲染母片。快速转动的镜头每帧对五个相邻时刻采样。独立版在母片上叠加字幕，写入应用内已忽略的 `campaign-output/citrus-film/`。这些命令不会上传或发布文件。

```sh
for layout in wide tall; do
  pnpm --filter orange render:film "$dir" "$layout" "$dir/masters"
  pnpm --filter orange export:film "$dir/masters" "$layout" campaign-output/citrus-film
done
```

| 版式 | 母片 | 带字幕成片 |
| --- | --- | --- |
| 横版 | `wide.mp4` 1920 × 1200 | `fengjie-wide.mp4` 1920 × 1080 |
| 竖版 | `tall.mp4` 1080 × 1920 | `fengjie-tall.mp4` 1080 × 1920 |

### 验证

```sh
pnpm --filter orange lint
pnpm --filter orange type-check
pnpm --filter orange test
pnpm --filter orange test:nav --workers=2
pnpm --filter orange build
pnpm --filter orange check:build
```
