// This function is also embedded in the exported HTML. Keep it independent of the editor.
function reader(book, host) {
  const student = !host, en = book.lang === 'en'
  const t = (ru,eng) => en ? eng : ru
  const $ = s => document.querySelector(s)
  const style = document.createElement('style')
  style.textContent = `
  .spread{position:relative;display:flex;isolation:isolate;border-radius:9px;box-shadow:0 3px 0 #e4d7b6,0 5px 0 #fff6d8,0 8px 0 #644e32,0 12px 0 #443521,0 18px 22px #19281659,0 0 0 5px #725739;perspective:1500px}
  .leaf{height:100%;position:relative;overflow:hidden;container-type:inline-size;flex:1;min-width:0;background:var(--paper);color:var(--ink);border-radius:8px;line-height:1.55;font-family:Georgia,serif;font-weight:400}
  .leaf:first-child:not(:only-child){border-radius:8px 2px 2px 8px}
  .leaf+.leaf{border-radius:2px 8px 8px 2px}
  .leaf:after{content:'';position:absolute;inset:0;pointer-events:none;box-shadow:inset 0 0 12px #82592018;z-index:2}
  .leaf:first-child:not(:only-child):after{background:linear-gradient(90deg,transparent 90%,#27190912 96%,#26130044)}
  .leaf+.leaf:after{background:linear-gradient(90deg,#27160040,#67471915 4%,transparent 11%)}
  .copy{position:absolute;inset:0;overflow:auto;scrollbar-width:thin;overflow-wrap:anywhere;white-space:pre-wrap;scrollbar-color:#a398774d transparent}
  .copy p{margin:0 0 .78em}.copy h1,.copy h2,.copy h3{line-height:1.15;font-family:inherit;margin:.5em 0;letter-spacing:normal;color:inherit}
  .copy h1{font-size:1.85em}.copy h2{font-size:1.4em}.copy h3{font-size:1.15em}
  .copy img{max-width:100%;height:auto}.copy a{color:inherit;text-decoration:underline}
  .copy .chapter{text-align:center;text-transform:uppercase;font:bold 3.2cqw/1.3 Georgia;letter-spacing:.18em;color:#9c6a37;margin:7% 0 5%}
  .copy .chapter:before,.copy .chapter:after{content:"";display:inline-block;width:10%;height:1px;background:#bf9253;vertical-align:middle;margin:0 4%}
  .copy .story{text-align:center;font-size:8.2cqw;letter-spacing:-.03em;color:inherit;margin:0 0 9%;font-weight:600}
  .copy .initial:first-letter{float:left;font-size:3.2em;line-height:.86;padding:4px .08em 0 0;color:#457648}
  .leaf .folio{position:absolute;bottom:3%;text-align:center;left:40%;width:20%;font-size:3.6cqw;pointer-events:none}
  .leaf .pageImage{display:block;width:100%;height:100%;object-fit:contain;user-select:none;pointer-events:none}
  .pdfText{position:absolute;inset:0;overflow:hidden;line-height:1;color:transparent;white-space:pre;user-select:text;cursor:text}
  .pdfText span{position:absolute;transform-origin:0 0}.pdfText span::selection{background:#0077ff55}
  .leaf mark{background:var(--mark);color:inherit;border-radius:3px;cursor:pointer}
  .leaf .marker{position:absolute;z-index:3;min-height:0;padding:0;width:8cqw;height:8cqw;display:grid;place-items:center;cursor:pointer;transform:translate(-50%,-50%);border-radius:50%;border:1px solid #fff9;background:var(--note);color:white;box-shadow:0 2px 5px #0002}
  .leaf .marker svg{width:55%;height:55%}
  .leaf .region{position:absolute;border:2px solid #ac7626;background:var(--mark);opacity:.45;pointer-events:none}
  .leaf figure{position:absolute;margin:0;cursor:pointer;z-index:1;font-size:3.6cqw;line-height:1.2}
  .leaf figure img{width:100%;display:block}.leaf figcaption{background:var(--paper);padding:3px;text-align:center}
  .pageTurn{pointer-events:none;position:absolute;inset:0;margin:auto;perspective:1600px;z-index:8}
  .sheet{height:100%;position:absolute;top:0;transform-style:preserve-3d;z-index:2;box-shadow:0 6px 22px #261d1938}
  .pageTurn .leaf,.foldShade{position:absolute;top:0;height:100%;border-radius:6px}
  .sheet .leaf,.foldShade{inset:0;width:100%;backface-visibility:hidden}
  .sheet .verso{transform:rotateY(180deg)}.sheet .recto{transform:rotateY(0)}
  .foldShade{z-index:5;backface-visibility:visible}
  .leaf .mediaRail{position:absolute;display:flex;flex-direction:column;right:1.6%;top:4%;gap:7px;max-height:90%;overflow:auto;scrollbar-width:none;z-index:7;padding:2px 2px 5px}
  .leaf .mediaRail .marker{position:relative;transform:none;width:clamp(28px,9cqw,42px);height:clamp(28px,9cqw,42px);flex-shrink:0;border:2px solid #fff9e8;box-shadow:0 2px 3px #3122054d}
  .leaf .mediaRail .marker[data-kind=photo]{background:#0b847f}
  .leaf .mediaRail .marker[data-kind=audio]{background:#8051c1}
  .mediaRail .marker svg{width:63%;height:63%}
  @media(prefers-reduced-motion:reduce){.leaf{animation:none!important}}
  `
  const paths={
    contents:'M9 5h12M9 12h12M9 19h12M3 5h1M3 12h1M3 19h1',
    pencil:'M4 16 16 4q2-2 4 0t0 4L8 20l-5 1zM14 6l4 4',
    text:'M4 8V4h16v4M12 4v16M8 20h8',
    pad:'M6 3h14v18H6zM3 7h5M3 12h5M3 17h5M11 8h6M11 12h6',
    grid:'M3 3h18v18H3zM9 3v18M15 3v18M3 9h18M3 15h18',
    photo:'M3 4h18v16H3zM3 17l6-6 4 4 3-3 5 5M15 8a1 1 0 1 0 .1 0',
    audio:'M3 15v-3a9 9 0 0 1 18 0v3M3 13h4v7H4q-1 0-1-2zM21 13h-4v7h3q1 0 1-2z',
    note:'M3 4h18v13H10l-6 4v-4H3zM7 9h10M7 13h6',
    back:'M15 6l-6 6 6 6',forward:'M9 6l6 6-6 6',close:'M6 6l12 12M6 18 18 6',
    undo:'M9 5 3 11l6 6M3 11h11q7 0 7 8',erase:'M3 14 14 3l7 7-10 11H9zM8 9l7 7M11 21h10',
    clear:'M3 6h18M6 6l1 15h10l1-15M10 3h4',check:'M4 12l5 5L20 6',
    leaf:'M4 20Q2 6 20 3q2 18-16 17zM3 21l11-11'
  }
  const glyph=key=>`<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[key]}"/></svg>`
  const tool=(id,key,name,short=false)=>`<button type="button" id="${id}" title="${name}" aria-label="${name}">${glyph(key)}${short?'':'<span>'+name+'</span>'}</button>`
  const labels={photo:t('Иллюстрация','Illustration'),audio:t('Аудио','Audio'),note:t('Заметка','Note')}
  const notebook=t('Черновик','Notebook'),tocTitle=t('Оглавление','Contents')
  const pencil=t('Карандаш','Pencil'),edit=t('Текст','Text'),done=t('Готово','Done')
  const colors=['#204fbd','#e04636','#27804c','#a43baf','#202724']
  let writing=false, ink=colors[0], rubber=false, editMode=false, padMode='ruled',padTool='type'
  const pages=book.pages
  // Keep an old learner draft from replacing a newly edited teacher text.
  let edition=0
  for(const p of pages)for(const ch of p.html)edition=(Math.imul(edition,31)+ch.charCodeAt(0))|0
  const storageKey='workshop.learner.2.'+pages[0].id+'.'+edition+'.'+book.title
  let work={lines:{},text:{},pads:{ruled:'',squared:''}}
  let saveTimer
  function saveWork(){
    clearTimeout(saveTimer)
    saveTimer=setTimeout(()=>{
      try{localStorage.setItem(storageKey,JSON.stringify(work))}
      catch{if(student)$('#saveHint').textContent=t('Пометки сохраняются только до закрытия','Notes last until you close this book')}
    },180)
  }
  function inkBar(prefix){
    return `<div class="inkBar" id="${prefix}Bar">${colors.map((c,i)=>`<button data-ink="${c}" aria-label="${t('Цвет','Color')} ${i+1}" style="--swatch:${c}"></button>`).join('')}${tool(prefix+'Erase','erase',t('Ластик','Eraser'),true)}${tool(prefix+'Undo','undo',t('Отменить штрих','Undo stroke'),true)}${tool(prefix+'Clear','clear',t('Стереть рисунок','Clear drawing'),true)}</div>`
  }
  const history=[]
  function syncTools(){
    for(const el of document.querySelectorAll('[data-ink]'))el.classList.toggle('chosen',!rubber&&el.dataset.ink===ink)
    for(const el of document.querySelectorAll('.inkBar button[id$="Erase"]'))el.classList.toggle('chosen',rubber)
  }
  function wireInk(prefix,keys){
    const bar=$('#'+prefix+'Bar')
    for(const el of bar.querySelectorAll('[data-ink]'))el.onclick=()=>{ink=el.dataset.ink;rubber=false;syncTools()}
    $('#'+prefix+'Erase').onclick=()=>{rubber=!rubber;syncTools()}
    $('#'+prefix+'Undo').onclick=()=>{
      const i=history.findLastIndex(h=>keys().includes(h.id))
      if(i<0)return
      const record=history.splice(i,1)[0]
      work.lines[record.id]=record.lines
      refreshInk();saveWork()
    }
    $('#'+prefix+'Clear').onclick=()=>{
      for(const id of keys())if(work.lines[id]?.length){remember(id);work.lines[id]=[]}
      refreshInk();saveWork()
    }
    syncTools()
  }
  function remember(id){
    history.push({id,lines:[...(work.lines[id]||[])]})
    if(history.length>80)history.shift()
  }
  const ns='http://www.w3.org/2000/svg'
  function stroke(svg,line){
    const path=document.createElementNS(ns,'polyline')
    path.setAttribute('points',line.pts.join(' '))
    path.setAttribute('stroke',colors.includes(line.color)?line.color:colors[0])
    path.setAttribute('stroke-width','2.6')
    path.setAttribute('stroke-linecap','round')
    path.setAttribute('stroke-linejoin','round')
    path.setAttribute('vector-effect','non-scaling-stroke')
    path.setAttribute('fill','none')
    svg.append(path)
    return path
  }
  function refreshInk(){
    for(const svg of document.querySelectorAll('svg.drawing')){
      svg.replaceChildren()
      for(const line of work.lines[svg.dataset.id]||[])stroke(svg,line)
    }
  }
  function drawLayer(parent,id){
    const svg=document.createElementNS(ns,'svg')
    svg.classList.add('drawing')
    svg.dataset.id=id
    svg.setAttribute('viewBox','0 0 1000 1000')
    svg.setAttribute('preserveAspectRatio','none')
    parent.append(svg)
    for(const line of work.lines[id]||[])stroke(svg,line)
    let active
    function add(e){
      if(!active||active.pointer!==e.pointerId)return
      const rect=svg.getBoundingClientRect()
      const x=Math.round(1000*(e.clientX-rect.left)/rect.width),y=Math.round(1000*(e.clientY-rect.top)/rect.height)
      if(active.erase){
        work.lines[id]=(work.lines[id]||[]).filter(l=>!l.pts.some(point=>{
          const [px,py]=point.split(',')
          return Math.hypot((px-x)*rect.width,(py-y)*rect.height)<13000
        }))
        refreshInk()
      }else{
        active.line.pts.push(x+','+y)
        if(active.line.pts.length===1)active.line.pts.push((x+.1)+','+y)
        active.path.setAttribute('points',active.line.pts.join(' '))
      }
    }
    svg.onpointerdown=e=>{
      if(active||e.button!==0)return
      e.preventDefault();e.stopPropagation()
      svg.setPointerCapture?.(e.pointerId)
      remember(id)
      active={pointer:e.pointerId,erase:rubber}
      if(!rubber){
        active.line={color:ink,pts:[]}
        ;(work.lines[id]??=[]).push(active.line)
        active.path=stroke(svg,active.line)
      }
      add(e)
    }
    svg.onpointermove=add
    svg.onpointerup=svg.onpointercancel=svg.onlostpointercapture=()=>{active=null;saveWork()}
    return svg
  }
  function popup(title,key){
    const section=$('#popupBody')
    section.replaceChildren()
    $('#popupTitle').innerHTML=glyph(key)
    $('#popupTitle').append(document.createTextNode(title))
    $('dialog').className=key
    if(!$('dialog').open)$('dialog').showModal()
    return section
  }
  function openPad(){
    const body=popup(notebook,'pad')
    body.innerHTML=`<div class="padOptions">${tool('ruled','pad',t('В линейку','Lines'))}${tool('squared','grid',t('В клетку','Grid'))}${tool('type','text',t('Печатать','Type'))}${tool('sketch','pencil',pencil)}</div>${inkBar('pad')}<div class="padPaper"><textarea spellcheck="false" aria-label="${notebook}" placeholder="${t('Запиши свои мысли…','Write your ideas…')}"></textarea></div>`
    const paper=$('.padPaper'),input=paper.querySelector('textarea')
    function update(){
      for(const k of ['ruled','squared','type','sketch'])$('#'+k).classList.toggle('active',k===padMode||k===padTool)
      paper.className='padPaper '+padMode+(padTool==='sketch'?' drawingOn':'')
      input.value=work.pads[padMode]
      input.readOnly=padTool==='sketch'
      $('#padBar').hidden=padTool!=='sketch'
      paper.querySelector('svg')?.remove()
      drawLayer(paper,'pad:'+padMode)
      if(!input.readOnly)input.focus()
    }
    input.oninput=()=>{work.pads[padMode]=input.value;saveWork()}
    for(const k of ['ruled','squared'])$('#'+k).onclick=()=>{padMode=k;update()}
    for(const k of ['type','sketch'])$('#'+k).onclick=()=>{padTool=k;update()}
    wireInk('pad',()=>['pad:'+padMode])
    update()
  }
  function contents(){
    const section=popup(tocTitle,'contents')
    const chapters=book.toc.length?book.toc:pages.map(p=>({target:p.id,title:p.title}))
    for(const ch of chapters){
      const index=pages.findIndex(p=>p.id===ch.target)
      if(index<0)continue
      const row=node(section,'button','chapterRow')
      row.style.setProperty('--level',Math.min(4,ch.depth||0))
      if(index>=first&&index<first+count)row.setAttribute('aria-current','page')
      node(row,'span','emblem').innerHTML=glyph('leaf')
      node(row,'span','chapterName',ch.title)
      node(row,'span','dots')
      node(row,'span','number',index+1)
      row.onclick=()=>{$('dialog').close();go(index)}
    }
  }
  if(student){
    try{
      const data=JSON.parse(localStorage.getItem(storageKey))
      if(data?.lines&&data.text&&data.pads)work=data
    }catch{}
    window.addEventListener('pagehide',()=>{try{localStorage.setItem(storageKey,JSON.stringify(work))}catch{}})
    document.title=book.title
    document.documentElement.lang=book.lang
    style.textContent+=`
    *{box-sizing:border-box}[hidden]{display:none!important}
    body{margin:0;color:#233f34;background:#fffcf3;font:650 15px/1.35 "Trebuchet MS",system-ui,sans-serif;display:flex;flex-direction:column;height:100dvh;overflow:hidden}
    button,input,textarea{font:inherit;color:inherit}
    button{display:inline-flex;align-items:center;justify-content:center;gap:7px;cursor:pointer;border:1px solid #18381918;background:#fffefa;border-radius:14px;min-height:40px;padding:8px 13px;box-shadow:0 2px 0 #113b2514;transition:background .15s,transform .15s}
    button svg,h2 svg{width:21px;height:21px;flex-shrink:0}button:disabled{opacity:.42;cursor:default}
    button:enabled:hover{filter:brightness(.96);transform:translateY(-1px)}
    button:focus-visible,input:focus-visible{outline:3px solid #ec8c2c;outline-offset:2px}
    header,nav,.inkBar,.padOptions,.popHead,#tools{display:flex;align-items:center;gap:9px}
    header,nav{justify-content:center;padding:11px 16px;flex-shrink:0}
    header{box-shadow:0 2px 10px #313c261c;z-index:2;padding-right:16px}
    header b{flex:1;min-width:0;text-overflow:ellipsis;overflow:hidden;white-space:nowrap;font:bold clamp(16px,2vw,24px) Georgia,serif;text-align:center}
    #contents{background:#e2efd2;color:#335d36}
    #pencil,#sketch{background:#ffe5a7;color:#714319}
    #editMode,#type{background:#dfecff;color:#284f8b}
    #notebook{background:#eae0ff;color:#593a8c}
    #tools button.active,.padOptions button.active,.inkBar button.chosen{outline:2px solid currentColor;outline-offset:1px}
    #stage{flex:1;min-height:0;display:grid;place-items:center;overflow:hidden;touch-action:pan-y;background:#b8e3fc center/100% 100% no-repeat;position:relative}
    nav{padding:9px 14px 5px}
    nav button{border-radius:50%;background:var(--accent);color:var(--contrast);min-width:40px;padding:6px;box-shadow:0 3px 0 #21340f26}
    nav input{background:#fffefa;border:1px solid #e4dac7;width:52px;padding:6px 4px;border-radius:10px;text-align:center}
    #progress{width:clamp(50px,16vw,270px);background:#e2e8d7;height:9px;border-radius:10px;overflow:hidden}
    #progress div{height:100%;border-radius:inherit;background:var(--accent);transition:width .25s}
    footer{text-align:center;color:#647767;font-size:10px;padding:3px 6px 7px}
    #saveHint{font-size:12px;text-align:center;color:#8f4e1b}
    dialog{border:2px solid #fff9e7;border-radius:23px;background:#fffcf3;color:#233f34;width:min(92vw,540px);max-height:92dvh;overflow:auto;padding:0;box-shadow:0 20px 70px #16281752}
    dialog::backdrop{background:#17362875;backdrop-filter:blur(4px)}
    .popHead{position:sticky;top:0;background:#f4f4e2;z-index:5;padding:12px 18px;border-bottom:1px solid #dddec6}
    .popHead h2{flex:1;display:flex;gap:10px;align-items:center;font:bold 24px Georgia,serif;margin:0}
    #popupBody{padding:15px 20px 20px;overflow-wrap:anywhere}
    #popupBody p,#popupBody blockquote{white-space:pre-wrap;line-height:1.55}
    #popupBody blockquote{margin:5px auto;padding:10px 16px;border-left:4px solid #e5ba59;background:#ffefbe}
    dialog.photo,dialog.pad{width:min(94vw,800px)}
    dialog img{display:block;max-width:100%;max-height:66dvh;border-radius:12px;margin:auto}
    audio{width:100%;display:block;margin:10px auto}
    .chapterRow{display:grid;grid-template-columns:26px minmax(0,auto) minmax(8px,1fr) 36px;gap:10px;align-items:center;text-align:left;width:100%;padding:11px 8px 11px calc(9px + 14px * var(--level));border:0;box-shadow:none;background:transparent}
    .chapterRow[aria-current]{background:#e5f1d7;color:#2d5935}
    .emblem{color:#418156;display:grid;place-items:center}.chapterRow:nth-child(3n+2) .emblem{color:#b7602e}.chapterRow:nth-child(3n) .emblem{color:#7952a0}
    .chapterName{font:600 18px/1.3 Georgia,serif}.dots{border-bottom:2px dotted #bdbfa8;margin-top:8px}
    .number{display:grid;place-items:center;border-radius:12px;background:#fff4d5;color:#754325;height:32px;font-variant-numeric:tabular-nums}
    .inkBar,.padOptions{justify-content:center;gap:8px;padding:6px;flex-wrap:wrap}
    .inkBar button{min-height:30px;width:32px;padding:4px;border-radius:50%}
    .inkBar [data-ink]{background:var(--swatch);border:3px solid #fffcf3}
    .padPaper{position:relative;height:min(50dvh,520px);border:1px solid #c7d7e3;border-radius:8px;overflow:hidden;margin-top:10px}
    .padPaper textarea{box-sizing:border-box;resize:none;display:block;width:100%;height:100%;border:0;outline:0;padding:4px 12px 0 38px;line-height:28px;font-size:18px;font-weight:500;overflow:auto;background-color:white;background-attachment:local;background-image:linear-gradient(90deg,transparent 28px,#f5969666 28px 30px,transparent 30px),repeating-linear-gradient(transparent 0 27px,#b6d3ec 27px 28px)}
    .squared textarea{background-image:linear-gradient(#b6d3ec 1px,transparent 1px),linear-gradient(90deg,#b6d3ec 1px,transparent 1px);background-size:28px 28px;padding-left:8px}
    .drawing{position:absolute;inset:0;width:100%;height:100%;z-index:4;pointer-events:none}
    .drawingOn .drawing{pointer-events:auto;cursor:crosshair;touch-action:none;user-select:none}
    .drawingOn .marker{z-index:6}
    @media(prefers-reduced-motion:reduce){button,#progress div{transition:none!important}}
    .copy[contenteditable=true]{outline:3px dashed #3581c4;outline-offset:-6px;cursor:text}
    .answer{position:absolute;z-index:3;left:8%;top:70%;width:84%;height:23%;border-radius:8px;background:#fffbd9df;border:1px dashed #9f8a51;color:#213e34;resize:none;font:4.7cqw/1.4 Georgia;padding:2%}
    @media(max-width:800px){header,#tools{gap:7px}header{padding:9px 10px}header button{padding:8px}header b{font-size:16px}#tools span{display:none}#tools #notebook span{display:inline}.padOptions button{font-size:13px;padding:6px}}
    @media(max-width:540px){header b{display:none}header{justify-content:space-between}#contents span{display:none}#stage{background-size:cover}.chapterName{font-size:16px}#popupBody{padding:10px}.padOptions{gap:5px}.padOptions button{min-height:35px}.padOptions svg{width:15px}}
    @media(max-width:370px){#tools #notebook span{display:none}}
    @media(max-height:430px){footer{display:none}header,nav{padding-block:4px}button{min-height:32px}#stage .spread{box-shadow:0 4px 6px #0005}}
    `
    document.body.insertAdjacentHTML('beforeend',`<header>${tool('contents','contents',tocTitle)}<b></b><div id="tools">${tool('pencil','pencil',pencil)}${tool('editMode','text',edit)}${tool('notebook','pad',notebook)}</div></header>${inkBar('page')}<main id="stage"></main><nav>${tool('back','back',t('Назад','Back'),true)}<input id="jump" inputmode="numeric" aria-label="${t('Страница','Page')}"> / ${pages.length}<div id="progress"><div></div></div>${tool('forward','forward',t('Далее','Next'),true)}</nav><div id="saveHint" role="status"></div><footer>Все права защищены и принадлежат Гальмиз Марии Александровне.</footer><dialog><div class="popHead"><h2 id="popupTitle"></h2>${tool('close','close',t('Закрыть','Close'),true)}</div><section id="popupBody"></section></dialog>`)
    $('header b').textContent=book.title
    $('#close').onclick=()=>$('dialog').close()
    $('dialog').onclose=()=>$('#popupBody').replaceChildren()
    $('#contents').onclick=contents
    $('#notebook').onclick=openPad
    $('#pageBar').hidden=true
    const resetText=node($('header'),'button','')
    resetText.title=t('Вернуть исходный текст на этом развороте','Restore original text on this spread')
    resetText.innerHTML=glyph('undo')
    resetText.hidden=true
    resetText.onclick=()=>{
      if(!confirm(resetText.title+'?'))return
      for(const p of pages.slice(first,first+count))delete work.text['page:'+p.id]
      saveWork();render()
    }
    wireInk('page',()=>pages.slice(first,first+count).map(p=>'page:'+p.id))
    function mode(draw,type){
      writing=draw;editMode=type
      for(const [id,on] of [['pencil',writing],['editMode',editMode]]){
        $('#'+id).classList.toggle('active',on)
        $('#'+id).setAttribute('aria-pressed',String(on))
        $('#'+id+' span').textContent=on?done:(id==='pencil'?pencil:edit)
      }
      $('#pageBar').hidden=!writing
      resetText.hidden=!editMode
      render()
    }
    $('#pencil').onclick=()=>mode(!writing,false)
    $('#editMode').onclick=()=>mode(false,!editMode)
  }
  style.id='reader-css'
  if(!$('#reader-css'))document.head.append(style)
  const stage=$('#stage')
  let current=host?.index||0, first=0, count=1
  function node(parent,tag,cls,content){
    const elem=document.createElement(tag)
    elem.className=cls
    if(content!==undefined)elem.textContent=content
    parent.append(elem)
    return elem
  }
  function show(a,p){
    if(host)return host.open(a,p)
    const kind=a.src?'photo':a.audio?'audio':'note'
    const panel=popup(labels[kind],kind)
    if(a.audio){
      const player=node(panel,'audio','')
      player.controls=true;player.src=a.audio
      player.play()?.catch(()=>{})
    }
    if(a.quote)node(panel,'blockquote','',a.quote)
    if(a.src){const img=node(panel,'img','');img.src=a.src;img.alt=a.alt}
    node(panel,'p','',a.text)
  }
  // Match by character offset as well as text, to disambiguate repeated quotes.
  function highlight(root,a,p){
    if(!a.quote)return
    const text=root.textContent
    let pos=a.offset
    if(pos==null||text.slice(pos,pos+a.quote.length)!==a.quote){
      pos=text.indexOf(a.quote)
      if(pos<0||pos!==text.lastIndexOf(a.quote))return
    }
    const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT)
    const parts=[]
    let n,total=0
    while((n=walker.nextNode())){
      let start=Math.max(pos-total,0),end=Math.min(n.length,pos+a.quote.length-total)
      if(start<end&&!n.parentElement.closest('mark'))parts.push([n,start,end])
      total+=n.length
    }
    let top
    for(const [text,start,end] of parts){
      const range=document.createRange()
      range.setStart(text,start);range.setEnd(text,end)
      const mark=document.createElement('mark')
      mark.style.backgroundColor=a.color||''
      if(p.runs)mark.style.opacity='.45'
      mark.onclick=()=>show(a,p)
      range.surroundContents(mark)
      if(top==null)top=mark.getBoundingClientRect().top-root.getBoundingClientRect().top
    }
    return top
  }
  function transition(previous,spread,direction,settings){
    if(!direction||!previous||!spread.animate||window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)return
    const effect=settings.effect,duration=Number(settings.duration)
    if(!duration||effect==='none')return
    const timing={duration,easing:'cubic-bezier(.27,.1,.23,1)'}
    if(effect==='fade')return spread.animate([{opacity:0},{opacity:1}],timing)
    if(effect==='slide')return spread.animate([{opacity:.3,transform:'translateX('+direction*14+'%)'},{opacity:1,transform:'none'}],timing)
    if(effect!=='flip')return
    // A stationary leaf masks the destination. Only the two faces of the turning sheet rotate.
    const pair=previous.children.length===2&&count===2
    const fwd=direction>0
    const transition=node(stage,'div','pageTurn')
    transition.inert=true
    Object.assign(transition.style,{width:spread.style.width,height:spread.style.height})
    const turning=node(transition,'div','sheet')
    const old=previous.children[fwd?previous.children.length-1:0]
    const incoming=spread.children[fwd?0:count-1]
    function face(parent,leaf,side){
      const clone=leaf.cloneNode(true)
      clone.classList.add(side)
      clone.removeAttribute('data-page')
      parent.append(clone)
      const scroll=clone.querySelector('.copy')
      if(scroll)scroll.scrollTop=leaf.querySelector('.copy').scrollTop
      return clone
    }
    const edge=fwd?'left':'right'
    if(pair){
      const fixed=face(transition,previous.children[fwd?0:1],'fixed')
      fixed.style[edge]='0'
      fixed.style.width='50%'
      turning.style.width='50%'
      turning.style[edge]='50%'
      face(turning,incoming,'verso')
    }else{
      turning.style.width='100%'
      turning.style[edge]='0'
    }
    turning.style.transformOrigin=edge+' center'
    face(turning,old,'recto')
    const sign=fwd?-1:1
    const angle=n=>'rotateY('+sign*n+'deg)'
    const frames=[{transform:angle(0)},{transform:angle(pair?88:52),offset:.5},{transform:angle(pair?180:98)}]
    const animation=turning.animate(frames,{...timing,fill:'forwards'})
    const shade=node(turning,'div','foldShade')
    shade.style.background='linear-gradient('+(fwd?'90deg':'270deg')+',#361c06aa,transparent 30%,#fff5 75%,#47290055)'
    shade.animate([{opacity:0},{opacity:1},{opacity:0}],timing)
    animation.onfinish=animation.oncancel=()=>transition.remove()
  }
  function studentLayer(leaf,p,root){
    const key='page:'+p.id
    if(p.image){
      if(editMode||work.text[key]){
        const note=node(leaf,'textarea','answer')
        note.placeholder=t('Мой ответ…','My answer…')
        note.value=work.text[key]||''
        note.readOnly=!editMode
        note.oninput=()=>{work.text[key]=note.value;saveWork()}
      }
    }else if(editMode){
      ;[...root.querySelectorAll('img,a')].forEach((el,i)=>{if(!el.hasAttribute('data-source'))el.dataset.source=i})
      root.contentEditable='true'
      root.setAttribute('role','textbox')
      root.setAttribute('aria-label',p.title)
      root.onpaste=e=>{e.preventDefault();document.execCommand('insertText',false,e.clipboardData.getData('text/plain'))}
      root.ondrop=e=>e.preventDefault()
      root.onclick=e=>{if(e.target.closest('a'))e.preventDefault()}
      root.oninput=()=>{
        // Save a learner copy. References to original pictures avoid duplicating large data URLs.
        const tmp=root.cloneNode(true)
        for(const el of tmp.querySelectorAll('mark'))el.replaceWith(...el.childNodes)
        for(const img of tmp.querySelectorAll('img'))img.removeAttribute('src')
        work.text[key]=tmp.innerHTML
        saveWork()
      }
    }
    if(editMode||(!work.lines[key]&&!writing))return
    let layer=leaf
    if(!p.image&&root.scrollHeight>root.clientHeight)layer=root
    if(p.image)layer=leaf.querySelector('.imageFrame')
    const drawing=drawLayer(layer,key)
    if(layer===root)drawing.style.height=root.scrollHeight+'px'
    if(writing)leaf.classList.add('drawingOn')
  }
  function restored(root,p){
    const draft=work.text['page:'+p.id]
    if(typeof draft!=='string')return
    const tmp=document.createElement('template')
    tmp.innerHTML=draft
    const originals=root.querySelectorAll('img,a')
    for(const el of [...tmp.content.querySelectorAll('*')]){
      if(el.matches('img,a')){
        const src=originals[Number(el.dataset.source)]
        if(src?.tagName===el.tagName){
          const copy=src.cloneNode(false)
          copy.dataset.source=el.dataset.source
          if(el.matches('a'))copy.textContent=el.textContent
          el.replaceWith(copy)
        }else el.replaceWith(...el.childNodes)
        continue
      }
      if(!/^(P|DIV|H[1-6]|B|I|STRONG|EM|UL|OL|LI|BR|SPAN|BLOCKQUOTE|U)$/.test(el.tagName)){
        el.replaceWith(...el.childNodes);continue
      }
      const cls=el.className,align=el.style.textAlign
      for(const attr of [...el.attributes])el.removeAttribute(attr.name)
      if(['chapter','story','initial'].includes(cls))el.className=cls
      if(['left','center','right','justify'].includes(align))el.style.textAlign=align
    }
    root.replaceChildren(tmp.content)
  }
  function render(direction=0){
    const width=stage.clientWidth,height=stage.clientHeight
    const wide=(host?.device!=='phone'&&width>=540&&book.spread)
    const cover=book.cover?1:0
    first=wide&&current>=cover?current-(current-cover)%2:current
    count=wide&&first+1<book.pages.length&&!(cover&&first===0)?2:1
    const maxW=host?.device==='phone'?390:host?.device==='tablet'?740:Infinity
    const s=(width<540?.94:.87)*(host?.zoom||1)
    const ratio=book.pages[first].ratio||.72
    const pageW=Math.min(Math.min(width,maxW)/count,height*ratio)*s
    const previous=stage.querySelector('.spread')
    const scrollPositions=new Map([...stage.querySelectorAll('.spread .leaf')].map(el=>[el.dataset.page,el.querySelector('.copy')?.scrollTop||0]))
    stage.replaceChildren()
    const spread=node(stage,'div','spread')
    Object.assign(spread.style,{width:pageW*count+'px',height:pageW/ratio+'px'})
    for(let i=first;i<first+count;i++){
      const p=book.pages[i],settings={...book.design,...p.style}
      const leaf=node(spread,'article','leaf')
      leaf.dataset.page=p.id
      leaf.setAttribute('aria-label',p.title)
      for(const k of ['paper','ink','mark','note'])leaf.style.setProperty('--'+k,settings[k])
      if(i===current){
        stage.style.backgroundColor=settings.background||''
        stage.style.backgroundImage=settings.background?'none':book.landscape?'url("'+book.landscape+'")':''
        const rgb=settings.accent.slice(1).match(/../g)?.map(v=>parseInt(v,16))||[0,0,0]
        document.documentElement.style.setProperty('--contrast',rgb[0]*.299+rgb[1]*.587+rgb[2]*.114>158?'#21312b':'white')
        document.documentElement.style.setProperty('--accent',settings.accent)
      }
      let root
      if(p.image){
        const frame=node(leaf,'div','imageFrame')
        const scale=Math.min(1,p.ratio/ratio)
        const h=Math.min(1,ratio/p.ratio)
        Object.assign(frame.style,{position:'absolute',width:scale*100+'%',height:h*100+'%',top:(1-h)*50+'%',left:(1-scale)*50+'%'})
        const img=node(frame,'img','pageImage')
        img.src=p.image;img.alt=p.title
        if(p.runs){
          root=node(frame,'div','pdfText')
          for(const run of p.runs){
            const span=node(root,'span','',run.str)
            Object.assign(span.style,{left:run.x+'%',top:run.y+'%',fontSize:run.size*scale+'cqw'})
            if(span.offsetWidth)span.style.transform='scaleX('+run.width*pageW*scale/100/span.offsetWidth+')'
          }
        }
      }else{
        root=node(leaf,'div','copy')
        root.innerHTML=p.html
        if(student)restored(root,p)
        root.style.setProperty('--text-size',settings.size/4+'cqw')
        Object.assign(root.style,{fontFamily:settings.font,fontSize:'var(--text-size)',lineHeight:settings.leading,padding:settings.margin+'%'})
        const folio=node(leaf,'div','folio',i+1)
        root.onscroll=()=>{folio.hidden=root.scrollHeight>root.clientHeight}
        root.onscroll()
      }
      if(root&&scrollPositions.has(p.id))root.scrollTop=scrollPositions.get(p.id)
      let rail
      for(const a of p.notes){
        if(root&&!editMode)highlight(root,a,p)
        if(a.rect){
          const rect=node(leaf.querySelector('.imageFrame')||leaf,'div','region')
          for(const k of ['left','top','width','height'])rect.style[k]=a.rect[k]+'%'
          rect.style.backgroundColor=a.color||settings.mark
        }
        if(a.src&&!a.popup){
          const fig=node(leaf.querySelector('.imageFrame')||leaf,'figure','')
          Object.assign(fig.style,{width:a.w+'%',left:a.x+'%',top:a.y+'%'})
          const img=node(fig,'img','');img.src=a.src;img.alt=a.alt
          if(a.text)node(fig,'figcaption','',a.text)
          fig.onclick=()=>show(a,p)
        }
        rail??=node(leaf,'div','mediaRail')
        const kind=a.src?'photo':a.audio?'audio':'note'
        const button=node(rail,'button','marker')
        button.dataset.kind=kind
        button.title=labels[kind]+(a.text||a.alt?' · '+(a.text||a.alt):'')
        button.setAttribute('aria-label',button.title)
        button.dataset.note=a.id
        button.innerHTML=glyph(kind)
        if(!a.public)button.style.background='#6d7880'
        button.onclick=()=>show(a,p)
      }
      if(student)studentLayer(leaf,p,root)
    }
    transition(previous,spread,direction,{...book.design,...pages[current].style})
    if(host)host.pager(first,count)
    else{
      $('#progress div').style.width=(first+count)*100/pages.length+'%'
      $('#jump').value=current+1
      $('#back').disabled=first===0
      $('#forward').disabled=first+count>=book.pages.length
    }
  }
  function go(i){
    if(i<0||i>=book.pages.length||!Number.isInteger(i))return render()
    const dir=Math.sign(i-current)
    current=i
    if(host)return host.go(i,dir)
    render(dir)
  }
  function turn(dir){go(dir<0?first-1:first+count)}
  if(student){
    $('#jump').onchange=e=>go(Number(e.target.value)-1)
    $('#back').onclick=()=>turn(-1)
    $('#forward').onclick=()=>turn(1)
    document.onkeydown=e=>{
      if(editMode||e.target.matches('input,textarea')||$('dialog').open)return
      if(e.key==='ArrowRight')turn(1)
      if(e.key==='ArrowLeft')turn(-1)
    }
    new ResizeObserver(()=>render()).observe(stage)
  }
  let x
  stage.ontouchstart=e=>{x=e.touches[0].clientX}
  stage.ontouchend=e=>{
    const d=e.changedTouches[0].clientX-x
    if(!writing&&!editMode&&Math.abs(d)>60&&!window.getSelection().toString())turn(Math.sign(-d))
  }
  render(host?.direction)
  return {turn,render}
}
