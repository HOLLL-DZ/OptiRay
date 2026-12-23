const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { chromium } = require(require.resolve('playwright', {paths: [
  __dirname, path.join(require('node:os').homedir(), '.cache/codex-runtimes/codex-primary-runtime/dependencies/node')
]}));
process.chdir(path.join(__dirname, '..'));
require('node:child_process').execFileSync(process.execPath, ['tools/bundle-ui.cjs', '--check']);

async function test(browser) {
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.route('**/*', route => route.abort());
  const sample = `<div class="sub-section"><div class="server-grid">
    <div id="sample" class="server-card" data-sid="sample" data-fav="0">
      <div class="server-row-main"><div class="server-identity">
        <button class="fav-btn"></button><div class="server-name">США, Атланта | Hysteria2</div>
      </div><div class="server-subtitle">VLESS / TCP / REALITY / URI</div></div>
      <span class="ping-badge">1200 ms</span>
      <div class="action-slot"><button class="btn-connect">Подключить</button></div>
      <button class="server-menu-trigger">⋮</button>
    </div></div></div>`;
  const html = fs.readFileSync('assets/page.html', 'utf8')
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>|<link\b[^>]*>/gi, '')
    .replace('__CARDS_HTML__', sample).replace(/__[A-Z0-9_]+__/g, '');
  await page.setContent(html);
  await page.addStyleTag({path:'assets/style.css'});
  await page.addScriptTag({path:'assets/app.js'});
  for (const appearance of ['optiray','keenetic','lagoon','obsidian']) {
    for (const theme of ['light','dark']) {
      for (const width of [320,360,480,760,1100]) {
        await page.setViewportSize({width,height:800});
        const issues = await page.evaluate(({appearance,theme}) => {
          Object.assign(document.documentElement.dataset, {appearance,theme});
          document.getElementById('servers_container').className='server-view-cards';
          const get = selector => document.querySelector(selector);
          const box = selector => get(selector).getBoundingClientRect();
          const card = box('#sample');
          const msgs = [];
          if (getComputedStyle(get('#sample')).backgroundColor === getComputedStyle(get('.sub-section')).backgroundColor) msgs.push('background');
          let x = card.left;
          for (const selector of ['.ping-badge','.btn-connect','.server-menu-trigger']) {
            const rect = box('#sample '+selector);
            if (!rect.width || rect.left < x-1 || rect.right > card.right+1 || rect.bottom > card.bottom+1) msgs.push(selector);
            x = rect.right;
          }
          if (card.right > innerWidth+1 || card.left < 0) msgs.push('overflow');
          return msgs;
        }, {appearance,theme});
        assert.deepEqual(issues, [], [appearance,theme,width,issues].join(' '));
      }
    }
  }
  const state = await page.evaluate(async () => {
    const byId = id => document.getElementById(id);
    const btn = document.querySelector('#sample .fav-btn');
    window.browseServers = () => {};
    window.fetch = async () => ({ok:false});
    await toggleFav(btn,'sample');
    const failed = !!byId('favorite_error') && !btn.disabled && byId('sample').dataset.fav==='0';
    window.fetch = async () => Response.json({favorite:true});
    await toggleFav(btn,'sample');
    const succeeded = !byId('favorite_error') && btn.getAttribute('aria-pressed')==='true';
    byId('dns_editor').hidden = true;
    window.fetch = async () => Response.json({transit:true,servers:[],interfaces:[]});
    await loadRouterDNS();
    byId('dns_transit').checked = false;
    let payload;
    window.fetch = async (_,options) => {
      if (options.method==='POST') { payload=JSON.parse(options.body); return Response.json({}); }
      return Response.json({error:'offline'},{status:503});
    };
    await saveRouterDNS();
    addRouterDNS();
    const disabled = byId('dns_save').disabled && byId('dns_add').disabled && byId('dns_editor').hidden;
    const status = byId('dns_status').textContent;
    window.fetch = async () => Response.json({transit:false,servers:[],interfaces:[]});
    await loadRouterDNS();
    return {failed,succeeded,payload,disabled,status,recovered:!byId('dns_add').disabled};
  });
  assert.match(state.status,/сохранён.*перечитать/);
  assert.deepEqual(state.payload,{transit:false});
  assert.ok(state.failed && state.succeeded && state.disabled && state.recovered);
  assert.deepEqual(errors,[]);
  console.log('OK: 30 card layouts, favorite failure/retry, DNS save with failed refresh');
}
(async () => {
  const browser = await chromium.launch({channel:process.env.UI_BROWSER || 'msedge',headless:true});
  try { await test(browser); } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode=1; });
