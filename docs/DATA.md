# 基础饭库与图片来源

## 菜品数据

来源：[Jiayu-zheng1/EveryDay_Food](https://github.com/Jiayu-zheng1/EveryDay_Food)。固定提交 `c207385590c1977ac878dd449cfef5a86fad76ce`，原始文件 `public/data/meals.json`，MIT 授权。

原始 1500 条。排除 58 条食疗分类，按标准化菜名去重 14 条，得到 1428 道；所有保留条目均包含正数每份热量、参考分量和食材列表。没有执行来自上游的任何代码，只读取 JSON 数据。

导入脚本是 `scripts/build-catalog.mjs`，输出 `miniprogram/data/catalog.js`，通过 `module.exports` 导出数据，兼容微信小程序的 JS 模块加载。原始快照、来源提交、许可证和逐条排除原因在 `data-sources/` 中，可离线复现整理结果。网页预览加载同一 JS 模块，不再额外注入 JSON 数据。

## 分类与筛选标签

按日常选菜方式划分 12 类，保留上游的地区菜系。分类规则根据菜名、食材和原分类整理；细分类仍可继续人工复核。

偏好标签根据参考食材和口味生成。排除肉类时识别肉、内脏、肉汤、猪油等；海鲜标签同时考虑鱼虾和鱼露、蚝油等配料。标签用于日常选菜，不保证实际烹饪中完全不含某项食材。自建菜品的标签由用户设置。

## 热量口径

- 每份热量与克数来自上游的食谱参考值，全部按估算处理，不宣称经过实验室或商家实测。
- 每 100g 热量 = 每份千卡 ÷ 参考克数 × 100，取整数。
- UI 同时展示每份值与分量，详情说明单菜不含额外搭配的主食或饮料。
- 油量、配料和做法变化会影响实际热量。
- 自建菜品的热量和克数可选；缺失值保持为空，不按分类套用统一热量。
- 未导入上游的减脂、食疗等健康功效介绍，不把食谱分类当作个性化营养建议。

## 图片

当前为 250 道菜配有成品照片：107 张来自 HowToCook，11 张来自 Wikimedia Commons，132 张来自公开菜谱页面。按简繁转换后的菜名匹配菜谱标题，再人工核对照片；制作过程、原料、包装、空画面、截图及不对应的菜不会加入。

- `data-sources/photos.json`：当前使用的图片、菜名映射、作者及来源页面。
- `data-sources/photo-review.json`、`web-photo-review.json`：人工核对结果。
- `data-sources/photo-size-report.json`：方图尺寸、JPEG 质量及文件体积。
- `data-sources/photo-candidates*.json`：候选快照；候选不会直接成为正式配图。

照片裁成正方形，按小程序资源预算压缩；列表显示约 52px 的方形缩略图。当前 250 张 JPEG 合计约 0.5MB，清理未引用素材后整套原生源文件约 1.48MB。照片全部本地引用，没有运行时热链；图片总量仍超过开发者工具的 200KB 优化建议，迁移至 CDN 可作为后续优化。

没有匹配照片的菜使用中性占位并显示「暂无照片」。旧版分类插画已移出小程序代码包，历史记录加载时会迁移为对应照片或中性占位。有实拍的基础菜优先显示。

公开网页图片保留其原始来源，不宣称已取得统一的开放许可。Commons 照片按各文件记录的许可保留作者、原文件页和裁切说明；HowToCook 保留固定提交与来源。菜品详情提供图片来源信息。

已选照片可用 `node scripts/fetch-photos.mjs` 重建原图缓存，再用 `python scripts/prepare-photos.py` 生成方图。新增候选可用 `node scripts/collect-web-recipe-photos.mjs` 采集、`python scripts/review-photo-sheet.py web` 生成核对图，完成核对后更新正式映射；不要把搜索结果第一张自动当作对应菜品。

## 个人数据版本

继续使用存储键 `schrodingers-meal-v1`，内部结构升级为 `version: 2`。`selectedIds` 单独维护个人选择；`customMeals` 保存自建定义，允许移出后重新加入；`history` 保存每餐快照。

加载旧版本时迁移可见预设、自建菜、隐藏项、偏好与历史。同名预设映射到新库，找不到同名的旧预设转为个人菜品保留，不虚构缺失热量。明确保存的空选择不会被误认为首次使用。

## 授权

完整许可证与说明见 [THIRD_PARTY_NOTICES.md](../THIRD_PARTY_NOTICES.md)。MIT 原文随 `catalog.js` 打包，并显示于小程序的数据说明页。重新处理照片需要 Python Pillow；运行小程序无需这些开发依赖。
