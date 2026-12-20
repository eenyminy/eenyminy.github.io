(function(){
var p=(location.pathname.split('/').pop()||'index.html').toLowerCase(),q=location.search,m='';
if(/[?&]for=konny(&|$)/.test(q)||p==='konny.html'||(p==='index.html'&&location.hash==='#konny'))m='konny';
else if(/[?&]for=musinsa(&|$)/.test(q)||p==='musinsa.html'||p==='pt.html')m='musinsa';
var s=m?'?for='+m:'';
var items=[['전체 포트폴리오','index.html'+s,'index.html']];
if(m==='musinsa')items.push(['무신사 포트폴리오','musinsa.html','musinsa.html']);
if(m==='musinsa')items.push(['전체보기','pt.html','pt.html']);
if(m==='konny')items.push(['코니 아이디어 보드','konny.html','konny.html']);
items.push(['N.A.T 브랜드북','nat.html'+s,'nat.html']);
items.push(['판매 성과',m==='konny'?'konny.html#results':m==='musinsa'?'musinsa.html#results':'index.html#sales','']);
items.push(['AI 화보','index.html'+s+'#ai-lookbook','']);
items.push(['브랜드 필름',m==='konny'?'konny.html#film':m==='musinsa'?'musinsa.html#film':'index.html#ai-film','']);
items.push(['소개','index.html'+s+'#project/eenyminy/designer','']);
function links(cls){return items.map(function(i){return '<a class="'+cls+(i[2]===p?' on':'')+'" href="'+i[1]+'">'+i[0]+'</a>'}).join('')}
var st=document.createElement('style');
st.textContent='.sitenav{display:flex;gap:20px;overflow-x:auto;white-space:nowrap;scrollbar-width:none;font-family:Pretendard,-apple-system,sans-serif;font-size:12.5px;letter-spacing:0;text-transform:none;margin-left:20px;-webkit-overflow-scrolling:touch}.sitenav::-webkit-scrollbar{display:none}.sitenav a{color:#111;text-decoration:none;opacity:.55;padding:6px 0}.sitenav a.on{opacity:1;font-weight:600}.sn-top{position:sticky;top:0;z-index:99;display:flex;justify-content:space-between;align-items:center;height:48px;padding:0 24px;background:rgba(255,255,255,.96);border-bottom:1px solid #eee;font-family:Pretendard,-apple-system,sans-serif}.sn-top>a{color:#111;text-decoration:none;font-size:11px;letter-spacing:.16em;white-space:nowrap}header.top>a{white-space:nowrap}.pg-link.pg-last{border-bottom:1px solid rgba(128,128,128,.35);margin-bottom:6px;padding-bottom:12px}@media(max-width:760px){.sitenav{gap:16px;margin-left:14px!important;font-size:12px}.sn-top{padding:0 16px}}';
document.head.appendChild(st);
function run(){
if(p==='index.html'){
  ['#glass-menu','#main-nav'].forEach(function(sel){var el=document.querySelector(sel);if(!el||el.querySelector('.pg-link'))return;
    var h=items.filter(function(i){return i[2]!=='index.html'&&i[0]!=='소개'}).map(function(i,k,a){return '<a class="pg-link'+(k===a.length-1?' pg-last':'')+'" href="'+i[1]+'">'+i[0]+'</a>'}).join('');
    el.insertAdjacentHTML('afterbegin',h)});
  return}
var top=document.querySelector('header.top');
if(top){var sp=top.querySelector('span');if(sp){sp.style.marginLeft='20px';sp.style.whiteSpace='nowrap';sp.style.opacity='.55'}
  if(!top.querySelector('.sitenav'))top.insertAdjacentHTML('beforeend','<nav class="sitenav" aria-label="사이트 메뉴" style="margin-left:auto">'+links('')+'</nav>');
  var a=top.querySelector('a');if(a)a.setAttribute('href','index.html'+s)}
else if(!document.querySelector('.sn-top')){document.body.insertAdjacentHTML('afterbegin','<header class="sn-top"><a href="index.html'+s+'">← CHOI HYEJUNG</a><nav class="sitenav" aria-label="사이트 메뉴">'+links('')+'</nav></header>')}
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',run);else run();
})();
