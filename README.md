# Morz drawio 插件

渲染 ` ```drawio ` 代码块。在 fence 内直接粘贴 drawio XML（`<mxfile>` 或
`<mxGraphModel>`），由 drawio 官方 GraphViewer（viewer.diagrams.net，Apache-2.0）
渲染成 SVG——与 typora_plugin / Obsidian 插件同一轮子。

- **只读展示**，带缩放 / 全屏工具栏；编辑请在 drawio 应用改 XML 后贴回。
- **XML 内联即可离线**：viewer 脚本缓存后，断网也能渲染已有图。
- 导出（HTML/PDF/DOCX）取静态 SVG，无交互控件。

## 用法

在笔记里写一个 `drawio` 代码块，内容放 drawio 的 XML。**最简单的来源**：在
[app.diagrams.net](https://app.diagrams.net) 画好图 → 菜单「文件 → 导出为 → XML」
（或 `Extras → Edit Diagram`）→ 把 XML 整段贴进代码块。

````markdown
```drawio
<mxfile host="app.diagrams.net">
  <diagram id="d1" name="流程">
    <mxGraphModel dx="800" dy="400" page="1" pageWidth="600" pageHeight="240">
      <root>
        <mxCell id="0"/>
        <mxCell id="1" parent="0"/>
        <mxCell id="2" value="客户端" style="rounded=1;whiteSpace=wrap;html=1;fillColor=#dae8fc;strokeColor=#6c8ebf;" vertex="1" parent="1">
          <mxGeometry x="40" y="60" width="140" height="60" as="geometry"/>
        </mxCell>
        <mxCell id="3" value="服务端" style="rounded=1;whiteSpace=wrap;html=1;fillColor=#d5e8d4;strokeColor=#82b366;" vertex="1" parent="1">
          <mxGeometry x="360" y="60" width="140" height="60" as="geometry"/>
        </mxCell>
        <mxCell id="4" value="HTTPS" style="edgeStyle=orthogonalEdgeStyle;html=1;" edge="1" parent="1" source="2" target="3">
          <mxGeometry relative="1" as="geometry"/>
        </mxCell>
      </root>
    </mxGraphModel>
  </diagram>
</mxfile>
```
````

只写 `<mxGraphModel>…</mxGraphModel>`（不带 `<mxfile>` 外壳）也可以，插件两种都认。

### 示例

**流程图（带判断）**

````markdown
```drawio
<mxfile host="app.diagrams.net"><diagram id="d1" name="流程"><mxGraphModel dx="900" dy="600" page="1" pageWidth="700" pageHeight="420"><root>
<mxCell id="0"/><mxCell id="1" parent="0"/>
<mxCell id="2" value="开始" style="ellipse;whiteSpace=wrap;html=1;fillColor=#d5e8d4;strokeColor=#82b366;" vertex="1" parent="1"><mxGeometry x="280" y="20" width="120" height="50" as="geometry"/></mxCell>
<mxCell id="3" value="校验输入" style="rhombus;whiteSpace=wrap;html=1;fillColor=#fff2cc;strokeColor=#d6b656;" vertex="1" parent="1"><mxGeometry x="270" y="110" width="140" height="80" as="geometry"/></mxCell>
<mxCell id="4" value="保存" style="rounded=1;whiteSpace=wrap;html=1;fillColor=#dae8fc;strokeColor=#6c8ebf;" vertex="1" parent="1"><mxGeometry x="150" y="230" width="120" height="50" as="geometry"/></mxCell>
<mxCell id="5" value="报错" style="rounded=1;whiteSpace=wrap;html=1;fillColor=#f8cecc;strokeColor=#b85450;" vertex="1" parent="1"><mxGeometry x="400" y="230" width="120" height="50" as="geometry"/></mxCell>
<mxCell id="6" edge="1" parent="1" source="2" target="3" style="edgeStyle=orthogonalEdgeStyle;"><mxGeometry relative="1" as="geometry"/></mxCell>
<mxCell id="7" value="是" edge="1" parent="1" source="3" target="4" style="edgeStyle=orthogonalEdgeStyle;"><mxGeometry relative="1" as="geometry"/></mxCell>
<mxCell id="8" value="否" edge="1" parent="1" source="3" target="5" style="edgeStyle=orthogonalEdgeStyle;"><mxGeometry relative="1" as="geometry"/></mxCell>
</root></mxGraphModel></diagram></mxfile>
```
````

**架构图（分组）**

````markdown
```drawio
<mxfile host="app.diagrams.net"><diagram id="d1" name="架构"><mxGraphModel dx="900" dy="600" page="1" pageWidth="700" pageHeight="300"><root>
<mxCell id="0"/><mxCell id="1" parent="0"/>
<mxCell id="2" value="客户端" style="swimlane;startSize=26;fillColor=#f5f5f5;strokeColor=#666666;" vertex="1" parent="1"><mxGeometry x="20" y="20" width="300" height="240" as="geometry"/></mxCell>
<mxCell id="3" value="编辑器" style="rounded=1;whiteSpace=wrap;html=1;fillColor=#dae8fc;strokeColor=#6c8ebf;" vertex="1" parent="2"><mxGeometry x="20" y="50" width="120" height="50" as="geometry"/></mxCell>
<mxCell id="4" value="同步器" style="rounded=1;whiteSpace=wrap;html=1;fillColor=#dae8fc;strokeColor=#6c8ebf;" vertex="1" parent="2"><mxGeometry x="160" y="50" width="120" height="50" as="geometry"/></mxCell>
<mxCell id="5" value="服务端" style="swimlane;startSize=26;fillColor=#f5f5f5;strokeColor=#666666;" vertex="1" parent="1"><mxGeometry x="380" y="20" width="300" height="240" as="geometry"/></mxCell>
<mxCell id="6" value="API" style="rounded=1;whiteSpace=wrap;html=1;fillColor=#d5e8d4;strokeColor=#82b366;" vertex="1" parent="5"><mxGeometry x="20" y="50" width="120" height="50" as="geometry"/></mxCell>
<mxCell id="7" value="数据库" style="shape=cylinder3;whiteSpace=wrap;html=1;boundedLbl=1;fillColor=#ffe6cc;strokeColor=#d79b00;" vertex="1" parent="5"><mxGeometry x="160" y="40" width="100" height="70" as="geometry"/></mxCell>
<mxCell id="8" value="HTTPS" edge="1" parent="1" source="4" target="6" style="edgeStyle=orthogonalEdgeStyle;html=1;"><mxGeometry relative="1" as="geometry"/></mxCell>
<mxCell id="9" edge="1" parent="1" source="6" target="7" style="edgeStyle=orthogonalEdgeStyle;html=1;"><mxGeometry relative="1" as="geometry"/></mxCell>
</root></mxGraphModel></diagram></mxfile>
```
````

### 常用样式速查

| 用途 | `style` 片段 |
|---|---|
| 圆角矩形 | `rounded=1;whiteSpace=wrap;html=1;` |
| 椭圆（起止） | `ellipse;whiteSpace=wrap;html=1;` |
| 判断菱形 | `rhombus;whiteSpace=wrap;html=1;` |
| 圆柱（数据库） | `shape=cylinder3;whiteSpace=wrap;html=1;boundedLbl=1;` |
| 分组框 | `swimlane;startSize=26;` |
| 连线 | `edgeStyle=orthogonalEdgeStyle;html=1;` |
| 填充 / 描边色 | `fillColor=#dae8fc;strokeColor=#6c8ebf;`（蓝）、`#d5e8d4`/`#82b366`（绿）、`#fff2cc`/`#d6b656`（黄）、`#f8cecc`/`#b85450`（红） |

颜色由 XML 里的 `fillColor` / `strokeColor` 决定，插件不改写；没写就是 drawio 默认的白底。

### 外观与交互

- **跟随明暗主题**：GraphViewer 生成的 SVG 用 CSS `light-dark()` 着色，暗色主题下自动
  切换成深色填充 + 浅色文字；写了 `fillColor` 的图会保留色相（drawio 自动给深色版本）。
- **工具栏**（悬停图表右上角）：缩小 / 放大 / 重置缩放 / 下载 SVG / 全屏；块的 `</>` 在最右侧。
- **全屏**：`Ctrl/⌘ + 滚轮` 缩放，`Esc` 或点背景关闭。
- 导出（HTML / PDF / DOCX）取静态 SVG，不带交互控件。

## 资产与安全（下载即代码）

viewer.min.js（约 3.7MB）随本插件 Release 附件发布并**钉死 sha256**；首次使用按序
下载：Release 附件（校验）→ 官方地址（兜底；内容随官方更新、无法 pin，README 明示）。
通过后存入插件存储，之后离线可用。

## 已知限制

- 冷门 stencil（外来形状库）需联网从官方地址补载；常用形状全部内置。
- 不做图内编辑、不拉外链 `source:` 文件（后续版本评估）。

## 许可

本插件代码 MIT。viewer.min.js 来自 drawio（Apache-2.0）。
