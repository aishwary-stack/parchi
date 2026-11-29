import {readFileSync, writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';

const src = name => readFileSync(new URL('src/'+name,import.meta.url),'utf8');
export function portableHtml() {
  const data = src('data.js').replace(/^export /gm,'');
  const css = src('style.css').replace(/^@import[^\n]*\n/,'');
  const app = src('app.js')
    .replace(/^import .*from '.\/data.js';\r?\n/m,'')
    .replace(/^async function api\(path,data\).*$/m,'')
    .replace('function navDesk(){setNav(', "function navDesk(){setNav(btn('Station inbox','localinboxes','secondary','phone')+")
    .replace("case 'welcome':welcome();","case 'quickbakery':await quickBakery();break;case 'localinboxes':chooseLocalInbox();break;case 'welcome':pilotWelcome();")
    .replace("else welcome()","else pilotWelcome()")
    .replace("const s=station();locale(s.lang);setNav(","const s=station();if(!s){stationLanding();return}locale(s.lang);setNav(")
    .replace("case 'pair':await pair();","case 'pair':chooseLocalInbox();")
    .replaceAll("tx('Pair phone')","tx('Station inbox')")
    .replace(/^async function pair\(\).*$/m,"async function pair(){await openLocalInbox(stationId)}")
    .replaceAll("'Phone paired'","'Local inbox'")
    .replace("history.replaceState(null,'','/station');inbox()","inbox()");
  const script = '(function(){\n'+data+'\n'+src('portable.js')+'\n'+app+'\n})();';
  return src('index.html').replace('href="/"','href=""')
    .replace(/<a[^>]*download[^>]*>Download HTML<\/a>/,'')
    .replace('<link rel="stylesheet" href="/style.css">','<style>'+css+'\n.portable-note{padding:6px 5vw;background:#e4eff0;color:#193f3c;font-size:13px}</style>')
    .replace('</header>','</header><div class="portable-note">Bakery pilot · Offline samples &nbsp; <a href="http://127.0.0.1:4174/" target="_blank" rel="noopener">Open connected counter for live speech</a></div>')
    .replace('<script type="module" src="/app.js"></script>',()=>'<script>'+script.replace(/<\/script/gi,'<\\/script')+'</script>');
}
if(process.argv[1] && fileURLToPath(import.meta.url)===process.argv[1]){
  writeFileSync(process.argv[2]||'Parchi.html',portableHtml());
}
