# HSK Part 1｜Nancy 中文课堂

一节面向中文兴趣学习者的竖屏互动样课。Nancy 带领学习者完成生词跟读、语法板书与练习、课文听读和课后复盘。

## 体验样课

用浏览器打开 [`index.html`](index.html)，点「HSK 中文学习」体验四问推荐。问卷答案不保存；只在本地记录上次选择的学法。选择学法后收尾，不进入选课或课堂。

问卷画布外的辅助工具可切换中文、English 和 Bahasa Indonesia。切换会保留当次答题状态；重置会清除问卷和学法选择，不会清除 Nancy 课堂进度。

也可直接打开 [`part1/index.html`](part1/index.html) 进入 Nancy 课堂。无需安装依赖或联网。桌面以 iPhone 14 的 390 × 844 竖屏尺寸预览，侧边演示控件可跳到指定环节或跳过当前口播。手机默认显示完整课堂；在课堂地址末尾添加 `?demo=1` 可显示演示控件。

- 跟读反馈为演示，不调用麦克风，也不进行真实发音评测。
- 学习进度保存在当前浏览器。老师画面和音频使用随仓库提供的演示素材。
- Lucide 图标许可见 [`LUCIDE-LICENSE.txt`](LUCIDE-LICENSE.txt)。

## 流程检查

如需运行自动化流程检查，请安装 Node.js 和 Chrome，在仓库根目录执行 `npm install --no-save playwright`，再运行 `node check-entry.cjs` 和 `node part1/check.cjs`。
