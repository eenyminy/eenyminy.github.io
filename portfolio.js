(() => {
  'use strict';
  const data = window.PORTFOLIO_DATA;
  if (!data) return;
  const { projects, sprites, models, modelCounts, imageSizes = {} } = data;
  projects.sort((a,b)=>Number(a.workRow.no)-Number(b.workRow.no));
  const $ = (id) => document.getElementById(id);
  const esc = (value = '') => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const projectDialog = $('project-dialog');
  const lightbox = $('lightbox');
  const categoryNames = {brand:'브랜드 그래픽 시스템',graphic:'상품 그래픽',textile:'텍스타일',data:'기획·데이터',touchpoint:'브랜드 제작물'};
  let filter = 'all', view = 'list', indexLimit = Infinity, search = '';
  let gallery = [], galleryIndex = 0, savedY = 0, homeHash = '#work', opener = null;
  let activeRoute = '', closing = false;
  const observedImages = new WeakSet();
  let assetId = 0;

  function normalizeRef(ref) { if(typeof ref==='string' && ref.startsWith('{')) {try{return JSON.parse(ref);}catch{}} return typeof ref === 'string' && /^\d+$/.test(ref) ? +ref : ref; }
  function imageInfo(ref) {
    ref = normalizeRef(ref);
    if (typeof ref === 'object') {
      if(ref.file && ref.crop){const [w,h]=imageSizes[ref.file];const [x,y,cw,ch]=ref.crop;return {file:ref.file,fullW:w,fullH:h,x,y,w:cw,h:ch};}
      if (ref.model) {
        const one = `lk/${ref.model.toLowerCase()}/${String(ref.look).padStart(2,'0')}.jpg`;
        if (imageSizes[one]) return {file:one, w:imageSizes[one][0], h:imageSizes[one][1], simple:true};
        const file = `lk/${ref.model.toLowerCase()}.jpg`, count = modelCounts[ref.model];
        const [w,h] = imageSizes[file] || [count * 900,1200];
        return {file, fullW:w, fullH:h, x:(w/count)*ref.look, y:0, w:w/count, h};
      }
      if (ref.tile) {
        const [w,h] = imageSizes[ref.tile] || [3000,2124];
        return {file:ref.tile, fullW:w,fullH:h,x:(ref.index%ref.cols)*w/ref.cols,y:Math.floor(ref.index/ref.cols)*h/ref.rows,w:w/ref.cols,h:h/ref.rows};
      }
    }
    const name = typeof ref === 'number' ? String(ref).padStart(3,'0') + '.jpg' : ref;
    const region = data.assetRegions?.[name];
    if(region)return imageInfo(region);
    const standalone = data.assetFiles?.[name];
    if(standalone){const size=imageSizes[standalone];return {file:standalone,w:size[0],h:size[1],simple:true,original:name};}
    if (sprites[name]) {
      const [file,y,h,H] = sprites[name];
      return {file,fullW:1000,fullH:H,x:0,y,w:1000,h};
    }
    const size = imageSizes[name] || [1000,750];
    return {file:name,w:size[0],h:size[1],simple:true};
  }
  function asset(ref, alt = '', eager = false, fit = 'meet') {
    const a = imageInfo(ref), src = `img/${a.file}${data.assetVersions?.[a.file]?`?v=${data.assetVersions[a.file]}`:""}`;
    if (a.simple) return `<span class="asset" style="aspect-ratio:${a.w}/${a.h}"><img class="asset-img" src="${esc(src)}" ${a.original?`data-original-src="img/${esc(a.original)}"`:""} alt="${esc(alt)}" loading="${eager?'eager':'lazy'}" decoding="async" width="${a.w}" height="${a.h}"></span>`;
    const cropId = `asset-crop-${++assetId}`;
    return `<span class="asset" style="aspect-ratio:${a.w}/${a.h}"><svg class="asset-sprite" viewBox="${a.x} ${a.y} ${a.w} ${a.h}" preserveAspectRatio="xMidYMid ${fit}" role="img" aria-label="${esc(alt)}" style="display:block;width:100%;height:100%;overflow:hidden"><defs><clipPath id="${cropId}"><rect x="${a.x}" y="${a.y}" width="${a.w}" height="${a.h}"/></clipPath></defs><image ${eager?'href':'data-image-src'}="${esc(src)}" width="${a.fullW}" height="${a.fullH}" x="0" y="0" clip-path="url(#${cropId})"/></svg></span>`;
  }
  document.addEventListener('error',event=>{const img=event.target;if(img instanceof HTMLImageElement && img.dataset.originalSrc){const source=img.dataset.originalSrc;delete img.dataset.originalSrc;img.src=source;}},true);
  const imageObserver = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        const image = entry.target;
        image.setAttribute('href', image.dataset.imageSrc);
        image.removeAttribute('data-image-src');
        imageObserver.unobserve(image);
      }
    });
  }, {rootMargin:'700px 0px'});
  function hydrateImages(root = document) {
    root.querySelectorAll('[data-image]').forEach(el => {
      el.innerHTML = asset(normalizeRef(el.dataset.image), el.dataset.alt || '', el.closest('.hero') !== null, el.closest('.hero-fashion,.work-visual,.opening-photo') ? 'slice' : 'meet');
      delete el.dataset.image;
    });
    root.querySelectorAll('[data-model]').forEach(el => {
      el.innerHTML = asset({model:el.dataset.model,look:+el.dataset.look || 0}, `${el.dataset.model} AI 비주얼`, el.closest('.hero') !== null, el.dataset.fit || 'slice');
      delete el.dataset.model;
    });
    root.querySelectorAll('[data-image-src]').forEach(el => {
      if (!observedImages.has(el)) { imageObserver.observe(el); observedImages.add(el); }
    });
  }

  function renderIndex() {
    const compact=str=>String(str).toLowerCase().replace(/[\s·×.—-]/g,'');
    const terms=search.trim().split(/\s+/).filter(Boolean).map(compact);
    const selected=projects.filter(p=>!p.merged&&(filter==='all'||(filter==='design'?['brand','graphic'].includes(p.category):filter==='touchpoint'?p.customerTouchpoint:p.category===filter))&&terms.every(term=>compact([p.brand,p.title,p.season,p.tech,...Object.values(p.workRow)].join(' ')).includes(term)));
    $('index-title').textContent='Work';$('index-total').textContent=projects.length;
    $('project-index').className='work-table-scroll';
    $('project-index').innerHTML=`<table class="work-table"><caption class="sr-only">프로젝트 목록 — 이름, 브랜드, 분야와 연도</caption><thead><tr><th scope="col">No.</th><th scope="col">Name</th><th scope="col">Brand</th><th scope="col">Category</th><th scope="col">Year</th></tr></thead><tbody>${selected.map(p=>{const r=p.workRow;return `<tr><td>${esc(r.no)}</td><td><a class="work-row-link" href="#project/${p.id}" aria-label="${esc(r.brand+' / '+r.name+' 상세 보기')}">${esc(r.name)}</a></td><td>${esc(r.brand)}</td><td>${esc(r.category)}</td><td>${esc(r.year)}</td></tr>`;}).join('')}</tbody></table>`;
    $('filter-result').textContent=`${selected.length}개 프로젝트`;
    $('index-empty').hidden=selected.length>0;$('load-more').hidden=true;
    updateNavigation();
  }
  document.querySelectorAll('[data-filter]').forEach(button => button.addEventListener('click', () => {
    filter = button.dataset.filter; indexLimit = Infinity;
    document.querySelectorAll('[data-filter]').forEach(b => b.setAttribute('aria-pressed',String(b === button)));
    renderIndex();
  }));
  $('project-search').addEventListener('input',event=>{search=event.target.value;indexLimit=Infinity;renderIndex();});
  function openProjectIndex(category) {
    if(projectDialog.open)closeDialog(false);
    filter=category;search='';indexLimit=Infinity;$('project-search').value='';
    document.querySelectorAll('[data-filter]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.filter===filter)));
    renderIndex();closeMenu();history.pushState(null,'','#all-work');
    $('all-work').scrollIntoView({behavior:'instant'});
    $('index-title').focus({preventScroll:true});
    if(!reducedMotion.matches)$('project-index').animate([{opacity:.25},{opacity:1}],{duration:220,easing:'ease-out'});
  }
  document.querySelectorAll('[data-view]').forEach(button => button.addEventListener('click', () => {
    view = button.dataset.view;
    document.querySelectorAll('[data-view]').forEach(b => b.setAttribute('aria-pressed',String(b === button)));
    renderIndex();
  }));
  $('load-more').addEventListener('click', () => { indexLimit += 6; renderIndex(); });

  function figure(ref, caption = '', className = '', extra = '') {
    const index = gallery.push({ref,caption}) - 1;
    return `<figure class="gallery-figure ${className}" ${extra}><button type="button" class="image-button" data-lightbox="${index}" aria-label="${esc(caption || '작품 이미지')} 확대 보기">${asset(ref,caption || '작품 이미지')}</button>${caption?`<figcaption class="image-caption"><span>${esc(caption)}</span></figcaption>`:''}</figure>`;
  }
  function sectionHead(label,title,copy = '') {
    return `<div class="case-section-head"><div><span class="case-section-label">${esc(label)}</span><h2>${title}</h2></div>${copy?`<p>${copy}</p>`:''}</div>`;
  }
  function caseFacts(role,season,subtitle,meta={}) {
    const plain=String(subtitle||'').replace(/<[^>]+>/g,' ').trim();
    const rows=[['Season',meta.season||season],['Role',meta.role||role],['Contribution',meta.contribution||role],['Technique',meta.technique||'—'],['Concept',meta.concept||plain||'—']];
    return `<table class="case-facts"><caption class="sr-only">담당 역할과 기여도</caption><colgroup><col class="facts-label-col"><col></colgroup><tbody>${rows.map(([k,v])=>`<tr><th scope="row">${k}</th><td>${esc(v)}</td></tr>`).join('')}</tbody></table>`;
  }
  function caseHeader(kicker,title,subtitle,role,season,note,meta={}) {
    return `<div class="case-shell"><div class="case-bar"><button type="button" class="case-back" data-close-case>작업으로 돌아가기</button><a href="#top" class="case-bar-title" data-close-case>eenyminy / ${esc(kicker)}</a><button type="button" class="close-button" data-close-case>닫기 <span aria-hidden="true">×</span></button></div><div class="page-width"><div class="case-top"><div class="case-heading"><span class="case-kicker">${esc(kicker)}</span><h1 id="case-title" tabindex="-1">${title}</h1>${subtitle?`<p class="case-subtitle">${subtitle}</p>`:''}</div><div class="case-facts-block">${caseFacts(role,season,subtitle,meta)}${note?`<p class="case-note">${note}</p>`:''}</div></div></div>`;
  }
  function caseNav(items) {
    return `<nav class="case-anchor-nav" aria-label="이 프로젝트의 구성">${items.map(([id,text])=>`<a href="#case-${id}" data-case-anchor="case-${id}">${text}</a>`).join('')}</nav><div class="page-width case-body">`;
  }
  function caseFooter(id) {
    const list=projects.filter(p=>!p.merged), index = list.findIndex(p => p.id === id), next = list[(index+1+list.length)%list.length];
    return `<footer class="case-footer"><button type="button" class="case-list-back" data-close-case>작업 목록으로 돌아가기</button><a href="#project/${next.id}"><small>NEXT PROJECT</small><strong>${esc(next.brand)}</strong></a></footer></div></div>`;
  }
  function naturalGallery(refs,captions=[],cols='',limit=0,key='') {
    const figures=refs.map((ref,i)=>figure(ref,captions[i]||'', '', limit && i>=limit ? 'hidden' : '')).join('');
    return `<div class="gallery-grid ${cols}" ${key?`data-more-gallery="${key}"`:''}>${figures}</div>${limit&&refs.length>limit?`<button type="button" class="load-more" data-more="${key}" data-step="${limit}">이미지 더 보기 <span aria-hidden="true">＋</span></button>`:''}`;
  }
  function editorialGallery(refs,captions=[]) {
    return `<div class="lookbook-editorial">${refs.map((ref,i)=>{const info=imageInfo(ref);return figure(ref,captions[i]||'',info.w/info.h>1.25?'landscape':'');}).join('')}</div>`;
  }

  const aiSystemStories={
    casting:[['문제','다양한 룩에서도 같은 모델의 얼굴과 체형을 유지해야 함.'],['방법','인물 기준을 정하고 착장·장면을 확장해 모델별로 정리.'],['결과','모델 14명과 각 인물의 룩을 캐스팅북으로 구성.']],
    dashboard:[['문제','랭킹 데이터를 상품 기획에 활용할 비교 기준이 필요함.'],['방법','무신사 랭킹을 분류·비교하는 대시보드를 AI로 설계·제작.'],['결과','아이템·가격대와 월간 상품 기획을 함께 검토하는 화면으로 구현.']],
    site:[['문제','브랜드·시즌별 작업을 한곳에서 검토할 정리 구조가 필요함.'],['방법','AI와 함께 기획·코드 작성·반응형 화면 구현 및 수정.'],['결과','검색·필터·롤링 상세·모델북을 연결한 포트폴리오 사이트 제작.']]
  };
  function systemFlow(id){return `<dl class="system-flow">${aiSystemStories[id].map(([k,v])=>`<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>`;}
  function natAssetsBoard(){
    const b=data.natBrandAssets;
    return `<section class="case-section brand-assets-board" id="case-assets"><div class="brand-assets-heading"><span class="kicker">N.A.T / 27SS</span><h2>BRAND ASSETS</h2><p>${esc(b.description)}</p></div>
      <div class="nat-asset-sequence"><div class="nat-asset-cell nat-asset-slogan"><h3>Slogan</h3><p>${esc(b.slogan)}</p></div>
      <figure class="nat-asset-cell nat-asset-symbol"><figcaption>Symbol</figcaption><img src="img/nat/symbol.png" alt="N.A.T 해·초승달 결합 심볼 원본"></figure>
      <figure class="nat-asset-cell nat-asset-signature"><figcaption>Signature</figcaption><img src="img/nat/signature.png" alt="Now and tomorrow 시그니처 원본"></figure>
      <figure class="nat-asset-cell nat-asset-story"><figcaption>Story symbol</figcaption><img src="img/nat/story.png" alt="해·달·고양이를 전개한 스토리 심볼 원본"></figure>
      <div class="nat-asset-cell nat-asset-colors"><h3>Color</h3><div class="nat-color-swatches">${b.colors.map(([name,hex])=>`<div><span style="background:${hex}"></span><small>${name}<br>${hex}</small></div>`).join('')}</div></div>
      <div class="nat-asset-cell nat-asset-rules"><h3>Core rules</h3><p class="asset-rule-note">라벨·행택 적용 기준</p><ul>${b.rules.map(x=>`<li>${esc(x)}</li>`).join('')}</ul></div></div>
      <div class="nat-credit-split"><div><h3>Brand Direction <span>(Creative Director)</span></h3><p>${esc(b.direction)}</p></div><div><h3>Visual Design <span>(최혜정)</span></h3><p>${esc(b.visual)}</p></div></div></section>`;
  }

  function natCase(){return magazineNat();}

  const sourceArtSections = {
    'oh-vd':{t:'ORIGINAL ARTWORK',sub:'2025 / HOTEL LOOKBOOK',art:true,items:[['ed/vd-art-0.webp','협업 그래픽 · 레터링과 장식 모티프'],['ed/vd-art-1.webp','협업 그래픽 · 빈티지 핑크'],['ed/vd-art-2.webp','협업 그래픽 · 레이스 패턴'],['ed/vd-art-3.webp','브랜드 레터링 조합']]},
    'oh-vd24':{t:'ORIGINAL ARTWORK',sub:'2024 / PINK EDITION',art:true,items:[['ed/vd-art-6.webp','협업 상품 그래픽 · 질감과 레터링'],['ed/vd-art-5.webp','Ordinary Holiday · 아웃라인 레터링'],['ed/vd-tag.webp','협업 상품 그래픽 · 질감 전개'],['ed/vd-art-4.webp','Ordinary Holiday × Von Dutch · 콜라보 택']]}
  };
  function curatedCase(p){
    const e=window.PORTFOLIO_EDITION[p.id];
    let html=caseHeader(e.kicker,e.title,e.subtitle,p.role,p.season,e.note,p.caseMeta);
    html+=caseNav(e.sections.map(s=>[s.id,s.nav || s.title.replace(/<br\s*\/?>/g,' ').replace(/<[^>]+>/g,'').replace(/\.$/,'')]));
    for(const s of e.sections){
      html+=`<section class="case-section curated-section layout-${s.layout}" id="case-${s.id}">${sectionHead(s.label,s.title,esc(s.copy))}`;
      const refs=s.refs,caps=s.caps;
      if(s.layout==='spread'||s.layout==='art-product')html+=editorialGallery(refs,caps);
      else if(s.layout==='archive')html+=`<details class="artwork-details"><summary>부위별 도안 ${refs.length}장 펼쳐 보기</summary>${naturalGallery(refs,caps,'three')}</details>`;
      else html+=`<div class="curated-gallery ${s.layout}">${refs.map((ref,i)=>figure(ref,caps[i]||'제작 도안')).join('')}</div>`;
      html+='</section>';
    }
    if(e.appendExisting){
      const refs=(p.secs||[]).filter(s=>!/^MOOD$|KNIT JACQUARD/.test(s.t)).flatMap(s=>s.items);
      html+=`<section class="case-section"><details class="artwork-details"><summary>꼬모니노즈의 다른 상품 그래픽 보기</summary>${naturalGallery(refs.map(r=>r[0]),refs.map(r=>r[1]),'three',12,'cm-more')}</details></section>`;
    }
    if(e.appendArchive){
      for(const sec of (p.secs||[]).filter(sec=>/2025 FW/.test(sec.t))){
        html+=`<section class="case-section"><details class="artwork-details"><summary>2025 FW 그래피티 레터링 보기</summary>${naturalGallery(sec.items.map(r=>r[0]),sec.items.map(r=>r[1]),'three',12,'op-fw')}</details></section>`;
      }
    }
    return html+caseFooter(p.id);
  }

  function generalCase(p) {
    if(p.collageSpreads)return textileCollageCase(p);
    const textile=p.category==='textile', analytics=p.category==='data';
    const role=p.role;
    const note=p.id==='seowoo'?'담당: CI 심볼·워드마크, 브랜드 가이드라인, 응용 시안 디자인. 명함·사인·웹 화면은 적용 예시 시안이고, 연락처와 이름은 예시 문구입니다.':analytics?'공개 랭킹을 분석해 상품 구성·소재·컬러를 제안한 기획 시뮬레이션입니다.':textile?'담당: 텍스타일 패턴 개발과 컬러웨이. 상품 이미지는 패턴의 적용 맥락을 보여주는 기존 자료입니다.':'담당: 상품 그래픽 디자인'+(p.brand.includes('VON DUTCH')?' 및 협업 로고. 상세페이지는 레이아웃 보조 작업입니다.':'.')+' 브랜드 룩북과 상품 사진은 그래픽의 적용 맥락을 보여주는 기존 자료입니다.';
    if(analytics){
      const D=[['dash26','무신사 전체'],['dashod','아웃도어'],['dashkids','아동복']];
      const sec=(p.secs||[])[0]||{items:(p.imgs||[]).map(r=>[r,''])};
      const refs=sec.items.map(x=>x[0]),caps=sec.items.map(x=>x[1]);
      let h=`<div class="case-shell"><div class="case-bar"><button type="button" class="case-back" data-close-case>작업으로 돌아가기</button><a href="#top" class="case-bar-title" data-close-case>eenyminy / MD DASHBOARD</a><button type="button" class="close-button" data-close-case>닫기 <span aria-hidden="true">×</span></button></div><nav class="dash-menu" aria-label="MD 대시보드 선택"><span class="dash-menu-k">MD 대시보드</span>${D.map(([id,t])=>`<a href="#project/${id}" class="${id===p.id?'on':''}"${id===p.id?' aria-current="page"':''}>${t}</a>`).join('')}</nav><div class="page-width dash-page">`;
      h+=`<div class="dash-top"><span class="case-kicker">MARKET RESEARCH · AI로 만든 MD 대시보드 3종</span><h1 id="case-title" tabindex="-1">${esc(p.title)}</h1><p class="dash-lead">${esc(p.caseMeta?.contribution||'')}</p></div>`;
      let n=0;(p.secs&&p.secs.length?p.secs:[sec]).forEach((S,si)=>{h+=`<section class="case-section" id="case-s${si}">${si?`<div class="dash-sec-h"><h2>${esc(S.t)}</h2><p>${esc(S.sub||'')}</p></div>`:''}<div class="dash-roll">${S.items.map(([r,c])=>{n++;return `<div class="dash-step"><span class="dash-no">${String(n).padStart(2,'0')}</span>${figure(r,c||'')}</div>`}).join('')}</div></section>`});
      const m=p.caseMeta||{};
      h+=`<dl class="dash-meta">${[['Role',m.role],['Technique',m.technique],['Concept',m.concept],['Data',p.tech]].filter(x=>x[1]).map(([a,b])=>`<dt>${a}</dt><dd>${esc(b)}</dd>`).join('')}</dl><p class="case-note">${esc(note)} 실제 대시보드는 데이터 용량이 커서 화면 캡처로 소개합니다.</p></div>`;
      return h+caseFooter(p.id);
    }
    let html=caseHeader(p.brand,esc(p.title),esc(p.tech),esc(role),p.id==='texworld'?'2022.12 – 2024.02':p.season,note,p.caseMeta);
    let sections=[...(p.secs||[])];
    const sourceArt=sourceArtSections[p.id];if(sourceArt){const at=sections.findIndex(s=>/LOOKBOOK/.test(s.t));sections.splice(at<0?0:at+1,0,sourceArt);}
    if(p.book)sections=[{t:'TEXTILE PORTFOLIO BOOK',sub:'기존 텍스타일 작업집',items:[]}];
    if(!sections.length)sections=[{t:'GRAPHIC / PRODUCT',sub:p.tech,items:(p.imgs||[]).map(ref=>[ref,''])}];
    let contents=[];
    if(textile){contents=[['s0',p.book?'텍스타일 작업집':'패턴·상품 적용']];const process=sections.findIndex(s=>/PROCESS/.test(s.t));if(process>0)contents.push([`s${process}`,'작업 과정']);}
    else if(analytics)contents=[['s0','대시보드 화면']];
    else{const mood=sections.findIndex(s=>/LOOKBOOK|^MOOD$/.test(s.t));if(mood>=0)contents.push([`s${mood}`,'룩북']);const detail=sections.findIndex((s,i)=>i!==mood&&!s.art);if(detail>=0)contents.push([`s${detail}`,'상품 그래픽·디테일']);const original=sections.findIndex(s=>s.art);if(original>=0)contents.splice(1,0,[`s${original}`,'그래픽 원본']);}
    if(p.contents)contents=p.contents;
    html+=caseNav(contents);
    for(let i=0;i<sections.length;i++){
      const sec=sections[i], refs=sec.items.map(item=>item[0]), captions=sec.items.map(item=>item[1]);
      const sectionTitle=sec.t==='LOOKBOOK'?'룩북':sec.t==='MOOD'?'브랜드 무드':sec.t==='ORIGINAL ARTWORK'?'그래픽 원본':sec.t;
      html+=`<section class="case-section" id="case-${sec.id||`s${i}`}">${sectionHead(sec.sub||p.season,esc(sectionTitle),'')}`;
      if(sec.art){html+=`<div class="original-art-gallery">${naturalGallery(refs,captions)}</div>`;}else if(p.book){
        const pages=p.bookPages || ['bk/c0.jpg','bk/p1.jpg','bk/c1.jpg'];html+=naturalGallery(pages,[],'',18,'textile-book');
      }else if(/LOOKBOOK|^MOOD$/.test(sec.t))html+=editorialGallery(refs,captions);
      else if(analytics)html+=`<div class="dash-roll">${refs.map((r,k)=>`<div class="dash-step"><span class="dash-no">${String(k+1).padStart(2,'0')}</span>${figure(r,captions[k]||'')}</div>`).join('')}</div>`;
      else html+=naturalGallery(refs,captions,analytics?'':refs.length>10?'three':'',refs.length>18?18:0,`section-${i}`);
      html+='</section>';
    }
    if(analytics){html+=`<p class="case-note">${esc(note)} 실제 대시보드는 데이터 용량이 커서 화면 캡처로 소개합니다.</p>`;}
    return html+caseFooter(p.id);
  }

  // Editorial layouts share navigation and original asset rendering, not a fixed page template.
  function still(ref, caption='', className='') {
    return `<figure class="story-photo ${className}">${asset(ref,caption||'작품 이미지')}${caption?`<figcaption>${esc(caption)}</figcaption>`:''}</figure>`;
  }
  const sentence=t=>{t=String(t).toLowerCase();return t.charAt(0).toUpperCase()+t.slice(1);};
  function storyHeading(title, small='') {
    return `<div class="story-heading"><h2>${title}</h2>${small?`<p>${esc(small)}</p>`:''}</div>`;
  }
  function storySpread(refs,caps=[],style='offset') {
    return `<div class="story-spread spread-${style}">${refs.map((ref,i)=>still(ref,caps[i]||'',`photo-${i+1}`)).join('')}</div>`;
  }
  function storySequence(refs,caps=[],flavour='fashion') {
    let html='';
    for(let i=0;i<refs.length;){
      const info=imageInfo(refs[i]);
      if(info.w/info.h>1.4){html+=storySpread([refs[i]],[caps[i]||''],'wide');i++;continue;}
      const remaining=refs.length-i;
      const style=flavour==='sport'?(['pair','wide','offset'][Math.floor(i/2)%3]):(['offset','pair','quiet','wide'][Math.floor(i/2)%4]);
      const n=style==='wide'||remaining===1?1:2;
      html+=storySpread(refs.slice(i,i+n),caps.slice(i,i+n),style);i+=n;
    }
    return html;
  }
  function magazineHeader(p,title,theme='',subtitle='') {
    const role=p.id==='seowoo'?'CI Design':p.category==='textile'?'Textile Design':p.category==='touchpoint'?'Graphic Design':'Graphic Design';
    return caseHeader(p.brand,title,subtitle,role,p.season,'',p.caseMeta).replace('class="case-shell"',`class="case-shell magazine ${theme}"`);
  }
  function storyCredit(p,note='') {
    return `<p class="story-credit">${esc(p.role)} · ${esc(p.season)}${note?`<br>${esc(note)}`:''}</p>`;
  }
  function hotelCase(p){
    let html=magazineHeader(p,'Ordinary Holiday<br>× Von Dutch','theme-hotel','Hotel lookbook · 2025 SS');
    html+=caseNav([['hotel','25SS Hotel'],['diary','Hotel diary'],['collection','Collection'],['pink','24FW Pink edition']]);
    html+=`<section class="case-section hotel-opening" id="case-hotel"><img class="hotel-signature" src="img/ed/oh-script.png" alt="Ordinary Holiday 원본 레터링">${still(8,'','hotel-small')}${still(71,'','hotel-large')}<span class="hotel-season">2025 SS</span></section>`;
    html+=`<section class="case-section hotel-lace-spread">${still(3,'','hotel-campaign')}<div class="hotel-lace">${asset('ed/oh-lace.png','Von Dutch 원본 레이스 그래픽')}<p>Ordinary Holiday<br>× Von Dutch</p></div></section>`;
    html+=`<section class="case-section">${storySpread(['oh/vd_lb_halter.jpg'],['홀터 셋업 · 9컷'],'wide')}${storySpread([4],[],'quiet')}${storySpread([6],[],'quiet')}${storySpread([54,'oh/vd_lb_pants.jpg'],[],'offset')}</section>`;
    html+=`<section class="case-section" id="case-diary">${storyHeading('Hotel diary.','2025 SS · 룩북')}${storySpread(['oh/vd25_tube.jpg','oh/vd25_tank.jpg'],[],'pair')}${storySpread(['oh/vd25_cap_trio.jpg'],[],'wide')}${storySpread(['oh/vd25_crack_tee.jpg','oh/vd25_lace.jpg'],[],'offset')}${storySpread(['oh/vd25_pants_trio.jpg'],[],'wide')}${storySpread(['oh/vd25_beige_pants.jpg'],[],'quiet')}${storySpread(['oh/vd25_bed_trio.jpg'],[],'wide')}</section>`;
    html+=`<section class="case-section story-collection" id="case-collection">${storyHeading('The collection.','2025 SS')}`;
    for(const [i,s] of p.secs.slice(1).entries()){
      html+=`<section class="story-product-chapter">${storyHeading(sentence(esc(s.t.split(' — ')[0])),s.sub)}${storySequence(s.items.map(x=>x[0]),[],'fashion')}</section>`;
    }
    html+=`</section>`;
    const q=projects.find(x=>x.id==='oh-vd24');
    if(q){
      const book=q.secs.find(s=>/LOOKBOOK/.test(s.t));const a=sourceArtSections['oh-vd24'];
      html+=`<section class="case-section story-collection" id="case-pink">${storyHeading('Pink edition.','2024 FW · 첫 번째 협업')}${book?storySequence(book.items.map(x=>x[0]),[]):''}<section class="story-product-chapter">${storyHeading('Original lettering.')}<div class="story-art-pair">${a.items.map(x=>still(x[0],x[1])).join('')}</div></section>`;
      for(const s of q.secs.filter(s=>!/LOOKBOOK/.test(s.t))){
        if(/DETAIL PAGE/.test(s.t)){html+=`<section class="story-product-chapter">${storyHeading('Digital introduction.','상세페이지 인트로 · 레이아웃 보조')}${storySpread(s.items.map(x=>x[0]),[],'quiet')}</section>`;continue;}
        if(s.t==='PROCESS'){html+=`<details class="artwork-details"><summary>작업 과정</summary>${naturalGallery(s.items.map(x=>x[0]),[],'three')}</details>`;continue;}
        html+=`<section class="story-product-chapter">${storyHeading(sentence(esc(s.t.split(' — ')[0])),s.sub)}${storySequence(s.items.map(x=>x[0]),[])}</section>`;
      }
      html+=`</section>`;
    }
    html+=storyCredit(p,'상품 그래픽·협업 로고 디자인 / 브랜드 룩북 및 상품 사진 사용.');
    return html+caseFooter(p.id);
  }
  function natBookPanels(){
    return `<section class="case-section nat-book-panel nat-book-black" id="case-identity"><div class="nat-book-symbol"></div><span class="book-caption">NOW AND TOMORROW</span></section>
    <section class="case-section nat-book-panel nat-book-lockup"><div class="nat-book-symbol"></div><div class="nat-book-signature"></div><p>Now and tomorrow.</p></section>
    <section class="case-section nat-time-panel" id="case-system"><div class="nat-time-meta"><span>NAT Time Gradient</span><span>Day · Dusk · Night — 눌러보세요</span></div><div class="nat-label-board"><button type="button" class="nlb nlb-n" data-fx="pulse" aria-pressed="false"><span class="nlb-art"><img src="img/ed/nat-n-ink.png" alt="N 모노그램" loading="lazy"></span><span class="nlb-cap"><b>N 모노그램</b><em>N + 심볼 자수 · 최소 2cm</em></span></button><button type="button" class="nlb nlb-sym" data-fx="spin" aria-pressed="false"><span class="nlb-art"><img src="img/nat/sym_a.png" alt="심볼" loading="lazy"></span><span class="nlb-cap"><b>심볼</b><em>작은 사이즈 자수 가이드 · 심볼 3개 간격</em></span></button><button type="button" class="nlb nlb-metal" data-fx="coin" aria-pressed="false"><span class="nlb-art"><img src="img/ed/nat-metal-cutout.png" alt="금속 라벨" loading="lazy"></span><span class="nlb-cap"><b>금속 라벨</b><em>금속 원형 · 13 × 13mm</em></span></button><button type="button" class="nlb nlb-sig" data-fx="draw" aria-pressed="false"><span class="nlb-art"><img src="img/nat/sig_a.png" alt="시그니처 레터링" loading="lazy"></span><span class="nlb-cap"><b>시그니처 레터링</b><em>230 × 38.8mm · 그래픽 시그니처</em></span></button><button type="button" class="nlb nlb-main" data-fx="flip" aria-pressed="false"><span class="nlb-art"><img src="img/nat/label.jpg" alt="메인 직조라벨" loading="lazy"></span><span class="nlb-cap"><b>메인 직조라벨</b><em>직조 · 티 80×16 / 아우터 110×22mm · 마라톤 1090</em></span></button><button type="button" class="nlb nlb-pants" data-fx="flip" aria-pressed="false"><span class="nlb-art"><img src="img/nat/label_pants.jpg" alt="바지 메인 라벨" loading="lazy"></span><span class="nlb-cap"><b>바지 메인 라벨</b><em>직조 · 160 × 16mm</em></span></button><button type="button" class="nlb nlb-paper" data-fx="swing" aria-pressed="false"><span class="nlb-art"><img src="img/nat/paper_tag.png" alt="종이 택" loading="lazy"></span><span class="nlb-cap"><b>종이 택</b><em>그레이 보드지 · 블랙 왁스 끈</em></span></button><button type="button" class="nlb nlb-point" data-fx="flip" aria-pressed="false"><span class="nlb-art"><img src="img/nat/label_point.jpg" alt="포인트 라벨" loading="lazy"></span><span class="nlb-cap"><b>포인트 라벨</b><em>직조 · 60 × 35.4mm</em></span></button><button type="button" class="nlb nlb-neck" data-fx="flip" aria-pressed="false"><span class="nlb-art"><img src="img/nat/label_neck_clean.jpg" alt="뒷넥 포인트 라벨" loading="lazy"></span><span class="nlb-cap"><b>뒷넥 포인트 라벨</b><em>직조 · 83 × 10mm · 접힘 9.3mm</em></span></button></div></section>`;
  }
  function magazineNat(){
    const p=projects.find(p=>p.id==='nat');
    let html=magazineHeader(p,'<img class="nat-head-logo" src="img/nat/lb/logo_sym.png" alt="N.A.T — NOW AND TOMORROW" width="1018" height="120">','theme-nat','Brand assets · 2027 SS');
    html+=caseNav([['identity','Brandbook'],['system','Labels'],['assets','Brand assets'],['brief','Brief'],['graphics','Graphics'],['product','Collection'],['lookbook','Lookbook'],['material','Material']]);
    html+=natBookPanels();
    html+=natAssetsBoard();
    html+=`<section class="case-section nat-detail-story">${storySpread(['nat/label_neck_m.jpg','nat/tag_metal_m.jpg'],['넥라벨 적용','금속 라벨 시안'],'offset')}<a class="text-link" href="nat.html">N.A.T 브랜드북 전체 보기 ＋</a></section>`;
    if(data.natRef)html+=`<section class="case-section" id="case-brief">${storyHeading('From brief to output.','받은 무드 → 직접 그린 그래픽 → 규격 가이드')}<p class="nat-ref-note"><strong>참고 자료 · 본인 작업물이 아닙니다.</strong> 아래는 디렉터에게 받은 27SS 그래픽 무드보드입니다. 이 무드를 바탕으로 직접 레퍼런스를 찾아, 실제 상품으로 구현했을 때 더 좋을 방향으로 교체하거나 새로 개발한 그래픽을 바로 그려 컨펌받았습니다. 사진의 저작권은 각 출처에 있습니다.</p><h3 class="nat-ref-h">27SS 그래픽 무드보드 · 받은 자료</h3>${naturalGallery(data.natRef.mood,[],'three',6,'natmood')}<p class="nat-ref-arrow">↓ 이 무드에서 출발해 직접 개발한 그래픽 · 규격은 <a class="text-link" href="#project/nat-guide">브랜드 가이드라인 ＋</a></p></section>`;
    html+=`<section class="case-section" id="case-graphics">${storyHeading('Original graphics.','원본 그래픽 → AI 고스트컷 시안 · 옆으로 넘겨 보세요')}${(()=>{const extra=data.natRefWork?data.natRefWork.refs:[],ec=data.natRefWork?data.natRefWork.caps:[];const g=p.imgs.filter(r=>typeof r==='string'&&r.startsWith('nat/e/'));const G=data.natGhost||{},T=data.natTitles||{};const its=g.map(r=>({art:r,on:G[r]?G[r].on:null,ghost:!!G[r],title:T[r]||'',sub:G[r]?'원본 그래픽 + AI 고스트컷 시안':''}));its.sort((a,b)=>(b.on?1:0)-(a.on?1:0));return graphicRoll([{art:'nat/sig_crack.jpg',title:'시그니처 레터링 · 크랙'},{art:'nat/sym_var.jpg',title:'심볼 베리에이션'},...its.filter(x=>x.on),...extra.map((r,i)=>({art:r,sub:ec[i]||''})),...its.filter(x=>!x.on)]);})()}</section>`;
    html+=`<section class="case-section" id="case-product">${storyHeading('The collection.','2027 SS · 상품 개발 시안')}<p class="nat-origin-note">상품마다 제안 출처를 표기했습니다. <b>본인 제안</b>은 직접 레퍼런스를 찾아 그래픽을 개발한 상품, <b>디렉터 레퍼런스 기반 제안</b>은 받은 레퍼런스를 바탕으로 그래픽을 개발한 상품입니다.</p>`;
    const productBlock=(product)=>`<section class="nat-product-story"><div class="nat-product-caption"><h3>${esc(product.name)}</h3><span>2027 SS · ${product.origin==='ref'?'디렉터 레퍼런스 기반 제안':'본인 제안'}</span></div><div class="nat-product-pair">${product.refs.map((r,j)=>still(r,j===0?'Front':'Back')).join('')}</div></section>`;
    const featured=[21,18,28].map(tile=>p.productStories.find(x=>x.tile===tile)).filter(Boolean);
    html+=`<div class="nat-featured-products">${featured.map(productBlock).join('')}</div>`;
    html+=`<div class="nat-group-heading"><h2>NAT. 27SS</h2><p>기획상품 · 반팔 2종</p></div><div class="nat-planning-pair">${p.planningProducts.map((x,i)=>still(x.refs[0],i===0?'A · Now and tomorrow':'B · Wear NOW, Keep for TOMORROW.')).join('')}</div>`;

    const womenList=p.productStories.filter(x=>x.group==='women');
    const restList=p.productStories.filter(x=>x.group!=='women'&&![21,18,28].includes(x.tile));
    html+=`<details class="artwork-details"><summary>컬렉션 더 보기 · 여성 ${womenList.length} · 그 외 ${restList.length}</summary><section class="nat-women-group"><div class="nat-group-heading"><h2>Women</h2><p>여성전용 · ${womenList.length} styles</p></div><div class="nat-women-products">${womenList.map(productBlock).join('')}</div></section><div class="nat-group-heading"><h2>More from the collection.</h2><p>2027 SS · 상품 그래픽</p></div><div class="nat-archive-products">${restList.map(productBlock).join('')}</div></details></section>`;
    html+=`<section class="case-section nat-lookbook" id="case-lookbook"><img class="nat-lb-logo" src="img/nat/lb/logo.png" alt="NOW AND TOMORROW — Wear NOW, Keep for TOMORROW." width="1600" height="308">${storyHeading('Worn, then styled.','2027 SS 화보 · 직접 그린 NAT.gallery 그래픽을 래글런 롱슬리브에 올리고, 같은 공간에서 착장·디테일·플랫레이까지 이어 찍었어요 (AI 화보)')}${storySpread(['nat/lb/spread.jpg'],['백 그래픽 · 컬러웨이 2종'],'wide')}<p class="rl-cap"><a href="#ai-lookbook" style="color:inherit;text-decoration:underline">상세페이지 롤링으로 보기 — AI 비주얼 →</a></p><p class="aiw-note">인물·공간은 AI 생성 이미지이며, 그래픽은 직접 작업한 원본입니다.</p></section>`;
    html+=`<section class="case-section" id="case-material"><details class="artwork-details"><summary>소재·제작 가이드</summary><div class="nat-wear-story">${storySpread(['ed/nat-wear-1.webp','ed/nat-wear-9.webp'],['AI 착장 시안','AI 착장 시안'],'offset')}</div>${naturalGallery(['nat/c/ai_pacman.jpg','nat/c/ai_cat.jpg','nat/c/size.jpg','nat/c/spec.jpg'],['소재 표현 시안','소재 표현 시안','실제 규격','작업지시서'])}</details></section>${storyCredit(p,'브랜드 그래픽 및 2027 SS 개발 프로젝트. 착장 이미지는 AI 합성 시안입니다.')}`;
    return html+caseFooter('nat');
  }
  function magazineCurated(p){
    const e=window.PORTFOLIO_EDITION[p.id];
    const theme=p.id==='lilcherry'?'theme-cherry':p.id==='oh-invite'?'theme-invite':p.id==='ee-open'?'theme-retail':p.id==='cmnz'||p.id==='ninoz-27'?'theme-como':p.id==='ai-work'?'theme-ai':p.id==='odp-27'?'theme-odp':p.id==='nat-guide'?'theme-natg':'theme-ocean';
    let html=magazineHeader(p,e.title,theme);
    const ordered=e.order?e.order.map(id=>e.sections.find(s=>s.id===id)).filter(Boolean).concat(e.sections.filter(s=>!e.order.includes(s.id))):e.sections;
    const chapterNav=e.nav||ordered.filter(s=>s.layout!=='archive').map(s=>[s.id,s.nav||s.label]);
    html+=caseNav(chapterNav);
    if(p.id==='cmnz')html+=`<section class="case-section case-cover">${storySpread([p.cover,'cm/fw25_lb1.jpg'],[],'offset')}</section>`;
    const renderSec=(s,i)=>{let html='';
      if(s.id==='proposal'){
        html+=`<section class="case-section" id="case-proposal"><details class="artwork-details"><summary>레터링 개발 과정</summary>${naturalGallery(s.refs,s.caps)}</details></section>`;return html;
      }
      const refs=s.refs,caps=s.caps||[];
      const title=s.id==='wear'?'Worn in real life.':s.id==='knit'?'The knit story.':s.id==='poster'?'In store.':s.id==='invitation'?'You’re invited.':s.title;
      html+=`<section class="case-section story-chapter ${s.layout==='art'?'art-chapter':''}" id="case-${s.id}">${['ai-work','nat-guide'].includes(p.id)?`<p class="ai-step-label">${esc(s.label)}</p>`+storyHeading(title,s.copy):i?storyHeading(title):''}`;
      if(s.layout==='note'){html+=`<dl class="system-flow ai-limits">${s.points.map(([k,v])=>`<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl></section>`;return html;}
      if(s.layout==='archive'||s.id==='production')html+=`<details class="artwork-details"><summary>제작 원본 보기</summary>${naturalGallery(refs,caps,'three')}</details>`;
      else if(s.layout==='art')html+=`<div class="story-art-pair">${refs.map((r,j)=>still(r,caps[j]||'')).join('')}</div>`;
      else if(s.layout==='knit')html+=storySpread([refs[0]],['고객 착용 스냅 / 무신사'],'quiet')+storySpread(refs.slice(1,3),[],'pair')+storySpread([refs[3]],['Beige'],'quiet');
      else if(s.layout==='technical')html+=`<div class="story-technical">${refs.map((r,j)=>still(r,caps[j]||'')).join('')}</div>`;
      else if(s.layout==='art-product')html+=storySpread(refs,caps,'pair');
      else if(s.layout==='wide'||s.layout==='single')html+=storySpread(refs,caps,'quiet');
      else html+=storySequence(refs,caps,p.id==='ee-open'?'retail':'fashion');
      html+='</section>';
    return html;};
    ordered.filter(s=>!s.after).forEach((s,i)=>{html+=renderSec(s,i);});
    if(e.appendExisting){
      if(e.appendHeading)html+=`<section class="case-section" id="case-products">${storyHeading(e.appendHeading[0],e.appendHeading[1])}</section>`;
      const other=p.secs.filter(s=>!/^MOOD$|KNIT JACQUARD/.test(s.t));
      for(const s of other){
        const detail=s.applicationDetails;
        const details=detail?`<div class="cmnz-application-details cmnz-details-${detail.kind}" id="case-${detail.id}">${detail.items.map(([ref,caption],i)=>still(ref,caption,i?'folded-label':'primary-label')).join('')}</div>`:'';
        html+=`<section class="case-section story-product-chapter">${storyHeading(sentence(esc(s.t.split(' — ')[1]||s.t)),s.sub)}${storySequence(s.items.map(x=>x[0]),[])}${details}</section>`;
      }
    }
    ordered.filter(s=>s.after).forEach(s=>{html+=renderSec(s,1);});
    if(e.appendArchive){
      for(const s of p.secs.filter(s=>/2025 FW/.test(s.t)))html+=`<section class="case-section" id="case-fw25">${storyHeading('Graffiti lettering.','2025 FW')}${storySequence(s.items.slice(0,6).map(x=>x[0]),[])}<details class="artwork-details"><summary>그래피티 레터링 상품 더 보기</summary>${naturalGallery(s.items.slice(6).map(x=>x[0]),[],'three')}</details></section>`;
    }
    return html+storyCredit(p,e.note)+caseFooter(p.id);
  }
  function golaCase(p){
    let html=magazineHeader(p,'GOLA','theme-gola',p.title);
    const books=p.secs.filter(s=>s.t==='LOOKBOOK');
    const ss=p.id==='gola-w24'?projects.find(x=>x.id==='gola-ss'):null;
    html+=caseNav([['campaign','Campaign'],['collection','Collection'],...(p.halftone?[['halftone','Halftone']]:[]),...(ss?[['ss','25SS']]:[])]);
    html+=`<section class="case-section gola-intro" id="case-campaign"><div class="gola-issue"><span>${esc(p.season)}</span><p>${esc(p.title)}</p></div>${storySpread([p.cover],[],'wide')}</section>`;
    for(const [i,b] of books.entries()){
      const refs=b.items.map(x=>x[0]).filter(r=>r!==p.cover);
      html+=`<section class="case-section gola-lookbook" id="${i?'case-autumn':'case-winter'}">${i?storyHeading('Autumn.',p.season):''}${storySequence(refs,[],'sport')}</section>`;
    }
    html+=`<section class="case-section" id="case-collection">${storyHeading('GRAPHICS<br>& DETAILS.')} </section>`;
    for(const [i,s] of p.secs.filter(s=>s.t!=='LOOKBOOK').entries()){
      html+=`<section class="case-section story-product-chapter ${i%3===2?'gola-dark':''}">${storyHeading(esc(s.t.split(' — ')[1]||s.t),s.sub)}${storySequence(s.items.map(x=>x[0]),[],'sport')}</section>`;
    }
    if(p.halftone){
      html+=`<section class="case-section gola-halftone" id="case-halftone">${storyHeading('HALFTONE<br>IN MOTION.','2024 FW')}${storySpread(p.halftone[0].refs.slice(0,2),p.halftone[0].caps.slice(0,2),'offset')}${p.halftone[0].refs.length>2?storySpread(p.halftone[0].refs.slice(2),p.halftone[0].caps.slice(2),'quiet'):''}<div class="story-technical">${p.halftone[1].refs.map((r,i)=>still(r,p.halftone[1].caps[i])).join('')}</div><details class="artwork-details"><summary>전체 제작 도안</summary><div class="story-technical">${p.halftone[2].refs.map((r,i)=>still(r,p.halftone[2].caps[i])).join('')}</div></details></section>`;
    }
    if(ss){
      const bk=ss.secs.find(s=>s.t==='LOOKBOOK');
      html+=`<section class="case-section gola-lookbook" id="case-ss">${storyHeading('Summer.',ss.season)}${bk?storySequence(bk.items.map(x=>x[0]),[],'sport'):''}</section>`;
      for(const [i,s] of ss.secs.filter(s=>s.t!=='LOOKBOOK').entries()){
        html+=`<section class="case-section story-product-chapter ${i%3===2?'gola-dark':''}">${storyHeading(esc(s.t.split(' — ')[1]||s.t),s.sub)}${storySequence(s.items.map(x=>x[0]),[],'sport')}</section>`;
      }
    }
    return html+storyCredit(p)+caseFooter(p.id);
  }
  function textileCollageCase(p){
    let html=magazineHeader(p,esc(p.title),'theme-textile theme-textile-a3',esc(p.collageFormat));
    const archive=p.book?'s0':'collection';
    const reps=p.id==='eland'&&data.elandRepeats?data.elandRepeats:null;
    html+=caseNav([['lookbook','Overview'],...(reps?[['repeats','Repeats']]:[]),[archive,'A3 spreads']]);
    html+=`<section class="case-section textile-a3-overview" id="case-lookbook">${storySpread([p.cover],[],'quiet')}</section>`;
    if(reps)html+=`<section class="case-section" id="case-repeats">${storyHeading('Original repeats.','원본 리피트 파일 · 플로럴 · 트로피컬 · 반다나 · 체크 · 컬러웨이')}${graphicRoll(reps.map(r=>({art:r[0],title:r[1]})))}</section>`;
    html+=`<section class="case-section textile-a3-archive" id="case-${archive}">${storyHeading('A3 spreads.',p.collageFormat)}${naturalGallery(p.collageSpreads.map(x=>x[0]),p.collageSpreads.map(x=>x[1]),'textile-a3-gallery',p.book?12:0,'textile-a3-'+p.id)}</section>`;
    return html+storyCredit(p)+caseFooter(p.id);
  }
  function graphicRoll(items){
    const btn=(ref,cls,cap)=>{const i=gallery.push({ref,caption:cap})-1;return `<button type="button" class="image-button ${cls}" data-lightbox="${i}" aria-label="${esc(cap||'그래픽')} 확대 보기">${asset(ref,cap||'그래픽')}</button>`;};
    return `<div class="g-roll"><div class="gr-track">${items.map(it=>`<figure class="gr-item${it.on?' has-on':''}${it.ghost?' is-ghost':''}"><div class="gr-pics">${btn(it.art,'gr-art',it.sub||it.title)}${it.on?btn(it.on,'gr-on',(it.title||'')+' · 적용'):''}</div></figure>`).join('')}</div><div class="gr-ctl"><button type="button" class="gr-prev" aria-label="이전">←</button><button type="button" class="gr-next" aria-label="다음">→</button><span>옆으로 넘겨 보세요</span></div></div>`;
  }
  const rollOn={'oh/ss25_lace_art.jpg':'oh/ss25hd/lace_white.jpg','oh/ss25_doesnt_art.jpg':'oh/ss25hd/doesnt_pair.jpg','oh/ss25_logoscript_art.jpg':'oh/ss25hd/logoscript_polo.jpg'};
  function artRollItems(p){
    const out=[];
    for(const s of (p.secs||[])){
      const arts=s.items.filter(x=>typeof x[0]==='string'&&/_art\.(jpg|png|webp)$/.test(x[0]));
      if(!arts.length)continue;
      const applied=s.items.find(x=>!(typeof x[0]==='string'&&/_art\./.test(x[0])));
      arts.forEach((a,k)=>out.push({art:a[0],on:rollOn[a[0]]||(k===0&&applied?applied[0]:null),title:sentence(s.t.split(' — ')[0]),sub:(a[1]||'').replace(/ · 원본.*$/,'')}));
    }
    return out;
  }
  document.addEventListener('click',e=>{const b=e.target.closest('.gr-prev,.gr-next');if(!b)return;const t=b.closest('.g-roll').querySelector('.gr-track');t.scrollBy({left:(b.classList.contains('gr-next')?1:-1)*t.clientWidth*.7,behavior:'smooth'});});
  function magazineGeneral(p){
    if(p.collageSpreads)return textileCollageCase(p);
    if(p.category==='data'||p.book)return generalCase(p);
    let html=magazineHeader(p,esc(p.title),p.category==='textile'?'theme-textile':'theme-fashion');
    const extraBooks=(p.secs||[]).filter(s=>s.sub==='LOOKBOOK');
    const hasTrim=(p.secs||[]).some(s=>/^TRIM/.test(s.t));
    html+=p.id==='odp-27'?caseNav([['lookbook','Graphics · 2종']]):caseNav([['lookbook',p.category==='textile'?'Campaign & textile':'Lookbook'],['collection',p.category==='textile'?'Collection':'Graphics'],...(hasTrim?[['trim','Trims']]:[])]);
    if(p.id==='eland'){
      const first=p.secs[0];html+=`<section class="case-section" id="case-lookbook">${storyHeading('Snow White.','ROEM × DISNEY')}${storySpread([p.cover],[],'quiet')}${storySpread([first.items[0][0],first.items[2][0]],[],'offset')}</section>`;
    }else{
      const book=p.secs?.find(s=>/LOOKBOOK|^MOOD$/.test(s.t));
      html+=p.id==='odp-27'?`<section class="case-section" id="case-lookbook">${storySpread(p.imgs.slice(0,2),['로프 레터링 · 컬러웨이 1 네이비','로프 레터링 · 컬러웨이 2 화이트'],'offset')}${storySpread(p.imgs.slice(2),['새 라인 일러스트 · TRAVEL / PACK FOR LIFE'],'quiet')}</section>`:`<section class="case-section" id="case-lookbook">${storySequence(book?book.items.map(x=>x[0]):[p.cover],[])}</section>`;
    }
    if(extraBooks.length)html+=`<section class="case-section"><details class="artwork-details"><summary>룩북 더 보기 · ${extraBooks.map(b=>esc(b.t.split(' — ')[1]||b.t)).join(' / ')}</summary>${extraBooks.map(b=>`<h3 class="nat-ref-h">${esc(b.t)}</h3>${naturalGallery(b.items.map(x=>x[0]),b.items.map(x=>x[1]),'three')}`).join('')}</details></section>`;
    html+=`<section class="case-section" id="case-collection">${p.category==='textile'?'':storyHeading('Graphics,<br><em>artwork to product.</em>','그래픽 원본 → 상품 적용')}`;
    const roll=p.category==='textile'?[]:artRollItems(p);
    if(roll.length)html+=graphicRoll(roll)+`<details class="artwork-details"><summary>상품별 상세컷 보기</summary>`;
    const secs=(p.secs||[]).filter(s=>!(/LOOKBOOK|^MOOD$/.test(s.t))&&s.sub!=='LOOKBOOK');
    if(p.id==='oh-vd24'){
      const a=sourceArtSections[p.id];html+=`<section class="story-product-chapter">${storyHeading('Original lettering.')}<div class="story-art-pair">${a.items.map(x=>still(x[0],x[1])).join('')}</div></section>`;
    }
    for(const [i,s] of secs.entries()){
      if(p.id==='eland'&&i===0)continue;
      if(/DETAIL PAGE/.test(s.t)){html+=`<section class="story-product-chapter" id="case-digital-intro">${storyHeading('Digital introduction.','상세페이지 인트로 · 레이아웃 보조')}${storySpread(s.items.map(x=>x[0]),[],'quiet')}</section>`;continue;}
      if(s.t==='PROCESS'){html+=`<details class="artwork-details"><summary>${s.t==='PROCESS'?'작업 과정':'상세페이지 디자인'}</summary>${naturalGallery(s.items.map(x=>x[0]),[],'three')}</details>`;continue;}
      html+=`<section class="story-product-chapter" id="${/^TRIM/.test(s.t)?'case-trim':'case-s'+p.secs.indexOf(s)}">${storyHeading(p.category==='textile'?esc(s.t):sentence(esc(s.t)),s.sub)}${storySequence(s.items.map(x=>x[0]),p.category==='textile'?s.items.map(x=>x[1]):[])}</section>`;
    }
    if(roll.length)html+='</details>';
    html+='</section>';
    return html+storyCredit(p)+caseFooter(p.id);
  }
  function asCase(p){
    const e=window.PORTFOLIO_EDITION.as;
    let html=magazineHeader(p,e.title,'theme-as',e.subtitle);
    html+=caseNav([['cover','브랜드·로고'],['character','캐릭터'],['publication','교재·굿즈'],['series','캠페인'],['motion','영상·설명회'],['data','운영·결과']]);
    for(const s of e.sections){
      const r=s.refs,c=s.caps||[];
      html+=`<section class="case-section story-chapter as-${s.layout}" id="case-${s.id}">${storyHeading(esc(s.title),s.copy)}`;
      if(s.layout==='offset')html+=storySpread(r,c,'offset');
      else if(s.layout==='identity')html+=storySpread([r[0],r[1]],[c[0],c[1]],'pair')+`<div class="gallery-grid three">${r.slice(2).map((x,i)=>figure(x,c[i+2])).join('')}</div>`;
      else if(s.layout==='sheets')html+=r.map((x,i)=>storySpread([x],[c[i]],'wide')).join('');
      else if(s.layout==='series')html+=`<div class="story-technical">${r.slice(0,4).map((x,i)=>still(x,c[i])).join('')}</div>`+storySpread(r.slice(4),c.slice(4),'pair');
      else if(s.layout==='video')html+=`<figure class="as-video"><video src="${esc(r[0])}" poster="${esc(s.poster||'')}" controls playsinline muted preload="metadata"></video><figcaption>${esc(c[0]||'')}</figcaption></figure>`;
      else if(s.layout==='slides')html+=storySpread([r[0],r[1]],[c[0],c[1]],'pair')+storySpread([r[2],r[3]],[c[2],c[3]],'pair')+(r[4]?storySpread([r[4]],[c[4]],'quiet'):'');
      else if(s.layout==='four')html+=`<div class="story-technical">${r.map((x,i)=>still(x,c[i])).join('')}</div>`;
      else if(s.layout==='pair')html+=storySpread(r,c,'offset');
      else if(s.layout==='three'||s.layout==='cards')html+=`<div class="gallery-grid three">${r.map((x,i)=>figure(x,c[i])).join('')}</div>`;
      else if(s.layout==='goods')html+=storySpread([r[0]],[c[0]],'wide')+storySpread([r[1]],[c[1]],'wide')+storySpread(r.slice(2),c.slice(2),'pair');
      else html+=storySpread(r,c,s.layout==='single'?'quiet':'wide');
      html+='</section>';
    }
    return html+storyCredit(p,e.note)+caseFooter(p.id);
  }
  function magazineCase(p){
    let html=magazineCaseInner(p);
    const ex=data.extraArt&&data.extraArt[p.id];
    if(ex&&ex.length){
      const sec=`<section class="case-section" id="case-artwork">${storyHeading('Artwork archive.','실제 작업 원본(AI 파일) '+ex.length+'종 · 옆으로 넘겨 보세요')}${graphicRoll(ex.map(x=>({art:x[0],title:x[1],on:x[2]||null})))}</section>`;
      const i=html.indexOf('</section>');
      html=i>0?html.slice(0,i+10)+sec+html.slice(i+10):html+sec;
    }
    const mo=data.extraArtMore&&data.extraArtMore[p.id];
    if(mo&&mo.length){
      const sec=`<section class="case-section" id="case-artwork-more"><details class="artwork-details"><summary>원본 그래픽 더 보기 · ${mo.length}종</summary>${graphicRoll(mo.map(x=>({art:x[0],title:x[1]})))}</details></section>`;
      const j=html.lastIndexOf('<footer class="case-footer">');
      html=j>0?html.slice(0,j)+sec+html.slice(j):html+sec;
    }
    return html;
  }
  function magazineCaseInner(p){
    if(p.id==='as')return asCase(p);
    if(p.id==='seowoo')return generalCase(p);
    if(p.id==='oh-vd')return hotelCase(p);
    if(p.brand==='GOLA')return golaCase(p);
    if(window.PORTFOLIO_EDITION?.[p.id])return magazineCurated(p);
    return magazineGeneral(p);
  }

  function aiOverview() {
    let html=caseHeader('AI VISUAL / CASTING ARCHIVE','Choose your<br><em>point of view.</em>','14명의 인물, 각자의 스타일과 장면.','AI 인물 생성 · 스타일링 및 장면 구성','—','모든 인물은 AI 생성 이미지입니다. 인물의 이름과 신장·스타일은 가상 캐스팅 설정입니다.',{season:'—',role:'AI 모델 캐스팅·룩 생성 워크플로우 설계',contribution:'일관된 얼굴과 체형을 기준으로 모델 14명과 모델별 룩을 구성',technique:'AI 인물 생성 · 기준 이미지 · 착장·장면 확장 · 모델별 아카이브',concept:'같은 인물을 서로 다른 착장과 장면으로 전개.'}).replace('<dt>PERIOD</dt>','<dt>ARCHIVE</dt>');
    html+=`<div class="page-width case-body">${systemFlow('casting')}<p class="casting-intro">관심 있는 인물을 골라보세요. 각 인물의 스타일링과 장면으로 이어집니다.</p><div class="casting-mosaic expanded balanced">${models.map(m=>`<a class="cast-tile " href="#model/${m.id}" aria-label="${m.id} 모델북 ${m.count}장 보기"><img src="${esc(m.portrait)}" alt="${m.id} AI 모델" width="896" height="1200" loading="lazy"><span>${m.id}</span></a>`).join('')}<a class="cast-directory" href="#model/TOMMY"><strong>TOMMY</strong><span>룩 16컷<br>스타일링 보기 ＋</span></a></div>`;
    html+=`<section class="case-section">${sectionHead('FEATURED / TOMMY · JUHYE','AI casting.<br><em>Different scenes.</em>','서로 다른 인물의 스타일링과 장면을 소개합니다.')}<div class="lookbook-editorial">${figure({model:'TOMMY',look:2},'TOMMY / AI GENERATED')}${figure({model:'JUHYE',look:2},'JUHYE / AI GENERATED')}</div><a class="model-editorial-link" href="#model/TOMMY">TOMMY 모델북 보기 ＋</a><a class="model-editorial-link" href="#model/JUHYE">JUHYE 모델북 보기 ＋</a></section>`;
    const FIT=['화이트 티','그레이 스웨트','케이블 니트','데님 셔츠','필드 재킷','레더 재킷'];
    html+=`<section class="case-section aiw" id="aiw-fit">${sectionHead('FIT COMP CARD / HARU · HYUN','Same garment,<br><em>two bodies.</em>','같은 옷을 여성·남성 모델에게 똑같은 조명과 정면 포즈로 입혀, 기장·품·어깨선이 체형마다 어떻게 떨어지는지 비교했어요. 샘플 전에 핏을 미리 확인하는 용도예요.')}<div class="aiw-fit">${FIT.map((n,i)=>`<figure><div class="aiw-pair"><img src="img/aiw/fit${i}a.jpg" alt="HARU ${n} 핏 컴카드 (AI)" loading="lazy" width="560" height="992"><img src="img/aiw/fit${i}b.jpg" alt="HYUN ${n} 핏 컴카드 (AI)" loading="lazy" width="560" height="992"></div><figcaption><b>${n}</b><span>HARU 172 · HYUN 185</span></figcaption></figure>`).join('')}</div></section>`;
    const HM=['ELI','HARU','HYUN','KYLIE'],HT=['블랙 캡','아이보리 버킷','차콜 비니'];
    html+=`<section class="case-section aiw" id="aiw-hat">${sectionHead('HEADWEAR FIT / 3 HATS × 4 MODELS','One hat,<br><em>many faces.</em>','모자 3종을 얼굴형이 다른 모델 4명에게 씌워, 챙 깊이와 크라운 높이가 얼굴형별로 어떻게 보이는지 한 판에 비교했어요.')}<div class="aiw-hat"><span></span>${HT.map(h=>`<b>${h}</b>`).join('')}${HM.map((m,r)=>`<b class="aiw-rh">${m}</b>${HT.map((h,j)=>`<img src="img/aiw/hat${r}${j}.jpg" alt="${m} ${h} (AI)" loading="lazy" width="520" height="921">`).join('')}`).join('')}</div></section>`;
    html+=`<section class="case-section aiw" id="aiw-set">${sectionHead('SET BUILD / ONE STUDIO, FIVE BAYS','Build the room<br><em>once.</em>','4K 와이드로 공간 하나를 먼저 만들고, 3:4로 다섯 구역을 잘라 화보 배경으로 썼어요. 빛 방향과 바닥 질감이 컷마다 이어져서 여러 장이 한 장소에서 찍힌 것처럼 보여요.')}<img class="aiw-wide" src="img/aiw/sp0.jpg" alt="스튜디오 공간 전체 4K (AI)" loading="lazy" width="1800" height="766"><div class="aiw-bays">${['왼쪽 · 빛','왼쪽-가운데','가운데','가운데-오른쪽','오른쪽 · 인더스트리얼'].map((n,i)=>`<figure><img src="img/aiw/sp${i+1}.jpg" alt="공간 ${i+1}번 ${n} (AI)" loading="lazy" width="600" height="800"><figcaption>${String(i+1).padStart(2,'0')} ${n}</figcaption></figure>`).join('')}</div><p class="aiw-note">모든 인물·공간은 AI 생성 이미지입니다.</p></section>`;
    return html+caseFooter('nat');
  }
  function modelCase(id) {
    const model=models.find(m=>m.id===id);
    if(!model)return aiOverview();
    let html=caseHeader('AI MODEL / '+model.id,model.id,esc(model.description),'AI 인물 생성 · 장면 및 스타일 확장',`${model.count} LOOKS / ${model.meta}`,'AI 인물의 다양한 스타일링과 장면을 모았습니다.',{season:'—',role:'AI 인물 생성·장면·스타일링',contribution:`${id}의 인물 기준을 유지하며 착장과 장면을 전개`,technique:'AI 생성 · 인물 참조 · 착장·장면 확장',concept:'한 인물의 스타일링과 장면을 모델북으로 정리.'}).replace('<dt>PERIOD</dt>','<dt>PROFILE</dt>');
    html+=`<nav class="case-anchor-nav" aria-label="AI 아카이브 탐색"><a href="#project/ai">전체 모델북</a>${models.filter(m=>m.id!==id).map(m=>`<a href="#model/${m.id}">${m.id}</a>`).join('')}</nav><div class="page-width case-body"><div class="model-feature"><img src="${esc(model.portrait)}" alt="${id} AI 포트레이트"><div class="model-feature-look">${asset({model:id,look:Math.min(2,model.count-1)},`${id} 대표 스타일링`,true)}</div></div><section class="case-section"><div class="model-looks-grid">${Array.from({length:model.count},(_,i)=>figure({model:id,look:i},`${id} / AI GENERATED`)).join('')}</div></section>`;
    return html+caseFooter('nat');
  }

  function brandIntroduction() {
    let html=caseHeader('eenyminy / 최혜정','어떤 것을<br><em>고를까요?</em>','디자이너 최혜정의 시선과 선택을 담은 포트폴리오 브랜드.','포트폴리오 기획·디자인·AI 활용 제작','—','',{season:'—',role:'기획·비주얼 디자인·AI 활용 제작',contribution:'프로젝트 분류, 화면 구성, 코드 수정과 검토를 AI와 함께 진행',technique:'HTML · CSS · JavaScript · AI 활용',concept:'브랜드·제품·AI 작업을 하나의 포트폴리오로 연결.'}).replace('<dt>ROLE</dt>','<dt>DESIGNER</dt>').replace('<dt>PERIOD</dt>','<dt>BRAND</dt>');
    html+=caseNav([['name','이름과 로고'],['designer','디자이너 최혜정'],['interview','인터뷰'],['system','AI 제작 과정'],['fields','작업 분야']]);
    html+=`<section class="case-section" id="case-name"><div class="brand-intro-logo"><img src="brand/eenyminy.svg" alt="eenyminy 소문자 워드마크"></div>${sectionHead('NAME / IDENTITY','어느 것을 고를까요?','eenyminy는 무언가를 고르는 놀이에서 시작한 이름입니다. 서로 다른 작업을 하나씩 살펴보며, 그 안에 담긴 디자이너의 시선과 선택을 발견하는 공간을 만들고자 했습니다.')}<div class="brand-story-copy"><p>하나의 분야에 머무르기보다, 작업에 필요한 표현을 선택하고 연결합니다. 텍스타일의 패턴, 의류의 그래픽, 브랜드의 시각 언어, AI로 구성한 장면까지. 이곳의 다양한 작업은 최혜정이라는 한 사람의 시선으로 이어집니다.</p><p>소문자로 이어지는 부드러운 형태는 이름의 친근한 리듬을 담습니다. 선명한 글자 주변의 은은한 빛은, 정돈된 구조 안에서도 표현의 가능성을 열어두려는 이 사이트의 분위기와 연결됩니다.</p></div></section>`;
    html+=`<section class="case-section" id="case-designer"><img class="designer-photo" src="img/profile_bw.jpg" alt="최혜정 프로필 사진" width="354" height="454">${sectionHead('ABOUT / DESIGNER','GRAPHIC & BX DESIGNER<br>최혜정입니다.','텍스타일에서 시작해 패션 그래픽, 브랜드의 시각 언어와 AI 비주얼까지 작업의 범위를 넓혀왔습니다. 브랜드의 성격을 읽고, 상품과 사용자가 만나는 장면에 맞는 표현을 만드는 일을 합니다.')}<div class="brand-about"><div><p>이 포트폴리오에서는 결과물과 함께 담당한 역할, 상품 적용, 소재와 디테일을 볼 수 있습니다. 사이트의 구성 역시 어떤 작업을 어디서 볼 수 있는지 쉽게 이해하도록 설계했습니다.</p><div class="designer-contact"><a class="dc-btn" href="mailto:h8545587@naver.com"><span>EMAIL</span>h8545587@naver.com</a><a class="dc-btn" href="tel:01036000489"><span>PHONE</span>010-3600-0489</a><a class="dc-btn dc-pdf" href="${window.PF_PDF||'choi-hyejung-portfolio.pdf'}" download><span>PDF</span>포트폴리오 받기 ↓</a></div></div><div class="career-list"><div><span>2024.03 – 현재</span><b>원더플레이스</b><small>패션 그래픽 · WP사업부 상품기획실 ODP팀</small></div><div><span>2022.12 – 2024.02</span><b>Texworld</b><small>텍스타일 프리랜서</small></div><div><span>2018.07–2020.02</span><b>이랜드월드 패션연구소</b><small>텍스타일 디자인</small></div><div><span>2013.07–2017.12</span><b>Silk Navi</b><small>텍스타일 디자인</small></div></div></div></section>`;
    const IVQ=[{"q": "어떤 일을 하는 사람인가요?", "p": ["우리 아이가 “엄마 뭐 하는 사람이야?” 하고 물어본다면 이렇게 말해 주고 싶어요. <u>“엄마는 재밌는 일 하는 사람이야. 엄마는 그림 그리고 일할 때 제일 재밌어!”</u> 세상에 재밌어하는 일을 잘할 수 있는 사람은 드물잖아요. 그 일을 일찍 찾은 걸 정말 감사하게 생각해요."], "k": true}, {"q": "이 일의 어떤 점이 그렇게 재밌었나요?", "p": ["한 가지 작업만 오래 하는 것보다, 여러 가지 그림을 다양하게 그리는 데 큰 흥미를 느꼈어요. <u>100시간 걸리는 한 가지 작업이 아니라 10시간 걸리는 열 가지 작업이요.</u> 제가 하는 일은 끝이 정해져 있고, 브랜드 스타일에 따라 다양한 걸 많이 해 볼 수 있다는 게 너무 좋았어요."], "k": false}, {"q": "텍스타일에서 그래픽으로, 큰 변화였을 텐데요.", "p": ["저는 일을 하면서 항상 도전을 해 왔어요. 결은 비슷하지만, 백화점 여성복 텍스타일에서 시작해 캐주얼, 여성, 남성, 속옷, 아동까지 SPA에 맞는 쉬운 옷으로 넓혔고, 그다음에는 골프웨어와 잠옷까지 했어요. 안 해 본 연령대, 안 해 본 브랜드 포지션, 안 해 본 옷이 거의 없다 싶을 정도예요. 해 온 브랜드가 이름을 댈 수 있는 것만 쉰 개 가까이 돼요. 스파오와 미쏘처럼 한 브랜드 안에서도 여성, 남성, 캐주얼, 스트릿 라인을 각각 따로 맡기도 했어요. 이런 재밌는 이력이 또 어디 있을까 싶어요.", "거기서 그래픽 디자이너로 넘어왔어요. 어떻게 보면 잘하던 걸 내려놓고 새로 도전하는 거였죠. 면접에서 이런 질문을 받았어요. “해 오던 텍스타일과 너무 다른 일인데, 그래픽 디자인을 할 수 있겠어요?” 그때 제가 가진 건 잘할 수 있다는 확신 하나였고, 말로만 설명할 수 있었어요. 그런 제 경력을 믿고 받아 준 게 지금 회사예요. <u>그냥 할 수 있다고 말하는 것보다 보여주는 게 제 전문이니까,</u> 3개월 뒤에는 면접에서 한 말을 증명해 낼 자신이 있었어요."], "k": false}, {"q": "직접 만든 옷을 입고 싶었던 적이 있다고요.", "p": ["<u>그렇게 열심히 일한 제 것을 너무 입고 싶은 거예요.</u> 그런데 백화점 옷이기도 하고, 하나에 20만 원에서 80만 원이나 하니까 쉽게 사 입기 어려웠어요. 제가 좋아하는 것도 아주 여성스러운 디자인보다는 편하게 입을 수 있는 캐주얼 브랜드였고요."], "k": true}, {"q": "그래서 어떤 곳에서 일하고 싶나요?", "p": ["브랜드를 쉰 개 가까이 해 봤어요. 그래서 이제는 한 브랜드 안에서 여러 가지를 작업하는 곳, 집중해서 깊이 작업하는 곳에 가고 싶어요. <u>제 경력이 곧 그 브랜드가 되게요.</u>"], "k": false}, {"q": "일이 들어오면 무엇부터 하나요?", "p": ["저는 손이 빠른 편이라 그리면서 방법을 찾아요. 레퍼런스를 찾으면서 동시에 그리고, 그러면서 아이디어를 계속 찾아요. <u>레퍼런스만 찾다 보면 한 가지 방향을 정해 앞으로 나아가기 어렵고, 그림만 먼저 그리다 보면 방향을 잃어요.</u> 옳은 쪽으로 가고 있는지 깨닫기 어렵거든요. 그래서 그림을 그리면서 아이디어를 더해 줄 레퍼런스를 찾고, 그러면서 여러 가지를 계속 그려 봐요."], "k": false}, {"q": "그중에 어떤 걸 들고 가나요?", "p": ["여러 개를 그리면 그중에 가장 빛나는 친구가 있어요. 계속 봐도 매력적인 친구요. 그림을 계속 그리면 비교군이 계속 생기거든요. 그러다 보면 “이 정도 들고 가면 이견 없이 바로 통과되겠다” 싶은 게 보여요. <u>습작들은 버리고 보석만 들고 가요.</u>"], "k": false}, {"q": "가장 기억에 남는 작업은요?", "p": ["최근에 한 N.A.T 심볼 작업이에요. <u>단어에서 시작했어요. 오늘, 내일, 시간의 흐름.</u> 그 상징을 떠올리면서 태양, N.A.T 글자, 시계 같은 것들을 놓고 정말 많이 고민했어요. 일반적이면서 사람들이 편하게 받아들이는 무언가를 찾고 싶었어요. 처음에는 하나로 하려고 했는데, 이미 정해진 모양에서 새로운 걸 만들려다 보니 별과 달, 태양을 결합한 모양이 나왔어요. 달도 별도 태양도 아닌데, 누구나 편하게 볼 수 있는 모양이 됐어요."], "k": false}, {"q": "일과 육아를 병행하면서 달라진 게 있나요?", "p": ["일이 더 재밌어졌어요. 이렇게 말하면 너무 나쁜 엄마인가 싶기도 해요. 저는 원래 일하는 걸 즐거워했는데, 육아를 하면서 좋아하는 일을 못 하게 됐잖아요. 육아는 좋아하는 것과 별개로 제가 책임을 다해야 하는 일이었어요. 엄마로서 저는 사랑과 희생을 많이 배우며 성장하는 단계의 초보자예요. 여전히 배울 게 많고, 부족하고, 잘하지 못해요. 그런데 일은 제가 잘하기도 하고 좋아하는 일이잖아요. <u>그 일과 병행하니 아이러니하게도 육아가 오히려 더 쉽고 편해졌어요.</u>"], "k": true}, {"q": "앞으로 어떻게 일하고 싶나요?", "p": ["정말 꼭 하고 싶었던 말이에요. 저는 AI로 재밌는 걸 만드는 사람이 되고 싶어요. 반복되는 일은 자동화하고, AI가 디자이너의 눈으로 일하게 만들고, 기획에 쓸 근거 데이터도 AI가 알아서 모아 오게 하려고요. 그 무한한 가능성을 끝까지 탐험하고 탐구해 보고 싶어요. 그래픽 3년 차 디자이너의 눈과 제 상상력으로, 그래픽에서 공간, 화보, 영상, 콘텐츠까지 어떤 경계도 없이요. 지금은 그 경험을 쌓고 있고, AI로 실물 시안을 미리 만들어서 상상 속 제품을 먼저 보여주는 데 쓰고 있어요. <u>결국 재밌어서 하는 거거든요.</u>"], "k": false}];
    html+=`<section class="case-section case-iv" id="case-interview">${sectionHead('INTERVIEW','최혜정 인터뷰','어떻게 일해 왔고, 앞으로 어떻게 일하고 싶은지 묻고 답했어요.')}<dl>`+IVQ.filter(x=>/[?&]for=konny(&|$)/.test(location.search)||!x.k).map(x=>'<dt>'+x.q+'</dt><dd>'+x.p.map(t=>'<p>'+t+'</p>').join('')+'</dd>').join('')+`</dl></section>`;
    html+=`<section class="case-section" id="case-system">${sectionHead('AI / WEBSITE WORKFLOW','포트폴리오 사이트','AI와 함께 기획하고 제작한 현재의 사이트입니다.')}${systemFlow('site')}<p class="system-scope">프로젝트 검색·필터, 롤링 상세와 모델북을 연결했습니다.</p></section>`;
    html+=`<section class="case-section" id="case-fields">${sectionHead('EXPLORE / WORK','무엇을 볼까요?','관심 있는 분야를 고르면 해당 작업 모음으로 이어집니다.')}<nav class="brand-fields field-cards" aria-label="소개 페이지에서 작업 분야 선택"><a href="#all-work" data-filter-jump="touchpoint"><span class="fc-img"><img src="img/ed/ee-poster-1.webp" alt="" loading="lazy"></span><span class="fc-body"><strong>브랜드 제작물</strong><span>매장 · 인비테이션 · 디지털 · 협업</span><small>${projects.filter(p=>p.customerTouchpoint).length}개 프로젝트 ＋</small></span></a><a href="#all-work" data-filter-jump="design"><span class="fc-img"><img src="img/oh/hd/fw_ohfw_lb_cross.jpg" alt="" loading="lazy"></span><span class="fc-body"><strong>브랜드·상품 그래픽</strong><span>브랜드 시스템 · 의류 그래픽</span><small>${projects.filter(p=>['brand','graphic'].includes(p.category)).length}개 프로젝트 ＋</small></span></a><a href="#all-work" data-filter-jump="textile"><span class="fc-img"><img src="img/textile-a3/silknavi/silknavi_a3_02.jpg" alt="" loading="lazy"></span><span class="fc-body"><strong>텍스타일</strong><span>패턴 · 컬러웨이 · 상품 적용</span><small>${projects.filter(p=>p.category==='textile').length}개 프로젝트 ＋</small></span></a><a href="#project/ai"><span class="fc-img"><img src="img/lk/tommy/02.jpg" alt="" loading="lazy"></span><span class="fc-body"><strong>AI 비주얼</strong><span>인물 · 스타일링 · 장면 구성</span><small>14명 모델북 ＋</small></span></a><a href="#all-work" data-filter-jump="data"><span class="fc-img"><img src="img/db/a01.jpg" alt="" loading="lazy"></span><span class="fc-body"><strong>기획·데이터</strong><span>시장 리서치 · 기획 대시보드</span><small>${projects.filter(p=>p.category==='data').length}개 프로젝트 ＋</small></span></a></nav></section>`;
    return html+`<footer class="case-footer"><button type="button" class="case-list-back" data-close-case>돌아가기</button><a class="text-link" href="#all-work" data-filter-jump="all">전체 프로젝트 보기 <span aria-hidden="true">＋</span></a></footer></div></div>`;
  }

  const CAP_RULE={dropAll:['oh-fw','oh-ss','oh-vd','texworld','eland','silknavi'],
keep:{cmnz:['니트 부위별 그래픽 원본','후속 코위찬 리디자인 · 원본 도안','가죽택 원본','접이식 가죽 라벨 · 타공','데님 라벨 · 원본 그래픽','초어 데님 자켓 · 라벨 적용'],
'op-ss':['스켈레톤 서퍼 · 원본 그래픽','컬러 서퍼 · 원본 그래픽','Ocean Pacific 고딕 레터링 · 원본','OP 핸드 레터링 로고 · 원본','최종 심볼 · 브랜드 택 · 라벨 사양','등판 자수 적용'],
lilcherry:['원본 제안서 · 레터링 개발 (참고 이미지 포함)','원본 제안서 · 의상 적용 디자인'],
'ee-open':['브랜드별 가격택 현황 조사','변경 도안 · 의류 7×7cm / 잡화 6×6cm','실사이즈 도안 · 먹박 형압 · 반누보 화이트 · 공통 끈','동부산점 · 실제 설치'],
as:['명함 앞·뒤 (이름·연락처 가림)','학생(교복) 버전 · 47컷 캐릭터 시트','실험복 버전 + 공용 컷','핫팩 · 앞면 (연락처 가림)','맘카페 연재 16편 대표 썸네일 · 조회수 2026.11.26 기준','키링 자수 원고']},
drop:{nat:['Symbol','Signature','Story symbol','Front','Back','백 그래픽 · 컬러웨이 2종']}};
  function stripCaps(id){const root=$('case-content');if(!root)return;root.querySelectorAll('figure figcaption').forEach(c=>{const t=c.textContent.trim();let rm=false;if(CAP_RULE.dropAll.includes(id))rm=true;else if(CAP_RULE.keep[id])rm=!CAP_RULE.keep[id].includes(t);else if(CAP_RULE.drop[id])rm=CAP_RULE.drop[id].includes(t);if(rm)c.remove();});}
    function showRoute() {
    const match=location.hash.match(/^#(project|model)\/([\w-]+)(?:\/([\w-]+))?$/);
    if(!match){closeDialog(false);return;}
    const type=match[1], id=['gola-a24','gola','gola-ss'].includes(match[2])?'gola-w24':match[2]==='oh-vd24'?'oh-vd':match[2], sub=match[2]==='gola'?'halftone':match[2]==='gola-a24'?'campaign':match[2]==='oh-vd24'?'pink':match[2]==='gola-ss'?'ss':match[3];
    if(match[2]==='gola-ss')history.replaceState(history.state,'','#project/gola-w24/ss');
    if(match[2]==='oh-vd24')history.replaceState(history.state,'','#project/oh-vd/pink');
    if(['gola-a24','gola'].includes(match[2]))history.replaceState(history.state,'',`#project/gola-w24/${sub}`);
    if(activeRoute===`${type}/${id}`&&projectDialog.open){if(sub)jumpToSection(sub);return;}
    const p=projects.find(p=>p.id===id);
    if(type==='project'&&!['ai','eenyminy'].includes(id)&&!p){history.replaceState(null,'','#work');closeDialog(false);return;}
    if(!projectDialog.open){savedY=window.scrollY;opener=document.activeElement;homeHash=history.state?.homeHash||'#work';}
    activeRoute=`${type}/${id}`;gallery=[];
    $('case-content').innerHTML=type==='model'?modelCase(id.toUpperCase()):id==='nat'?natCase():id==='ai'?aiOverview():id==='eenyminy'?brandIntroduction():magazineCase(p);stripCaps(id);
    if(!projectDialog.open)projectDialog.showModal();
    document.body.style.overflow='hidden';
    projectDialog.scrollTo({top:0,behavior:"instant"});
    hydrateImages($('case-content'));
    const title=$('case-title');if(title)title.focus({preventScroll:true});
    requestAnimationFrame(updateCaseNavigation);if(sub)requestAnimationFrame(()=>jumpToSection(sub));
  }
  let caseScrollFrame=false;
  function updateCaseNavigation(){
    const sections=[...document.querySelectorAll('#case-content .case-section[id],#case-content .cmnz-application-details[id]')];
    const current=sections.filter(s=>s.getBoundingClientRect().top<=210).pop()||sections[0];
    document.querySelectorAll('.case-anchor-nav [data-case-anchor]').forEach(a=>{
      const active=a.dataset.caseAnchor===current?.id;a.classList.toggle('is-active',active);
      if(active)a.setAttribute('aria-current','location');else a.removeAttribute('aria-current');
    });
    caseScrollFrame=false;
  }
  projectDialog.addEventListener('scroll',()=>{if(!caseScrollFrame){caseScrollFrame=true;requestAnimationFrame(updateCaseNavigation);}},{passive:true});
  function jumpToSection(id){const el=document.getElementById('case-'+id);if(el)el.scrollIntoView({behavior:reducedMotion.matches?'auto':'smooth',block:'start'});}
  function navigateCase(href){
    if(!projectDialog.open){homeHash=location.hash||'#work';history.pushState({case:true,homeHash},'',href);}
    else history.replaceState({case:true,homeHash},'',href);
    showRoute();
  }
  function closeDialog(animate=true){
    if(!projectDialog.open||closing)return;
    if(lightbox.open)lightbox.close();
    closing=true;
    const finish=()=>{projectDialog.close();document.body.style.overflow='';activeRoute='';closing=false;window.scrollTo({top:savedY,behavior:'instant'});if(opener&&opener.isConnected)opener.focus({preventScroll:true});};
    if(animate&&!reducedMotion.matches){projectDialog.animate([{opacity:1},{opacity:0}],{duration:180,easing:'ease-out'}).finished.then(finish,finish);}else finish();
  }
  function closeCase(){
    const hasHistory=history.state?.case;
    closeDialog(true);
    if(hasHistory)history.back();else history.replaceState(null,'',homeHash);
  }
  function openLightbox(index){
    galleryIndex=Math.max(0,Math.min(index,gallery.length-1));renderLightbox();
    if(!lightbox.open)lightbox.showModal();
  }
  function renderLightbox(){
    const item=gallery[galleryIndex];if(!item)return;
    $('lightbox-stage').innerHTML=asset(item.ref,item.caption||'작품 원본',true);
    $('lightbox-name').textContent=item.caption||'작품 원본';
    $('lightbox-count').textContent=`${galleryIndex+1} / ${gallery.length}`;
    $('lightbox-prev').disabled=galleryIndex===0;$('lightbox-next').disabled=galleryIndex===gallery.length-1;
    const a=imageInfo(item.ref),svg=$('lightbox-stage').querySelector('.asset-sprite');
    if(svg){const el=svg.parentElement;el.style.width=`min(100%, calc((100dvh - 225px) * ${a.w/a.h}))`;el.style.height='auto';}
  }
  function moveLightbox(direction){const next=galleryIndex+direction;if(next>=0&&next<gallery.length){galleryIndex=next;renderLightbox();}}
  $('lightbox-close').addEventListener('click',()=>lightbox.close());
  $('lightbox-prev').addEventListener('click',()=>moveLightbox(-1));
  $('lightbox-next').addEventListener('click',()=>moveLightbox(1));
  lightbox.addEventListener('click',event=>{if(event.target===$('lightbox-stage'))lightbox.close();});
  lightbox.addEventListener('keydown',event=>{if(event.key==='ArrowLeft'){event.preventDefault();moveLightbox(-1);}if(event.key==='ArrowRight'){event.preventDefault();moveLightbox(1);}});
  projectDialog.addEventListener('cancel',event=>{event.preventDefault();closeCase();});
  document.addEventListener('click',event=>{
    const fieldLink=event.target.closest('[data-filter-jump]');
    if(fieldLink&&!event.ctrlKey&&!event.metaKey&&!event.shiftKey&&!event.altKey){event.preventDefault();openProjectIndex(fieldLink.dataset.filterJump);return;}
    const close=event.target.closest('[data-close-case]');
    if(close){event.preventDefault();closeCase();return;}
    const anchor=event.target.closest('[data-case-anchor]');
    if(anchor){event.preventDefault();const el=document.getElementById(anchor.dataset.caseAnchor);if(el)el.scrollIntoView({behavior:reducedMotion.matches?'auto':'smooth'});return;}
    const thumb=event.target.closest('[data-lightbox]');
    if(thumb){openLightbox(+thumb.dataset.lightbox);return;}
    const more=event.target.closest('[data-more]');
    if(more){const group=document.querySelector(`[data-more-gallery="${more.dataset.more}"]`);if(!group)return;const hidden=[...group.children].filter(el=>el.hidden);hidden.slice(0,+more.dataset.step).forEach(el=>el.hidden=false);if(hidden.length<=+more.dataset.step)more.hidden=true;hydrateImages(group);return;}
    const link=event.target.closest('a[href]');
    if(!link||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
    const href=link.getAttribute('href');
    if(/^#(?:project|model)\//.test(href)){event.preventDefault();closeMenu();navigateCase(href);return;}
    if(href?.startsWith('#'))closeMenu();
  });
  window.addEventListener('popstate',showRoute);window.addEventListener('hashchange',showRoute);

  const menuButton=document.querySelector('.menu-toggle');
  function closeMenu(){menuButton.setAttribute('aria-expanded','false');$('main-nav').classList.remove('open');}
  menuButton.addEventListener('click',()=>{const opened=menuButton.getAttribute('aria-expanded')==='true';menuButton.setAttribute('aria-expanded',String(!opened));$('main-nav').classList.toggle('open',!opened);});
  document.addEventListener('keydown',event=>{if(event.key==='Escape'&&!projectDialog.open)closeMenu();});
  $('back-top').addEventListener('click',()=>window.scrollTo({top:0,behavior:reducedMotion.matches?'auto':'smooth'}));
  let scrollFrame=false;
  function updateNavigation(){
    const marker=innerHeight*.32;
    const active=[...document.querySelectorAll('main>section[id]')].find(el=>{const r=el.getBoundingClientRect();return r.top<=marker&&r.bottom>marker;});
    let id=active?.id||'';
    if(id==='all-work')id=({design:'work',textile:'textile',data:'planning',all:'all-work',touchpoint:'touchpoint'})[filter];
    document.querySelectorAll('[data-nav]').forEach(a=>a.classList.toggle('is-active',a.dataset.nav===id));
  }
  function syncScroll(){
    const max=document.documentElement.scrollHeight-innerHeight;
    document.documentElement.style.setProperty('--page-progress',max>0?String(scrollY/max):'0');
    $('back-top').classList.toggle('visible',scrollY>1200);updateNavigation();scrollFrame=false;
  }
  window.addEventListener('scroll',()=>{if(!scrollFrame){scrollFrame=true;requestAnimationFrame(syncScroll);}},{passive:true});
  window.addEventListener('resize',syncScroll,{passive:true});
  const reveals=new IntersectionObserver(entries=>entries.forEach(entry=>{if(entry.isIntersecting){entry.target.classList.add('is-visible');reveals.unobserve(entry.target);}}),{rootMargin:'0px 0px -30px 0px',threshold:.04});
  document.querySelectorAll('[data-system-flow]').forEach(el=>el.innerHTML=systemFlow(el.dataset.systemFlow));
  hydrateImages();renderIndex();
  document.querySelectorAll('.reveal').forEach(el=>reveals.observe(el));
  if(!reducedMotion.matches)document.documentElement.classList.add('motion-ready');
  syncScroll();showRoute();
})();

(function(){const r=document.getElementById('hero-slider');if(!r)return;const tr=r.querySelector('.hs-track'),s=[...r.querySelectorAll('.hs-slide')],d=r.querySelector('.hs-dots'),n=s.length;let i=0,t,busy=0;
const rm=matchMedia('(prefers-reduced-motion: reduce)').matches;
s.forEach((_,k)=>{const b=document.createElement('button');b.type='button';b.setAttribute('role','tab');b.setAttribute('aria-label',`${k+1}번째 화보`);b.onclick=()=>{go(k);start()};d.appendChild(b)});
const cnt=document.createElement('span');cnt.className='hs-count';cnt.innerHTML='1 / '+n+' <b>넘겨 보기 →</b>';cnt.onclick=e=>{e.preventDefault();go(i+1);start()};d.appendChild(cnt);
['prev','next'].forEach(w=>{const b=document.createElement('button');b.type='button';b.className='hs-arrow hs-'+w;b.setAttribute('aria-label',w==='prev'?'이전 화보':'다음 화보');b.innerHTML='<svg viewBox="0 0 24 24"><path d="'+(w==='prev'?'M15 5l-7 7 7 7':'M9 5l7 7-7 7')+'" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';b.onclick=e=>{e.preventDefault();go((i+(w==='prev'?-1:1)+n)%n);start()};r.appendChild(b)});
function mark(k){i=k;s.forEach((sl,j)=>sl.classList.toggle('is-active',j===i));document.body.classList.toggle('hero-light',!!s[i].dataset.light);[...d.children].forEach((b,j)=>b.setAttribute('aria-selected',j===i));if(cnt)cnt.firstChild.textContent=(i+1)+' / '+n+' '}
function go(k){k=(k+n)%n;mark(k);tr.scrollTo({left:k*tr.clientWidth,behavior:rm?'auto':'smooth'})}
function start(){clearInterval(t);if(rm)return;t=setInterval(()=>{if(!busy)go(i+1)},5500)}
tr.addEventListener('scroll',()=>{const k=Math.round(tr.scrollLeft/tr.clientWidth);if(k!==i&&k>=0&&k<n)mark(k)},{passive:true});
['touchstart','pointerdown'].forEach(ev=>tr.addEventListener(ev,()=>{busy=1;clearInterval(t)},{passive:true}));
['touchend','pointerup','mouseleave'].forEach(ev=>tr.addEventListener(ev,()=>{busy=0;start()},{passive:true}));
addEventListener('resize',()=>tr.scrollTo({left:i*tr.clientWidth}));
mark(0);start();})();

document.addEventListener('click',e=>{const b=e.target.closest('.nlb');if(!b)return;const on=b.classList.toggle('is-on');b.setAttribute('aria-pressed',on);b.classList.remove('fx');void b.offsetWidth;b.classList.add('fx');});

(function(){const h=document.getElementById('hero-slider');if(!h||!('IntersectionObserver'in window))return;document.body.classList.add('has-glass');new IntersectionObserver(([e])=>document.body.classList.toggle('on-hero',e.isIntersecting&&e.intersectionRatio>.12),{threshold:[0,.12,.5,1]}).observe(h);})();

(function(){const nav=document.querySelector('.glass-nav');if(!nav)return;
const panels={menu:document.getElementById('glass-menu')};
function close(){Object.values(panels).forEach(p=>p.hidden=true);nav.querySelectorAll('[data-glass]').forEach(b=>b.setAttribute('aria-expanded','false'))}
nav.addEventListener('click',e=>{const b=e.target.closest('[data-glass]');if(b){const k=b.dataset.glass,open=panels[k].hidden;close();if(open){panels[k].hidden=false;nav.querySelectorAll(`[data-glass="${k}"]`).forEach(x=>x.setAttribute('aria-expanded','true'))}e.stopPropagation();return}const a=e.target.closest('.glass-menu a, .glass-right a');if(a){if(matchMedia('(prefers-reduced-motion:reduce)').matches){close();return}e.preventDefault();const r=a.getBoundingClientRect(),s=document.createElement('span');s.className='g-ripple';s.style.left=(e.clientX-r.left)+'px';s.style.top=(e.clientY-r.top)+'px';a.appendChild(s);a.classList.remove('is-tap');void a.offsetWidth;a.classList.add('is-tap');const href=a.getAttribute('href');setTimeout(()=>{s.remove();a.classList.remove('is-tap');if(a.closest('.glass-menu'))close();if(href.charAt(0)!=='#'){location.href=href;return}location.hash=href.slice(1);if(href==='#top')scrollTo({top:0,behavior:'smooth'})},380)}});
document.addEventListener('click',e=>{if(!e.target.closest('.glass-nav'))close()});
document.addEventListener('keydown',e=>{if(e.key==='Escape')close()});})();

(function(){
  const reduce=matchMedia('(prefers-reduced-motion:reduce)').matches;
  if(reduce||!('IntersectionObserver'in window))return;
  const io=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){e.target.classList.add('in');io.unobserve(e.target)}}),{threshold:.18,rootMargin:'0px 0px -6% 0px'});
  document.querySelectorAll('main h2[id]:not(#index-title)').forEach(h=>{
    const parts=h.innerHTML.split(/<br\s*\/?>/i);
    h.innerHTML=parts.map(p=>`<span class="rv-line"><span>${p}</span></span>`).join('');
    h.classList.add('rv-h');
    if(!h.closest('.sel-main'))io.observe(h);
  });
})();

(function(){
  if(matchMedia('(prefers-reduced-motion:reduce)').matches||!('IntersectionObserver'in window))return;
  const SEL='.nat-book-panel .nat-book-symbol,.nat-book-signature,.nat-book-lockup>p,.nat-book-panel .book-caption,.nat-time-meta,.nat-label-board .nlb,.nat-detail-story figure,.nat-detail-story img';
  const io=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){e.target.classList.add('in');io.unobserve(e.target)}}),{threshold:.2});
  const scan=()=>document.querySelectorAll(SEL).forEach((el,i)=>{if(el.dataset.fu)return;el.dataset.fu=1;el.classList.add('fu');if(el.classList.contains('nlb'))el.style.setProperty('--d',(([...el.parentNode.children].indexOf(el))%3)*.12+'s');io.observe(el)});
  new MutationObserver(()=>requestAnimationFrame(scan)).observe(document.body,{childList:true,subtree:true});scan();
})();

(function(){
  const bar=document.getElementById('chap-tabs');if(!bar)return;
  const sc=bar.querySelector('.ct-scroll'),pill=bar.querySelector('.ct-pill'),tabs=[...sc.querySelectorAll('a')];
  const map={};tabs.forEach(a=>map[a.dataset.t]=a);
  let cur=null;
  function set(k){if(k===cur)return;cur=k;tabs.forEach(a=>a.classList.toggle('on',a.dataset.t===k));const a=map[k];if(!a){pill.style.opacity=0;return}
    pill.style.opacity=1;pill.style.width=a.offsetWidth+'px';pill.style.transform=`translateX(${a.offsetLeft}px)`;
    if(sc.scrollWidth>sc.clientWidth)sc.scrollTo({left:a.offsetLeft-(sc.clientWidth-a.offsetWidth)/2,behavior:'smooth'});}
  const secs=[...document.querySelectorAll('[data-ch]')];
  function upd(){const y=innerHeight*.35;let k=null;for(const s of secs){const r=s.getBoundingClientRect();if(r.top<=y)k=s.dataset.ch}
    const last=secs[secs.length-1];if(last&&last.getBoundingClientRect().bottom<0)k=null;set(k)}
  addEventListener('scroll',()=>requestAnimationFrame(upd),{passive:true});addEventListener('resize',()=>{const k=cur;cur=null;set(k)});upd();
  tabs.forEach(a=>a.addEventListener('click',e=>e.preventDefault()));
  bar.querySelector('.ct-logo')?.addEventListener('click',e=>{e.preventDefault();scrollTo({top:0,behavior:'smooth'})});
  // labels
  const tr=document.querySelector('.lb-track'),lbl=document.querySelector('.lb-brand');
  if(tr){const cards=[...tr.querySelectorAll('.lb-card')];
    const tilt=()=>{const c=tr.getBoundingClientRect(),mid=c.left+c.width/2;let best=null,bd=1e9;
      cards.forEach(cd=>{const r=cd.getBoundingClientRect(),o=(r.left+r.width/2-mid)/c.width;const d=Math.abs(o);if(d<bd){bd=d;best=cd}
        cd.style.transform=matchMedia('(prefers-reduced-motion:reduce)').matches?'':`rotateY(${Math.max(-1,Math.min(1,o))*-14}deg) scale(${1-Math.min(d,1)*.08})`});
      if(best&&lbl&&lbl.textContent!==best.dataset.brand){lbl.style.opacity=0;setTimeout(()=>{lbl.textContent=best.dataset.brand;lbl.style.opacity=1},150)}};
    tr.addEventListener('scroll',()=>requestAnimationFrame(tilt),{passive:true});addEventListener('resize',tilt);tilt();
    let down=null;tr.addEventListener('pointerdown',e=>{down=[e.clientX,e.clientY]});
    tr.addEventListener('click',e=>{const cd=e.target.closest('.lb-card');if(!cd||!cd.classList.contains('has-back'))return;if(down&&Math.hypot(e.clientX-down[0],e.clientY-down[1])>8)return;cd.classList.toggle('flip')});
  }
})();

(function(){
  const bar=document.getElementById('chap-tabs');if(!bar)return;
  const SUB={
    brand:[['#project/nat','Brand Identity'],['#project/nat/system','Label System'],['#project/nat-guide','Brand Guidelines'],['#project/nat/graphics','Season Graphics'],['#project/nat/product','Sample · Product'],['#project/nat/lookbook','27SS Lookbook']],
    research:[['#project/dash26','무신사 전체'],['#project/dashod','아웃도어'],['#project/dashkids','아동복']],
    season:[['#project/oh-ss','오디너리홀리데이 25SS'],['#project/oh-fw','오디너리홀리데이 25FW'],['#project/op-ss','오션퍼시픽'],['#project/cmnz','코모니노즈'],['#project/ninoz-27','니노즈 27SS'],['#project/odp-27','아웃도어 프로덕츠 27SS'],['#project/gola-w24','GOLA'],['#project/oh-vd','OH × Von Dutch'],['#project/oh-label','라벨·택'],['#sales','판매 성과']],
    touch:[['#project/ee-open','EE 매장 포스터'],['#project/lilcherry','릴체리 팝업'],['#project/oh-invite','오디너리 하우스 초대장']],
    ai:[['#project/ai','AI 모델 캐스팅북'],['#project/nat/lookbook','N.A.T 27SS AI 화보'],['#project/ai-work','AI × 그래픽 워크플로우']],
    textile:[['#project/texworld','텍스월드 2022—2024'],['#project/eland','이랜드월드 2018—2020'],['#project/silknavi','실크나비 2013—2017']],
    lookbook:[['#ai-lookbook','N.A.T 27SS'],['#odp-lookbook','아웃도어 프로덕츠 26FW'],['#discus-lookbook','디스커스 73 제안 시안'],['#project/nat/lookbook','N.A.T 화보 전체 컷']],
    bx:[['#project/as','AS 과학전문학원'],['#project/seowoo','서우 CI'],['#project/eenyminy/system','포트폴리오 사이트']]
  };
  SUB.trim=SUB.season;
  const MODE=/[?&]for=konny(&|$)/.test(location.search)?'konny':/[?&]for=musinsa(&|$)/.test(location.search)?'musinsa':'';const QS=MODE?'?for='+MODE:'';
  SUB.pages=[...(MODE==='konny'?[['konny.html','코니 아이디어 보드']]:MODE==='musinsa'?[['pt.html','면접 발표 페이지']]:[]),['#sales','판매 성과'],['#ai-lookbook','AI 화보'],[MODE==='konny'?'konny.html#film':MODE==='musinsa'?'pt.html#film':'#ai-film','브랜드 필름'],['nat.html'+QS,'N.A.T 브랜드북'],['#project/ai','AI 모델 캐스팅북'],['#all-work','전체 작업 목록'],['#project/eenyminy/designer','디자이너 소개'],['#project/eenyminy/interview','인터뷰'],[MODE?'pdf/CHOI_HYEJUNG_'+(MODE==='konny'?'KONNY':'MUSINSA')+'_Portfolio.pdf':'choi-hyejung-portfolio.pdf','PDF 포트폴리오']];
  const sub=document.createElement('div');sub.className='ct-sub';sub.setAttribute('aria-label','하위 메뉴');bar.appendChild(sub);
  const TT={};[...bar.querySelectorAll('.ct-scroll a')].forEach(a=>TT[a.dataset.t]=a);
  let open='';
  function close(){open='';sub.classList.remove('show');Object.values(TT).forEach(a=>a.classList.remove('open'));a11y()}
  function a11y(){Object.entries(TT).forEach(([k,a])=>a.setAttribute('aria-expanded',k===open?'true':'false'))}
  function show(k){const L=SUB[k]||[];open=k;const head=TT[k];
    sub.innerHTML=(k==='pages'?'':`<a class="ct-sub-go" href="${head.getAttribute('href')}">${head.textContent.replace(/^\d+/,'').trim()} 전체 보기 ↓</a>`)+L.map(([h,t])=>`<a href="${h}">${t}</a>`).join('');
    sub.classList.add('show');sub.scrollLeft=0;sub.classList.toggle('pg',k==='pages');const sc=bar.querySelector('.ct-scroll');if(sc.scrollWidth>sc.clientWidth)sc.scrollTo({left:head.offsetLeft-(sc.clientWidth-head.offsetWidth)/2,behavior:'smooth'});Object.entries(TT).forEach(([kk,a])=>a.classList.toggle('open',kk===k));a11y()}
  Object.entries(TT).forEach(([k,a])=>a.addEventListener('click',e=>{e.preventDefault();if(!SUB[k]){close();const el=document.getElementById(a.getAttribute('href').slice(1));if(el)scrollTo({top:el.getBoundingClientRect().top+scrollY-bar.offsetHeight-8,behavior:'smooth'});return}open===k?close():show(k)}));
  sub.addEventListener('click',e=>{const a=e.target.closest('a');if(!a)return;const h=a.getAttribute('href');close();if(h.startsWith('#project')||h.charAt(0)!=='#')return;e.preventDefault();const el=document.getElementById(h.slice(1));if(el)scrollTo({top:el.getBoundingClientRect().top+scrollY-bar.offsetHeight-8,behavior:'smooth'})});
  if(MODE)bar.querySelector('.ct-scroll').insertAdjacentHTML('beforebegin',`<a class="ct-go" href="${MODE==='konny'?'konny.html':'musinsa.html'}">${MODE==='konny'?'코니 지원용':'무신사 지원용'} <i aria-hidden="true">→</i></a>`);
  document.addEventListener('click',e=>{if(open&&!bar.contains(e.target))close()});
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&open)close()});
  a11y();
})();
