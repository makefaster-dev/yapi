/**
 * Serve the production index document server-rendered:
 *
 * 1. The hashed asset filenames are resolved at boot from the webpack asset
 *    manifest (static/prd/assets.js), so the browser no longer has to fetch a
 *    cache-busted manifest script and run document.write before it can even
 *    discover the stylesheet and app bundles.
 * 2. A static "shell" of the entry page (header, logo, tagline) is inlined in
 *    the HTML with a small critical-CSS block, so the largest contentful paint
 *    happens as soon as the document arrives instead of after the app bundle
 *    downloads, parses and mounts. The shell is removed the moment the app
 *    mounts, and only shows on the entry route.
 * 3. The full stylesheet is loaded asynchronously (it does not gate the shell
 *    paint); the app bundle always finishes long after it.
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const yapi = require('../yapi.js');

function readAssets() {
  const raw = fs.readFileSync(
    path.join(yapi.WEBROOT, 'static', 'prd', 'assets.js'),
    'utf8'
  );
  const start = raw.indexOf('{');
  return JSON.parse(raw.slice(start));
}

// The static shell replicates the entry page's above-the-fold hero (markup and
// styles from client/containers/Home) so the first paint matches what the app
// renders when it mounts.
const CRITICAL_CSS = `
html{font-size:100px}
html,body{font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,"Helvetica Neue",Helvetica,"PingFang SC","Hiragino Sans GB","Microsoft YaHei",SimSun,sans-serif;margin:0;padding:0}
body{font-size:14px;line-height:1.5;color:rgba(0,0,0,.65)}
#mf-shell,#mf-shell *,#mf-shell *:before,#mf-shell *:after{box-sizing:border-box}
#mf-shell{position:fixed;top:0;left:0;right:0;bottom:0;z-index:9999;overflow:hidden;background-color:#fff}
#mf-shell .mf-bg{position:absolute;left:0;top:-400px;height:1000px;width:100%;transform:skewY(-11deg);background-image:linear-gradient(-20deg,#21d4fd 0%,#b721ff 100%)}
#mf-shell .mf-bg-mask{position:absolute;height:180px}
#mf-shell .mf-bg-mask0{bottom:0;left:0;width:30%;background-image:linear-gradient(120deg,#6ab3fd 0%,#8ba3fd 102%)}
#mf-shell .mf-bg-mask1{bottom:180px;right:0;width:36%;background-image:linear-gradient(120deg,#28c5f5 0%,#6682fe 100%)}
#mf-shell .mf-bg-mask2{bottom:540px;left:0;width:20%;height:240px;background-image:linear-gradient(120deg,#8121ff 0%,#5e5ef7 100%)}
#mf-shell .mf-bg-mask3{bottom:540px;left:20%;width:70%;height:240px;background-image:linear-gradient(-225deg,#5f2bff 0%,#6088fe 48%,#22ccf6 100%)}
#mf-shell .mf-container{margin:0 auto;height:100%;position:relative;max-width:12.2rem}
#mf-shell .mf-header{font-size:0;line-height:1.5}
#mf-shell .mf-header-item{text-decoration:none;display:inline-block;color:#fff;font-size:.17rem;line-height:1.5;padding:.16rem .24rem;-webkit-font-smoothing:antialiased}
#mf-shell .mf-des{padding:1rem 0 0;color:#fff;line-height:1.5}
#mf-shell .mf-logo{display:flex;align-items:center;padding:0 .24rem}
#mf-shell .mf-svg{animation:mf-spin 5s linear infinite}
#mf-shell .mf-name{vertical-align:middle;font-size:.48rem;line-height:1.5;margin-left:.24rem;font-weight:200}
#mf-shell .mf-detail{padding:.24rem;font-size:.24rem;line-height:1.5;font-weight:200}
#mf-shell .mf-desc{font-size:.18rem;line-height:1.5}
#mf-shell .mf-btns{padding:.3rem .24rem}
#mf-shell .mf-btn{display:inline-block;text-decoration:none;color:#fff;font-size:.15rem;font-weight:200;letter-spacing:1px;border:none;border-radius:4px;line-height:.4rem;height:.4rem;padding:0 .24rem;margin-right:.24rem;box-shadow:0 4px 6px rgba(50,50,93,.11),0 1px 3px rgba(0,0,0,.08);background-color:#32325d;cursor:pointer}
@keyframes mf-spin{from{transform:rotate(0)}to{transform:rotate(360deg)}}
@media (max-width:1200px){#mf-shell .mf-header,#mf-shell .mf-des{text-align:center}#mf-shell .mf-logo{justify-content:center}}
.mf-no-shell #mf-shell{display:none}
`.trim();

const LOGO_SVG =
  '<svg class="mf-svg" width="72px" height="72px" viewBox="0 0 64 64"><defs><linearGradient x1="50%" y1="0%" x2="50%" y2="100%" id="mfl1"><stop stop-color="#FFFFFF" offset="0%"/><stop stop-color="#F2F2F2" offset="100%"/></linearGradient></defs><g fill="none" fill-rule="evenodd"><circle fill="url(#mfl1)" cx="32" cy="32" r="32"/><path d="M36.7078009,31.8054514 L36.7078009,51.7110548 C36.7078009,54.2844537 34.6258634,56.3695395 32.0579205,56.3695395 C29.4899777,56.3695395 27.4099998,54.0704461 27.4099998,51.7941246 L27.4099998,31.8061972 C27.4099998,29.528395 29.4909575,27.218453 32.0589004,27.230043 C34.6268432,27.241633 36.7078009,29.528395 36.7078009,31.8054514 Z" fill="#2359F1"/><path d="M45.2586091,17.1026914 C45.2586091,17.1026914 45.5657231,34.0524383 45.2345291,37.01141 C44.9033351,39.9703817 43.1767091,41.6667796 40.6088126,41.6667796 C38.040916,41.6667796 35.9609757,39.3676862 35.9609757,37.0913646 L35.9609757,17.1034372 C35.9609757,14.825635 38.0418959,12.515693 40.6097924,12.527283 C43.177689,12.538873 45.2586091,14.825635 45.2586091,17.1026914 Z" fill="#57CF27" transform="rotate(60 40.674608 27.09701)"/><path d="M28.0410158,17.0465598 L28.0410158,36.9521632 C28.0410158,39.525562 25.9591158,41.6106479 23.3912193,41.6106479 C20.8233227,41.6106479 18.7433824,39.3115545 18.7433824,37.035233 L18.7433824,17.0473055 C18.7433824,14.7695034 20.8243026,12.4595614 23.3921991,12.4711513 C25.9600956,12.4827413 28.0410158,14.7695034 28.0410158,17.0465598 Z" fill="#FF561B" transform="rotate(-60 23.392199 27.040878)"/><circle fill="#F7F7F7" cx="31.9988602" cy="31.9988602" r="2.92886048"/></g></svg>';

const SHELL_HTML = `
<script>if(location.pathname!=='/'&&location.pathname!=='')document.documentElement.className+=' mf-no-shell';</script>
<div id="mf-shell" aria-hidden="true">
  <div class="mf-bg"><div class="mf-bg-mask mf-bg-mask0"></div><div class="mf-bg-mask mf-bg-mask1"></div><div class="mf-bg-mask mf-bg-mask2"></div><div class="mf-bg-mask mf-bg-mask3"></div></div>
  <div class="mf-container">
    <div class="mf-header"><a href="#" class="mf-header-item">YAPI</a><a target="_blank" rel="noopener noreferrer" href="https://hellosean1025.github.io/yapi" class="mf-header-item">使用文档</a></div>
    <div class="mf-des">
      <div class="mf-logo">${LOGO_SVG}<span class="mf-name">YAPI</span></div>
      <div class="mf-detail">高效、易用、功能强大的API管理平台<br><span class="mf-desc">旨在为开发、产品、测试人员提供更优雅的接口管理服务</span></div>
      <div class="mf-btns"><a class="mf-btn" href="/login">登录 / 注册</a></div>
    </div>
  </div>
</div>
`.trim();

// Attached after the app container exists in the DOM: hide the static shell
// the moment the app mounts its first children.
// The shell is hidden two animation frames after the app mounts, not in the
// same task: on very fast loads the app can mount before the browser's first
// paint, and hiding the shell then would blank the first frame and lose the
// shell's largest-contentful-paint candidate. Waiting one painted frame makes
// the first paint deterministic; the app content sits underneath the overlay
// for those ~32ms.
const SHELL_REMOVE_SCRIPT =
  "<script>(function(){var a=document.getElementById('yapi'),s=document.getElementById('mf-shell');if(!a||!s)return;new MutationObserver(function(m,o){if(a.childNodes.length){o.disconnect();requestAnimationFrame(function(){requestAnimationFrame(function(){s.style.display='none';});});}}).observe(a,{childList:true});})();</script>";

function renderIndex() {
  const assets = readAssets();
  const css = '/prd/' + assets['index.js'].css;
  const scripts = ['manifest', 'lib3', 'lib2', 'lib', 'index.js']
    .map(k => `<script src="/prd/${assets[k].js}"></script>`)
    .join('\n');

  return `<!DOCTYPE html>
<html>
<head>
<meta id="cross-request-sign" charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, shrink-to-fit=no">
<meta name="keywords" content="yapi接口管理,api管理,接口管理,api,接口,接口文档,api文档,接口管理系统" />
<meta name="description" content="YApi 是高效、易用、功能强大的 api 管理平台，旨在为开发、产品、测试人员提供更优雅的接口管理服务。可以帮助开发者轻松创建、发布、维护 API，YApi 还为用户提供了优秀的交互体验，开发人员只需利用平台提供的接口数据写入工具以及简单的点击操作就可以实现接口的管理。" />
<title>YApi-高效、易用、功能强大的可视化接口管理平台</title>
<link rel="icon" type="image/png" sizes="192x192" href="/image/favicon.png">
<style>${CRITICAL_CSS}</style>
<link rel="stylesheet" href="${css}" media="print" onload="this.onload=null;this.media='all'">
<noscript><link rel="stylesheet" href="${css}"></noscript>
</head>
<body>
${SHELL_HTML}
<div id="yapi" style="height: 100%;"></div>
${SHELL_REMOVE_SCRIPT}
${scripts}
</body>
</html>
`;
}

let cached = null;

function getRendered() {
  if (!cached) {
    const html = renderIndex();
    cached = {
      html,
      etag: '"' + crypto.createHash('md5').update(html).digest('hex') + '"'
    };
  }
  return cached;
}

module.exports = async (ctx, next) => {
  if (ctx.path !== '/' || ctx.method !== 'GET' && ctx.method !== 'HEAD') {
    return next();
  }
  let page;
  try {
    page = getRendered();
  } catch (e) {
    // If the asset manifest cannot be read, fall back to the static file.
    return next();
  }
  ctx.set('ETag', page.etag);
  ctx.type = 'html';
  ctx.status = 200;
  if (ctx.fresh) {
    ctx.status = 304;
    return;
  }
  ctx.body = page.html;
};
