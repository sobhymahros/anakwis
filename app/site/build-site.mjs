import fs from 'node:fs';

const bundle = fs.readFileSync('preview/dist/bundle.js', 'utf8');
const ar = fs.readFileSync('assets/fonts/cairo-arabic.woff2').toString('base64');
const la = fs.readFileSync('assets/fonts/cairo-latin.woff2').toString('base64');

const html = `<!doctype html>
<html lang="ar" dir="ltr">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
<meta name="robots" content="noindex, nofollow, noarchive, nosnippet" />
<meta name="theme-color" content="#F4F5F0" />
<title>أنا كويس</title>
<style>
  @font-face{font-family:'Cairo';src:url(data:font/woff2;base64,${ar}) format('woff2');font-weight:200 900;font-display:block;}
  @font-face{font-family:'Cairo';src:url(data:font/woff2;base64,${la}) format('woff2');font-weight:200 900;font-display:block;unicode-range:U+0000-00FF;}
  html,body{margin:0;padding:0;height:100%;background:#F4F5F0;-webkit-text-size-adjust:100%;}
  #root{display:flex;height:100%;}
  *{box-sizing:border-box;}
  @media (min-width:700px){
    body{background:#E7EAE3;}
    #root{max-width:440px;margin:0 auto;height:100vh;background:#F4F5F0;box-shadow:0 0 44px rgba(22,35,44,0.14);}
  }
</style>
</head>
<body><div id="root"></div>
<script>${bundle.replace(/<\/script/gi, '<\\/script')}</script>
</body>
</html>`;

fs.mkdirSync('site', { recursive: true });
fs.writeFileSync('site/index.html', html);
fs.writeFileSync('site/robots.txt', 'User-agent: *\nAllow: /\n\nSitemap: https://anakois.pages.dev/sitemap.xml\n');
console.log('site bytes', fs.statSync('site/index.html').size);
