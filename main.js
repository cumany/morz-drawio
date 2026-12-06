// Morz 官方插件：drawio 图渲染（B-291）。
// 用 drawio 官方 GraphViewer（viewer.diagrams.net 的 viewer.min.js，Apache-2.0）
// 渲染 ```drawio fence（内联 XML）为 SVG。XML 内联即可离线（viewer 脚本缓存后）。
//
// 资产策略（见 docs/plans/plugin-binary-assets.md §四）：
//   1. 主源：随本插件 release 冻结的 viewer.min.js 副本，sha256 已 pin；
//   2. 兜底：官方地址（内容随官方更新、无法 pin——校验只对主源做，README 已注明）。
// v1 只读：编辑请在 drawio 应用改 XML 后贴回；不做外链 source 拉取。
const PLUGIN_VERSION = "1.0.0";

// 语言解析：activate 时接上宿主 ctx.i18n；旧宿主/单测默认中文
let tr = (key, en, zh) => zh;
// 渲染样式。暗色用 .theme-dark 祖先选择器（编辑器 html / 导出 body / 全屏画布三处一致）：
// 编辑器、导出（勾选跟随主题且为暗色）、全屏查看器自动同款，切主题无需重新渲染。
const PLUGIN_CSS = [
  // 不能用 flex：.mxgraph 在 GraphViewer 绘制前是空容器，flex 下宽度塌成 0，
  // GraphViewer 会跳过零尺寸元素不画。所以绘制前保持块级全宽；
  // 绘制成功后再加 is-drawn（宽度=SVG 宽 + margin auto）才真正居中。
  ".morz-drawio { max-width:100%; overflow:auto; }",
  ".morz-drawio .mxgraph.is-drawn { width:fit-content; margin:0 auto; }",
  ".morz-drawio svg { max-width:100%; height:auto; display:block; }",
  // 不加 filter！GraphViewer 生成的 SVG 内部用 CSS light-dark() 着色
  // （fill: light-dark(#fff, #121212)、stroke: light-dark(#000, #fff)），
  // 它自己就跟随 color-scheme 适配暗色。外面再套 invert 会把它反成浅色。
  // 但 GraphViewer 给 svg 设了 color-scheme: light（阻断继承），必须打在 svg 上。
  ".theme-dark .morz-drawio svg { color-scheme: dark; }",
  // 边标签背景：编辑器里跟着代码块底色（JS 写入 inline），全屏画布的底色是主题色，
  // 这里用 !important 压掉 inline——宿主 clone SVG 打开全屏时插件不会再跑一遍。
  ".md-diagram-viewer-canvas.morz-drawio [data-morz-label-bg] { fill: var(--bg-color, #fff) !important; }",
  // viewer 脚本下载/初始化期间（3.7MB）的占位，避免看起来"图没了"
  ".morz-diagram-loading { display:flex; align-items:center; justify-content:center; gap:8px; padding:20px 12px; font-size:12px; color:var(--ui-muted, #8a8f98); text-align:center; }",
  ".morz-diagram-loading::before { content:''; width:13px; height:13px; flex:none; border:2px solid currentColor; border-top-color:transparent; border-radius:50%; animation: morz-diagram-spin .8s linear infinite; }",
  "@keyframes morz-diagram-spin { to { transform: rotate(360deg); } }",
].join("\n");
const VIEWER_SHA256 = "35e98dc452cb77feb4d5f5114a601bdbda43c179d5e15eca81529d290218d5f0";
const ASSETS = [
  { url: "https://github.com/cumany/morz-drawio/releases/download/v1.0.0/viewer.min.js", sha256: VIEWER_SHA256 },
  { url: "https://viewer.diagrams.net/js/viewer.min.js", sha256: null },
];

/** 文本 sha256（hex），UTF-8 编码后走 WebCrypto。 */
async function sha256Hex(text) {
  const bytes = new TextEncoder().encode(text);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)].map(b => b.toString(16).padStart(2, "0")).join("");
}

/** 纯逻辑：按资产链取 viewer 脚本文本；主源强制 sha256 校验，兜底无 pin（官方源）。 */
async function fetchViewer(http, assets = ASSETS) {
  let lastError = new Error(tr("drawio.noAsset", "No usable asset source", "没有可用的资产源"));
  for (const asset of assets) {
    try {
      const res = await http.request(asset.url);
      if (!res.body) throw new Error(tr("drawio.emptyResponse", "Empty response", "响应为空"));
      if (asset.sha256) {
        const hash = await sha256Hex(res.body);
        if (hash !== asset.sha256) {
          throw new Error(tr("drawio.shaMismatch", "sha256 mismatch (expected {expected}…, got {actual}…); download rejected", "sha256 校验失败（期望 {expected}…，实际 {actual}…），已拒绝")
            .replace("{expected}", asset.sha256.slice(0, 12)).replace("{actual}", hash.slice(0, 12)));
        }
      }
      return res.body;
    } catch (error) { lastError = error; }
  }
  throw lastError;
}

/** 缓存 key：随插件版本走（release 冻结的副本变了就换 key）。 */
function cacheKey(version = PLUGIN_VERSION) {
  return `viewer-min-js-${version}`;
}

/**
 * viewer.min.js 自带「跟随系统深色」的 matchMedia 监听：媒体查询翻转时它调
 * EditorUi.setDarkMode，而 setDarkMode 内部要拿 editorUi.graph——viewer 场景
 * （block 级嵌入，无编辑器 graph）里是 null，于是抛 TypeError，每次系统/主题
 * 切换都刷一串错误。我们用自己的浅色卡片承载暗色（见 syncSurface），不需要它
 * 的深色逻辑，这里吞掉该类异常。纯逻辑、幂等，单测可直接调用验证。
 */
function patchDarkMode(win = window) {
  const proto = win.EditorUi?.prototype;
  if (!proto || typeof proto.setDarkMode !== "function" || proto.__morzDarkPatched) return false;
  const original = proto.setDarkMode;
  proto.setDarkMode = function (...args) {
    try {
      return original.apply(this, args);
    } catch {
      return undefined; // viewer 没有 editorUi.graph，忽略
    }
  };
  proto.__morzDarkPatched = true;
  return true;
}

/**
 * 纯逻辑：fence 源码 → GraphViewer 配置。
 * 只接受内联 XML（<mxfile> 或 <mxGraphModel>）；export 模式不带工具栏（静态 SVG）。
 */
function buildConfig(source, options = {}) {
  const xml = String(source ?? "").trim();
  if (!xml.startsWith("<") || !/<mxfile\b|<mxGraphModel\b/.test(xml)) {
    throw new Error(tr("drawio.notXml", "Not drawio XML: paste <mxfile> or <mxGraphModel> content directly into the fence", "不是 drawio XML：fence 里应直接粘贴 <mxfile> 或 <mxGraphModel> 内容"));
  }
  return {
    xml,
    // 工具栏交给宿主统一渲染（ctx.markdown.diagramControls，与 mermaid 同款）：
    // GraphViewer 自带的 toolbar 是白底 DOM 按钮，暗色下突兀且与宿主风格不一致。
    toolbar: null,
  };
}

async function activate(ctx) {
  tr = (key, en, zh) => ctx.i18n?.t(key, { en, zh }) ?? zh;
  const assets = ctx.storage.scope("assets");
  let viewerPromise = null;

  // ---------- 外观 ----------
  // drawio 的 SVG 内部用 CSS light-dark() 着色，跟随 color-scheme 自动适配明暗，
  // 不需要（也不能）套 filter；插件只负责居中与去掉容器带来的多余留白。
  const style = document.createElement("style");
  style.dataset.plugin = "morz.drawio";
  style.textContent = PLUGIN_CSS;
  document.head.append(style);


  async function ensureViewer() {
    let code = await assets.get(cacheKey());
    if (!code) {
      code = await fetchViewer(ctx.http);
      await assets.set(cacheKey(), code);
    }
    if (!window.GraphViewer) {
      // 全局 eval（间接 eval）：viewer.min.js 用 var 声明 GraphViewer，
      // 函数作用域 eval 会把全局丢在局部；CSP 'unsafe-eval' 已放行。
      // CSP 的 script-src 不放行外链脚本，所以必须「下载文本 → 全局 eval」而不是 <script src>。
      (0, eval)(code);
      // eval 拿不到脚本 URL，stencils/images 相对路径兜底到官方地址
      window.STENCIL_PATH = "https://viewer.diagrams.net/stencils";
      window.IMAGE_PATH = "https://viewer.diagrams.net/images";
      patchDarkMode();
    }
    if (!window.GraphViewer) throw new Error(tr("drawio.viewerFailed", "Failed to load the viewer", "viewer 加载失败"));
    return window.GraphViewer;
  }

  /**
   * 边标签背景贴合**所在容器**的底色。
   * GraphViewer 给每个 edge label 画一块背景矩形，值写死 light-dark(#ffffff, #121212)：
   * 浅色主题下是纯白，而代码块容器有自己的底色，标签周围就浮出一个白块。
   * 所以不能统一用页面底色，要分两种上下文：
   *   - 编辑器里的代码块：与 .md-plugin-block 同一表达式（3% 文字色混入页面底色）；
   *   - 全屏查看器：画布就是主题底色，直接用 --bg-color。
   * 用 CSS 表达式而不是算好的色值：切主题/切容器时浏览器自动重算，不用重渲染。
   * 只动「紧贴文字的小矩形」；形状（明显大于文字）不碰。
   */
  function fixLabelBackgrounds(root) {
    // 编辑器里的代码块底色（与 .md-plugin-block 同一表达式）；全屏由下面的 CSS 规则接管
    const fill = "color-mix(in srgb, var(--text-color, #333) 3%, var(--bg-color, #fff))";
    for (const text of root.querySelectorAll("text")) {
      const rect = text.previousElementSibling;
      if (!rect || rect.tagName.toLowerCase() !== "rect") continue;
      const tb = text.getBBox(), rb = rect.getBBox();
      // 刚插入的 SVG 还没布局时 getBBox 全 0：标记为未就绪，调用方稍后重试
      if (!tb || !rb || !tb.width || !tb.height) continue;   // 还没布局：等下一轮
      if (rb.width > tb.width * 1.8 || rb.height > tb.height * 2.2) continue;   // 是形状的底，不是标签背景
      rect.setAttribute("data-morz-label-bg", "");   // 全屏里由 CSS 换成画布底色
      rect.style.fill = fill;
    }
  }

  /**
   * drawio 是**分阶段**画 SVG 的：先出形状（含文字），edge label 稍后才画出来，
   * 中间还有一段时间 getBBox 全 0（widget 刚插入、尚未参与布局）。
   * 所以不能"一次成功就停"——那会在 label 尚未出现时就收工，之后永远不处理。
   * 这里在固定窗口内幂等轮询（重复设置同值无副作用），元素脱离或超时即停。
   */
  function retryLabelFix(frame) {
    let tries = 0;
    const tick = () => {
      if (!frame.isConnected || tries++ >= 40) return;   // 40 × 500ms ≈ 20s
      fixLabelBackgrounds(frame);
      setTimeout(tick, 500);
    };
    tick();
  }

  function renderInto(el, config, options = {}) {
    const wrap = document.createElement("div");
    wrap.className = "morz-drawio";
    const frame = document.createElement("div");
    frame.className = "mxgraph";
    frame.setAttribute("data-mxgraph", JSON.stringify(config));
    wrap.appendChild(frame);
    el.textContent = "";
    el.appendChild(wrap);
    // 与 typora_plugin 同款：全文档扫描 .mxgraph[data-mxgraph]，已处理的会被跳过。
    const draw = () => {
      try { window.GraphViewer.processElements(); } catch (error) { console.warn("[drawio]", error); }
      const painted = !!frame.querySelector("svg");
      if (painted) {
        // 画出来后才加居中类（见 CSS：绘制前必须是块级全宽，否则零尺寸不画）
        frame.classList.add("is-drawn");
        retryLabelFix(frame);
      }
      return painted;
    };
    if (options.exported) {
      // 导出容器往往还是游离/离屏的：GraphViewer 需要元素在渲染树里有布局尺寸，
      // 否则静默跳过（导出里只剩空块）。临时挂进 document 里一个透明容器，等它
      // 真正画完再取回（processElements 内部有延迟渲染，立刻取回会画不出来）。
      const holder = document.createElement("div");
      holder.style.cssText = "position:fixed;left:0;top:0;width:1000px;height:800px;opacity:0;pointer-events:none;z-index:-1;overflow:hidden;";
      document.body.appendChild(holder);
      holder.appendChild(wrap);
      return new Promise(resolve => {
        let tries = 0;
        const tick = () => {
          draw();
          if (frame.querySelector("svg") || ++tries >= 12) {   // 最多等 ~600ms
            holder.removeChild(wrap);
            holder.remove();
            el.appendChild(wrap);   // 放回导出树（上面只是临时借位渲染）
            resolve(wrap);
            return;
          }
          requestAnimationFrame(tick);
        };
        tick();
      });
    }
    if (draw()) return wrap;
    // GraphViewer 只处理「可见」元素：块在编辑器的视口外时，CM 给的占位高度为 0，
    // 这里调了也画不出来（滚动回来不会自动重画，用户看到空块）。等它真正进入
    // 视口再画一次。widget 被销毁（重建/切文档）时 IO 自己断开即可。
    const io = new IntersectionObserver(chunks => {
      if (!chunks.some(chunk => chunk.isIntersecting)) return;
      io.disconnect();
      if (frame.isConnected) draw();
    });
    io.observe(frame);
    return wrap;
  }

  // 每个代码块自己的工具栏清理函数。**不能用共享变量**：一个插件里多个 drawio 图时，
  // 后渲染的图会把前一个图的 shell + 工具栏整个拆掉（表现为某些图 hover 不出工具条）。
  const controlsByBlock = new WeakMap();
  ctx.markdown.codeBlock("drawio", async (source, el, meta) => {
    const exported = meta?.mode === "export";
    const config = buildConfig(source, { export: exported });
    if (!exported) {
      // 首次要下载 3.7MB 的 GraphViewer：先说清状态（导出不等这个）
      let cached = null;
      try { cached = await assets.get(cacheKey()); } catch { /* 读不到就当未缓存 */ }
      const hint = document.createElement("div");
      hint.className = "morz-diagram-loading";
      hint.textContent = cached
        ? tr("drawio.init", "Initializing the drawio renderer…", "正在初始化 drawio 渲染器…")
        : tr("drawio.download", "Downloading the drawio renderer (about 3.7 MB, first time only)…", "正在下载 drawio 渲染器（约 3.7MB，仅首次需要）…");
      el.replaceChildren(hint);
    }
    await ensureViewer();
    controlsByBlock.get(el)?.();
    controlsByBlock.delete(el);
    const wrap = await renderInto(el, config, { exported });
    if (exported) {
      // 导出文档只带宿主样式：把渲染样式随块输出（宿主会提进导出 <head>）。
      // 暗色反色由 .theme-dark 继承，勾选「跟随主题」且为暗色时自动生效。
      const blockStyle = document.createElement("style");
      blockStyle.textContent = PLUGIN_CSS;
      el.appendChild(blockStyle);
    } else {
      // 编辑态挂宿主统一工具栏（缩放/重置/下载/全屏）
      const detach = ctx.markdown.diagramControls?.(wrap) ?? null;
      if (detach) controlsByBlock.set(el, detach);
    }
  });

  return {
    deactivate() {
      viewerPromise = null;
      style.remove();
    },
  };
}

module.exports = {
  activate,
  // 测试钩子（不进公开契约）：单测直接驱动纯逻辑，不起浏览器
  __test: { sha256Hex, fetchViewer, cacheKey, buildConfig, patchDarkMode, PLUGIN_VERSION, ASSETS },
};
