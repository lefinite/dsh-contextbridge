# ContextBridge 网页标注

<img src="./icons/icon128.png" width="64" alt="ContextBridge">

在 DeepSeek Harness 桌面版的内置浏览器中连续标注网页元素。备注、网页地址、CSS 选择器、HTML 片段和关键样式会作为卡片加入当前会话草稿。

## 安装

完全退出 DeepSeek Harness 桌面版，从终端安装，再打开桌面版。

```sh
dsh plugin --profile desktop add github:lefinite/dsh-contextbridge#v0.3.3
```

macOS 如尚未安装 `dsh` 命令，可以用 `"/Applications/DeepSeek Harness.app/Contents/Resources/runtime/cli/bin/dsh"` 代替。

## 使用

1. 在当前会话的内置浏览器中打开 HTTP(S) 网页。
2. 点击地址栏旁的准星，或按 **Ctrl + Shift + B** 开启标注模式。
3. 点选元素，写下备注，按 **Enter** 生成卡片。可以接着标注其他元素。
4. 在输入框中补充消息，再手动发送。点击卡片上的关闭按钮可移除单条标注。

**Esc** 关闭标注框，再按一次退出标注模式。**Shift + Enter** 在标注框中换行。要改键，在「设置 → 通用 → 快捷键」搜索「切换网页标注」。

已在 DeepSeek Harness 0.2.2-rc.5 桌面版测试。选择范围是内置浏览器网页的主文档。

## DSH 发现页

在「插件」中启用「自定义插件索引」，打开「发现 → 添加索引源」，填入以下地址。

```text
https://raw.githubusercontent.com/lefinite/dsh-contextbridge/main/market/index.json
```

## English

ContextBridge is a DeepSeek Harness Desktop plugin. Pick elements in the built-in browser and add notes with CSS selectors, HTML excerpts, and computed styles as removable draft cards. Install with the command above. Press **Ctrl + Shift + B** to toggle annotation mode, or search for **ContextBridge** in **Settings → General → Keyboard shortcuts** to change the binding.

## 开发

运行 `npm run build` 更新 `dist/client.js`，运行 `npm pack` 生成可安装的包。提交构建产物后，GitHub 安装可直接使用该产物。

[MIT License](./LICENSE)
