// coloradobps.com host checks: sitemap covers every page (listed or excluded with a reason), no listed page is noindex, robots.txt names this
// site's sitemap, and no source file still points at the dead co-bps.com or at washingtoncbps.com. Run: node scripts/test-sitemap.cjs
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const results=[];function check(name,fn){try{fn();results.push({name,pass:true})}catch(e){results.push({name,pass:false,error:String(e.message).split('\n')[0]})}}
const src=fs.readFileSync('app/sitemap.ts','utf8');
const listed=[...src.matchAll(/\{ path: "([^"]+)"/g)].map(m=>m[1]);
const excluded=[...src.matchAll(/^  "([^"]+)": "/gm)].map(m=>m[1]);
function pages(d,base=''){let out=[];for(const e of fs.readdirSync(d,{withFileTypes:true})){if(e.isDirectory()){if(e.name==='api'||e.name.startsWith('_'))continue;out=out.concat(pages(path.join(d,e.name),base+'/'+e.name))}else if(/^page\.(tsx|ts|jsx|js)$/.test(e.name))out.push(base||'/')}return out}
const all=pages('app');
function walk(d){let out=[];for(const e of fs.readdirSync(d,{withFileTypes:true})){if(['node_modules','.next','.git'].includes(e.name))continue;const p=path.join(d,e.name);if(e.isDirectory())out=out.concat(walk(p));else if(/\.(tsx?|mjs|txt|xml)$/.test(e.name))out.push(p)}return out}
check('origin is https://coloradobps.com',()=>assert.match(src,/SITE_ORIGIN = "https:\/\/coloradobps\.com"/));
check('every page is listed or excluded with a reason',()=>assert.deepEqual(all.filter(p=>!listed.includes(p)&&!excluded.includes(p)),[]));
check('every listed path has a page',()=>assert.deepEqual(listed.filter(p=>!all.includes(p)),[]));
check('no listed page is noindex',()=>{for(const p of listed){if(p==='/')continue;const f=path.join('app',p.slice(1),'page.tsx');assert.ok(!/index:\s*false/.test(fs.readFileSync(f,'utf8')),f)}});
check('every listed page has its own canonical on coloradobps.com with its path',()=>{for(const p of listed){const f=p==='/'?'app/page.tsx':path.join('app',p.slice(1),'page.tsx');const want=p==='/'?'canonical: "https://coloradobps.com"':`canonical: "https://coloradobps.com${p}"`;assert.ok(fs.readFileSync(f,'utf8').includes(want),f)}});
check('the layout sets no site-wide canonical',()=>assert.ok(!/canonical:/.test(fs.readFileSync('app/layout.tsx','utf8'))));
check('public/sitemap.xml is gone',()=>assert.ok(!fs.existsSync('public/sitemap.xml')));
check('robots.txt names https://coloradobps.com/sitemap.xml',()=>assert.match(fs.readFileSync('public/robots.txt','utf8'),/^Sitemap: https:\/\/coloradobps\.com\/sitemap\.xml$/m));
check('no source URL points at co-bps.com or washingtoncbps.com',()=>{const bad=[];for(const f of walk('.').filter(f=>/^(app|components|lib|public)\//.test(f))){const t=fs.readFileSync(f,'utf8');if(/https?:\/\/(www\.)?(co-bps|washingtoncbps)\.com|"co-bps\.com"/.test(t))bad.push(f)}assert.deepEqual(bad,[])});
const failed=results.filter(r=>!r.pass);for(const r of results)console.log(`${r.pass?'PASS':'FAIL'} ${r.name}${r.pass?'':': '+r.error}`);
console.log(`${results.length-failed.length}/${results.length} passed`);process.exit(failed.length?1:0);
