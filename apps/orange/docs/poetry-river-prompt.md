# 三首诗的江上长卷

内置 ImageGen 以[橘园图](../public/grove.webp)为笔墨与纸色参考，绘制[江上长卷](../public/poetry-river.webp)。画面为诗意想象，白帝城、夔州橘园和白盐山随阅读次序入画，不表示它们实际的方位与距离。

保留生成画幅的 2172 × 724 像素并转换为 WebP。江面留空，前景船帆由 `app/fengjie/boat.tsx` 独立绘制。滚动时只移动观察窗口与帆船，画面保持原有比例。

## 生成提示词

Use case: illustration-story
Using the provided orange grove painting ONLY as a style and brushwork reference, paint a new, extremely wide panoramic Chinese river handscroll for the poems of Fengjie in the Three Gorges. Landscape image, maximum horizontal 3:1 aspect ratio, ideally 3000 by 1000 or wider, edge-to-edge art, no matting. This is a single uninterrupted, spatially continuous painting that we will pan across, three distinct stretches of the same landscape melting into one another without divisions.

CRITICAL composition: elevated viewpoint looking across the Yangtze at one continuous FAR shore. The river flows SIDEWAYS across the image from the left edge to the right edge, NOT away into a vanishing point. The entire BOTTOM QUARTER from edge to edge MUST be empty, unbroken jade-green water with subtle horizontal ink ripples and reflected mountain shadows, a clear sailing lane for a separate animated boat. NO boats painted in the image, no foreground frame, no rocks at the lower edge.
Left third: sunrise over Baidicheng, a tiny ancient Chinese fortified city with grey tiled upturned roofs, a gatehouse and white stone ramparts atop a steep, cloud-wreathed hill, silhouette distinct just 15% across. Above it a little vermilion morning sun amid streaks of pink gold dawn cloud. Then serried pale mountain ridges with a fantastic white misty gap.
Middle third: dramatic sheer warm grey limestone gorge walls rising very high, at their foot a terraced riverside orange orchard mixed with cinnabar red maple trees, oranges tiny glowing bright dots, white plaster houses and stepped covered walkways woven between green slopes. Vibrant mineral color concentrates here.
Right third: graceful white sheer cliff across jade spring water, spring willows and a few flowering peach trees rising just above the waterline on the right shore at 85% across. A small but readable group of three Tang dynasty villagers in plain cream and blue robes with a red sash, singing to each other at an ancient landing under the trees a little above the water, their gestures lively.
Make the differing seasons flow like successive passages in a traditional painted handscroll. Fine, sensitive dry black brush line, soft washes of ink and mineral pigment on luminous lightly mottled warm ivory xuan paper, crisp expressive calligraphic details in near trees, quiet pale mountain silhouettes breaking through clouds in the distance. Leave breathing room in the sky. Restrained, sophisticated, narrative, artisanal. No writing, no seals, no calligraphy characters, no logos, no interface, no borders, no separate panels, no modern items.
