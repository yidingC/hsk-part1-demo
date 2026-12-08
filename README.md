# HSK Part 1｜Nancy 中文课堂

一节面向中文兴趣学习者的竖屏互动样课。Nancy 带领学习者完成生词跟读、语法板书与练习、课文听读和课后复盘。

## 体验样课

下载或克隆本仓库，用浏览器打开 [`part1/index.html`](part1/index.html)。无需安装依赖或联网。页面外的演示控件可以直接跳到指定环节或跳过当前口播。

- 跟读反馈为演示，不调用麦克风，也不进行真实发音评测。
- 学习进度保存在当前浏览器。老师画面和音频使用随仓库提供的演示素材。
- Lucide 图标许可见 [`LUCIDE-LICENSE.txt`](LUCIDE-LICENSE.txt)。

## 流程检查

如需运行自动化流程检查，请安装 Node.js 和 Chrome，在仓库根目录执行 `npm install --no-save playwright`，再运行 `node part1/check.cjs`。
