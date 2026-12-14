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
  @keyframes reveal{from{opacity:0}}
  @keyframes slideBook{from{transform:translateX(var(--dir));opacity:.3}}
  @keyframes turnBook{from{transform:rotateY(var(--angle));filter:brightness(.7)}}
  @media(prefers-reduced-motion:reduce){.leaf{animation:none!important}}
  `
  if (student) {
    document.title=book.title
    document.documentElement.lang=book.lang
    style.textContent += `
    *{box-sizing:border-box}body{margin:0;background:#e2edde;font:16px system-ui;color:#203a2e;display:flex;flex-direction:column;height:100dvh}
    button,input{font:inherit;border:1px solid #0002;background:white;color:inherit;border-radius:9px;padding:7px;cursor:pointer}button:disabled{opacity:.35}button:hover{filter:brightness(.95)}
    header,nav{display:flex;align-items:center;gap:12px;padding:10px 14px;background:#fffefa}
    header{padding-right:60px}header b{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    nav{justify-content:center;padding-bottom:5px}nav button{background:var(--accent);color:white;min-width:42px}
    input{width:58px;text-align:center}#stage{flex:1;min-height:0;display:grid;place-items:center;overflow:hidden;touch-action:pan-y}
    dialog{border:0;border-radius:14px;max-width:min(90vw,540px);max-height:85dvh;color:inherit;white-space:pre-wrap;overflow-wrap:anywhere}
    dialog::backdrop{background:#0005}dialog img{max-width:100%;max-height:60dvh}dialog button{display:block;margin:6px 0;text-align:left}
    footer{text-align:center;font-size:10px;background:#fffefa;padding:6px}`
    document.body.insertAdjacentHTML('beforeend',`<header><button id="contents">☰ ${t('Оглавление','Contents')}</button><b></b></header><main id="stage"></main><nav><button id="back" aria-label="${t('Назад','Back')}">‹</button><input id="jump" inputmode="numeric" aria-label="${t('Страница','Page')}"> / ${book.pages.length}<button id="forward" aria-label="${t('Далее','Next')}">›</button></nav><footer>Все права защищены и принадлежат Гальмиз Марии Александровне.</footer><dialog><button id="close">× ${t('Закрыть','Close')}</button><section></section></dialog>`)
    $('header b').textContent=book.title
    $('#close').onclick=()=>$('dialog').close()
    $('#contents').onclick=()=>{
      const section=$('dialog section')
      section.replaceChildren()
      const chapters=book.toc.length?book.toc:book.pages.map(p=>({target:p.id,title:p.title}))
      for(const ch of chapters){
        const index=book.pages.findIndex(p=>p.id===ch.target)
        if(index<0)continue
        const b=document.createElement('button')
        b.textContent=(index===current?'● ':'')+ch.title+' · '+(index+1)
        b.style.marginLeft=(ch.depth||0)*12+'px'
        b.onclick=()=>{$('dialog').close();go(index)}
        section.append(b)
      }
      $('dialog').showModal()
    }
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
    const panel=$('dialog section')
    panel.replaceChildren()
    if(a.quote)node(panel,'blockquote','',a.quote)
    if(a.src){const img=node(panel,'img','');img.src=a.src;img.alt=a.alt}
    node(panel,'p','',a.text)
    $('dialog').showModal()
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
        stage.style.backgroundImage=settings.background?'none':''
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
        Object.assign(root.style,{fontFamily:settings.font,fontSize:settings.size/4+'cqw',lineHeight:settings.leading,padding:settings.margin+'%'})
        const folio=node(leaf,'div','folio',i+1)
        root.onscroll=()=>{folio.hidden=root.scrollHeight>root.clientHeight}
        root.onscroll()
      }
      let markerCount=0
      for(const a of p.notes){
        const top=root&&highlight(root,a,p)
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
        }else{
          const button=node(leaf.querySelector('.imageFrame')||leaf,'button','marker')
          button.title=a.text||a.alt||t('Заметка','Note')
          button.dataset.note=a.id
          button.style.left=(a.rect?Math.min(94,a.rect.left+a.rect.width):94)+'%'
          button.style.top=(a.rect?Math.max(6,a.rect.top):top!=null?Math.min(93,Math.max(6,top/(p.image?root.clientHeight:leaf.clientHeight)*100+2)):8+(markerCount++%9)*10)+'%'
          button.innerHTML=`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M3 4h18v13H10l-6 4v-4H3zM7 9h10M7 13h6"/></svg>`
          if(!a.public)button.style.background='#6d7880'
          button.onclick=()=>show(a,p)
        }
      }
      if(direction){
        const anim={fade:'reveal',slide:'slideBook',flip:'turnBook'}[settings.effect]
        leaf.style.setProperty('--dir',direction*14+'%')
        leaf.style.setProperty('--angle',direction*-70+'deg')
        leaf.style.transformOrigin=direction>0?'left':'right'
        if(anim)leaf.style.animation=anim+' '+settings.duration+'ms ease-out'
      }
    }
    if(host)host.pager(first,count)
    else{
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
      if(e.target.matches('input')||$('dialog').open)return
      if(e.key==='ArrowRight')turn(1)
      if(e.key==='ArrowLeft')turn(-1)
    }
    new ResizeObserver(()=>render()).observe(stage)
  }
  let x
  stage.ontouchstart=e=>{x=e.touches[0].clientX}
  stage.ontouchend=e=>{
    const d=e.changedTouches[0].clientX-x
    if(Math.abs(d)>60&&!window.getSelection().toString())turn(Math.sign(-d))
  }
  render(host?.direction)
  return {turn,render}
}
