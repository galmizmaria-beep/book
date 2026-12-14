'use strict'
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)]
let en=false
try{en=localStorage.getItem('editorLang')==='en'}catch{}
const t=(ru,eng)=>en?eng:ru
const icon=i=>i?`<i data-lucide="${i}"></i>`:''
function btn(action,i,label='',cls='',disabled=false){
  const [name,...parts]=action.split(':')
  return `<button type="button" class="${cls}" data-action="${name}" data-value="${esc(parts.join(':'))}" title="${esc(label)}" aria-label="${esc(label)}" ${disabled?'disabled':''}>${icon(i)}${cls.includes('sq')?'':`<span>${esc(label)}</span>`}</button>`
}
const sq=(a,i,label,cls='plain',off=false)=>btn(a,i,label,cls+' sq',off)
const field=(label,id,value='',type='text',extra='')=>`<label>${label}<input type="${type}" id="${id}" value="${esc(value)}" ${extra}></label>`
const check=(label,id,v)=>`<label class="check"><input type="checkbox" id="${id}" ${v?'checked':''}>${label}</label>`
const options=(items,v)=>items.map(([k,l])=>`<option value="${esc(k)}" ${String(v)===String(k)?'selected':''}>${esc(l)}</option>`).join('')
const select=(label,id,items,v)=>`<label>${label}<select id="${id}">${options(items,v)}</select></label>`
const hint=s=>`<p class="hint">${esc(s)}</p>`
const modal=$('#modal'),aside=$('aside')
const icons=()=>lucide.createIcons({attrs:{'aria-hidden':'true'}})
let b=demo(),index=matchMedia('(max-width:620px)').matches?0:1,tab=0,device='desktop',view,selected=new Set(),scope='all',filter=false
let undo=[],redo=[],saved='',timer,toastTimer,db,anchor={},artDraft,importing=false
const current=()=>b.pages[index]
const titlePage=i=>t('Страница ','Page ')+(i+1)
const goLabel=()=>t('Перейти','Go')
const editLabel=()=>t('Изменить','Edit')
const delLabel=()=>t('Удалить','Delete')
const backLabel=()=>t('Назад','Back')
const saveLabel=()=>t('Сохранить','Save')
const addLabel=()=>t('Добавить','Add')
const newLabel=()=>t('Создать подборку','Create collection')
const exportLabel=()=>t('Скачать HTML','Download HTML')
const genLabel=()=>t('Вставка в Genially','Embed in Genially')
const closeLabel=()=>t('Закрыть','Close')
const saveProject=()=>t('Сохранить проект','Save project')
function toast(message,persistent=false){
  if(modal.open){
    let el=$('#error')
    if(!el){el=document.createElement('p');el.id='error';el.style.color='#a23d2c';modal.append(el)}
    el.textContent=message
    el.scrollIntoView?.({block:'nearest'})
    return
  }
  clearTimeout(toastTimer)
  $('#toast').innerHTML=esc(message)+(persistent?btn('save','download',saveProject(),'tiny')+sq('dismiss','x',closeLabel(),'tiny'):'')
  $('#toast').hidden=false
  if(persistent)icons()
  else toastTimer=setTimeout(()=>$('#toast').hidden=true,4200)
}
function dialog(title,content,submit,accept=saveLabel(),large=false){
  modal.className=large?'large':''
  modal.innerHTML=`<div class="row"><h2>${esc(title)}</h2>${sq('close','x',closeLabel())}</div>${content}${submit?`<div class="actions">${btn('close','',t('Отмена','Cancel'))}${btn('ok','check',accept,'primary')}</div>`:''}`
  if(submit)modal.querySelector('[data-action=ok]').onclick=async e=>{
    const button=e.currentTarget
    button.disabled=true
    try{if(await submit()!==false&&button.isConnected)modal.close()}catch(err){toast(err.message)}finally{button.disabled=false}
  }
  icons()
  if(!modal.open)modal.showModal()
}
function rename(title,initial,change){
  dialog(title,field(t('Название','Title'),'value',initial,'text','maxlength="180"'),()=>{
    const v=$('#value').value.trim()
    if(!v)throw Error(t('Введите название','Enter a title'))
    change(v)
  })
  $('#value').select()
  $('#value').onkeydown=e=>{if(e.key==='Enter')modal.querySelector('[data-action=ok]').click()}
}
function snapshot(){return {b:structuredClone(b),index}}
function change(fn){
  const before=snapshot()
  try{fn()}catch(err){b=before.b;index=before.index;throw err}
  undo.push(before)
  if(undo.length>24)undo.shift()
  redo=[]
  modified()
}
function modified(){
  selected=new Set([...selected].filter(id=>b.pages.some(p=>p.id===id)))
  index=Math.max(0,Math.min(index,b.pages.length-1))
  draw()
  clearTimeout(timer)
  timer=setTimeout(autosave,350)
}
function historyMove(from,to){
  if(!from.length)return
  to.push(snapshot())
  ;({b,index}=from.pop())
  modified()
}
function replaceProject(data){
  change(()=>{b=data;index=0;scope='all';selected.clear();tab=0;artDraft=null})
}
function autosave(){
  try{
    const tx=db.transaction('projects','readwrite')
    const time=new Date().toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'})
    tx.objectStore('projects').put({b,index,time},'active')
    tx.oncomplete=()=>{saved=time;statusLine()}
    tx.onabort=saveError
  }catch{saveError()}
}
function saveError(){
  saved='!'
  statusLine()
  toast(t('Автосохранение недоступно. Скачайте проект.','Autosave unavailable. Download your project.'),true)
}
function statusLine(){
  $('#saved').innerHTML=icon(saved==='!'?'cloud-off':'check-check')+'<span>'+esc(saved==='!'?t('Не сохранено','Unsaved'):saved?t('Сохранено в браузере · ','Saved locally · ')+saved:t('Демопроект','Demo project'))+'</span>'
  icons()
}
function start(){
  draw()
  try{
    const req=indexedDB.open('book-workshop',1)
    req.onupgradeneeded=()=>req.result.createObjectStore('projects')
    req.onerror=saveError
    req.onsuccess=()=>{
      db=req.result
      const get=db.transaction('projects').objectStore('projects').get('active')
      get.onsuccess=()=>{
        if(!get.result||undo.length)return
        try{
          b=validate(get.result.b);index=Math.min(get.result.index,b.pages.length-1)
          saved=get.result.time
          draw()
        }catch{toast(t('Не удалось восстановить проект','Could not restore project'))}
      }
    }
  }catch{saveError()}
}
function draw(){
  document.title=b.title+' · '+t('Книжная мастерская','Book Workshop')
  document.documentElement.lang=en?'en':'ru'
  const title=t('Книжная мастерская','Book Workshop')
  $('#header').innerHTML=`<div class="brand"><img src="assets/logo.svg" alt="">${title}</div>`+
    sq('undo','undo-2',t('Отменить','Undo'),'plain',!undo.length)+sq('redo','redo-2',t('Повторить','Redo'),'plain',!redo.length)+'<div class="sep"></div>'+
    btn('load','folder-open',t('Загрузить проект','Open project'),'file plain')+btn('save','save',saveProject(),'file')+
    btn('gen','blocks','Genially','gen')+btn('test','play',t('Тест','Test'),'test')+btn('html','download',exportLabel(),'primary')
  $('#project').innerHTML=sq('mobile','sliders-horizontal',t('Настройки','Settings'),'mobile')+`<button class="projectName plain" data-action="rename" title="${editLabel()}"><span>${esc(b.title)}</span>${icon('pencil')}</button><div id="saved"></div>`
  statusLine()
  $('#controls').innerHTML=`<div class="segments view">${btn('single','file',t('Страница','Page'),b.spread?'':'on')}${btn('spread','book-open',t('Разворот','Spread'),b.spread?'on':'')}</div><div class="row"><div class="segments">${[['desktop','monitor',t('Компьютер','Desktop')],['tablet','tablet',t('Планшет','Tablet')],['phone','smartphone',t('Телефон','Phone')]].map(([k,i,l])=>sq('device:'+k,i,l,device===k?'on':'')).join('')}</div><div class="sep"></div>${sq('full',$('#preview').classList.contains('expanded')?'minimize':'maximize',t('Полный экран','Full screen'))}</div>`
  panel()
  preview()
}
function preview(direction=0){
  $('#selection').hidden=true
  view=reader(b,{index,device,direction,go,pager,open:(a,p)=>{
    index=b.pages.indexOf(p);panel();a.src?art(a):note(a)
  }})
  icons()
}
function pager(first,count){
  $('#pager').innerHTML=sq('contents','list',t('Оглавление','Contents'),'plain left')+
    sq('back','chevron-left',backLabel(),'',!first)+
    `<div class="pageCount"><span>${count===2?t('Страницы','Pages'):t('Страница','Page')}</span><input id="jump" inputmode="numeric" aria-label="${goLabel()}" value="${count===2?(first+1)+'–'+(first+2):index+1}"> ${t('из','of')} ${b.pages.length}</div>`+
    sq('next','chevron-right',t('Вперёд','Next'),'',first+count>=b.pages.length)+
    (current().image?sq('area','scan',t('Выделить область','Select area'),'plain right'):btn('edit','square-pen',t('Править текст','Edit text'),'plain right'))
  $('#jump').onfocus=e=>e.target.select()
  $('#jump').onchange=e=>go(Number(e.target.value)-1)
  $('#jump').onkeydown=e=>{if(e.key==='Enter')e.target.blur()}
  $('#pager').style.setProperty('--green',current().style.accent||b.design.accent)
  icons()
}
function go(i,direction=Math.sign(i-index)){
  if(Number.isInteger(i)&&i>=0&&i<b.pages.length)index=i
  panel()
  preview(direction)
}
function openTab(n){
  tab=n
  if(matchMedia('(max-width:850px)').matches)aside.classList.add('open')
  panel();$('#panel').scrollTop=0
}
function thumb(p){
  return p.image?`<img src="${p.image}" alt="">`:`<span class="thumb">${icon('file-text')}</span>`
}
function panel(){
  const tabs=[['book-open',t('Книга','Book')],['list-tree',t('Оглавление','Contents')],['files',t('Страницы','Pages')],['palette',t('Дизайн','Design')],['book-open-check',t('Перелистывание','Transitions')],['sticky-note',t('Заметки','Notes')],['image',t('Иллюстрации','Illustrations')],['download',t('Экспорт','Export')]]
  $('#tabs').innerHTML=tabs.map(([i,l],n)=>btn('tab:'+n,i,l,n===tab?'on':'')).join('')
  const section=$('#panel'),scroll=section.scrollTop
  const p=current()
  let out=`<div class="row between"><h2>${tabs[tab][1]}</h2>${sq('mobile','x',closeLabel(),'mobile plain')}</div>`
  if(tab===0){
    out+=`<button class="drop" data-action="import">${icon('cloud-upload')}<b>${t('Импортировать книгу','Import book')}</b><small>${t('Перетащите файлы или нажмите сюда','Drop files here or click to browse')}</small><small>PDF, DOCX, EPUB, TXT, JPG, PNG, WebP</small></button>`+
      btn('new','plus',newLabel(),'wide')+btn('paste','clipboard-paste',t('Вставить текст','Paste text'),'wide')+
      `<hr><h3>${t('Текущая книга','Current book')}</h3><div class="item">${thumb(b.pages[0])}<div class="grow"><div class="truncate">${esc(b.title)}</div><small>${t('Страниц','Pages')} · ${b.pages.length}</small></div>${sq('bookMenu','ellipsis',t('Действия с книгой','Book actions'))}</div>`+
      `<div class="row between"><small>${t('Язык редактора','Editor language')}</small><div class="segments">${btn('ru','','RU',!en?'on':'')}${btn('en','','EN',en?'on':'')}</div></div>`
  }
  if(tab===1){
    out+=btn('chapter','plus',t('Добавить главу','Add chapter'),'wide tint')+btn('auto','list-start',t('Собрать по заголовкам','Build from headings'),'wide')
    b.toc.forEach((c,i)=>{
      const n=b.pages.findIndex(p=>p.id===c.target)
      out+=`<div class="item ${n===index?'active':''}" style="padding-left:${10+Math.min(3,c.depth)*10}px"><button class="plain grow" style="white-space:normal;text-align:left;justify-content:start" data-action="go" data-value="${n}">${n<0?'⚠':n+1}. ${esc(c.title)} ${b.pages[n]?.hidden?icon('eye-off'):''}</button>${sq('upChapter:'+i,'chevron-up',t('Выше','Up'),'plain',!i)}${sq('downChapter:'+i,'chevron-down',t('Ниже','Down'),'plain',i===b.toc.length-1)}${sq('chapter:'+i,'pencil',editLabel())}</div>`
    })
  }
  if(tab===2){
    out+=`<div class="row wrap">${btn('blank','plus',t('Страница','Page'),'tint')}${sq('left','arrow-up',t('Выше','Up'),'',!index)}${sq('right','arrow-down',t('Ниже','Down'),'',index===b.pages.length-1)}${sq('duplicate','copy',t('Дублировать','Duplicate'),'')}${sq('remove','trash-2',delLabel(),'danger',b.pages.length===1)}</div>`+
      `<div class="row wrap">${btn('pageName','pencil',t('Название','Title'),'tiny plain')}${btn('hide',p.hidden?'eye':'eye-off',p.hidden?t('Показать','Show'):t('Скрыть','Hide'),'tiny plain')}${!p.image?btn('edit','square-pen',t('Текст','Text'),'tiny plain'):''}</div>`+
      scopeSelect()+`<div class="row">${btn('tab:3','palette',tabs[3][1],'tiny')}${btn('tab:4','book-open',tabs[4][1],'tiny')}</div>`
    b.pages.forEach((pg,n)=>{
      out+=`<div class="item ${index===n?'active':''}"><input type="checkbox" aria-label="${titlePage(n)}" data-choose="${pg.id}" ${selected.has(pg.id)?'checked':''}><button class="plain grow" style="white-space:normal;justify-content:start;text-align:left" data-action="go" data-value="${n}">${thumb(pg)}<span class="grow">${n+1}. ${esc(pg.title)}</span>${pg.hidden?icon('eye-off'):''}</button></div>`
    })
  }
  if(tab===3||tab===4)out+=settings(tab)
  if(tab===5||tab===6){
    out+=hint(t('Выделите фразу в книге или добавьте материал ко всей странице.','Select text or add material to the page.'))+
      btn(tab===5?'note':'art','plus',tab===5?t('Добавить заметку','Add note'):t('Создать иллюстрацию','Create illustration'),'wide tint')
    if(p.image)out+=btn('area','scan',t('Выделить область','Select area'),'wide')
    out+=check(t('Только текущая страница','Current page only'),'filter',filter)
    b.pages.forEach((pg,i)=>pg.notes.forEach((a,j)=>{
      if((filter&&i!==index)||Boolean(a.src)!==(tab===6))return
      out+=`<div class="item">${a.src?`<img src="${a.src}" alt="">`:''}<div class="grow"><small>${titlePage(i)} · ${a.public?t('Ученикам','Public'):t('Личная','Private')}</small><div class="truncate">${esc(a.text||a.alt||a.quote)}</div></div>${sq('go:'+i,'locate',goLabel())}${sq('annotation:'+i+':'+j,'pencil',editLabel())}</div>`
    }))
    if(tab===6)out+=`<hr><h3>${t('Галерея','Gallery')}</h3>`+btn('upload','image-plus',t('Загрузить изображение','Upload image'),'wide')+`<div class="gallery">${b.gallery.map((src,i)=>`<button class="item" data-action="use" data-value="${i}"><img src="${src}" alt="${i+1}"></button>`).join('')}</div>`
  }
  if(tab===7){
    out+=btn('save','save',saveProject(),'wide')+hint(t('Файл .bookproj содержит все материалы для дальнейшей работы.','The .bookproj file includes all editing materials.'))+
      btn('test','play',t('Тест ученика','Student preview'),'wide')+btn('html','download',exportLabel(),'wide primary')+
      hint(t('Книга открывается без сети. Скрытые страницы и личные заметки исключены.','Works offline. Hidden pages and private notes are excluded.'))+btn('gen','blocks',genLabel(),'wide')
  }
  section.innerHTML=out;section.scrollTop=scroll
  icons()
}
function scopeSelect(){
  return select(t('Применить к','Apply to'),'scope',[['all',t('Вся книга','Whole book')],['current',t('Текущая страница','Current page')],['selected',t('Выбранные страницы','Selected pages')+' ('+selected.size+')']],scope)
}
const palettes=[['#fff9e9','#352e24','#317449','#438252','#ffe19b'],['#ffffff','#243851','#3065a0','#397ec4','#bfdfff'],['#252940','#f5eede','#9369c8','#a151a9','#905936']]
function settings(n){
  const s={...b.design,...(scope==='all'?{}:current().style)}
  let out=scopeSelect()
  if(scope==='all'&&Object.keys(current().style).length)out+=hint(t('У страницы есть собственные настройки.','This page has local overrides.'))
  if(n===3){
    out+=`<div class="swatches">${palettes.map((a,i)=>`<button data-action="palette" data-value="${i}" aria-label="${t('Палитра','Palette')} ${i+1}">${a.map(c=>`<i style="background:${c}"></i>`).join('')}</button>`).join('')}</div>`
    const colors={paper:t('Бумага','Paper'),ink:t('Текст','Text'),accent:t('Кнопки','Buttons'),note:t('Заметки','Notes'),mark:t('Выделение','Highlight'),background:t('Фон','Backdrop')}
    out+='<div class="swatches">'+Object.entries(colors).map(([k,l])=>field(l,k,s[k]||'#a7d8ff','color','data-style')).join('')+'</div>'+btn('landscape','trees',t('Вернуть пейзаж','Restore landscape'),'tiny')
    out+=select(t('Шрифт','Font'),'font',['Georgia','Arial','Verdana','Times New Roman','Courier New'].map(a=>[a,a]),s.font)
    for(const [k,l,min,max,step] of [['size',t('Размер текста','Text size'),12,36,1],['leading',t('Интервал','Line height'),1,2.4,.05],['margin',t('Поля','Margins'),2,20,1]])out+=field(l+' · '+esc(s[k]),k,s[k],'range',`min="${min}" max="${max}" step="${step}" data-style`)
    out+=select(t('Язык читалки','Reader language'),'lang',[['ru','Русский'],['en','English']],b.lang)
  }else{
    out+=select(t('Эффект','Effect'),'effect',[['none',t('Без анимации','None')],['fade',t('Плавное появление','Fade')],['slide',t('Сдвиг','Slide')],['flip',t('Книжный перелист','Book flip')]],s.effect)
    out+=field(t('Длительность','Duration')+' · '+esc(s.duration)+' ms','duration',s.duration,'range','min="100" max="2000" step="50" data-style')+check(t('Одиночная обложка','Single cover'),'cover',b.cover)+btn('play','play',t('Посмотреть эффект','Preview effect'),'wide')
  }
  return out+btn('reset','rotate-ccw',t('Сбросить настройки','Reset settings'),'wide')
}
function applyStyle(values,reset=false){
  const targets=scope==='all'?[b.design]:b.pages.filter(p=>scope==='current'?p===current():selected.has(p.id)).map(p=>p.style)
  if(!targets.length)return toast(t('Отметьте страницы во вкладке «Страницы»','Select pages in Pages first'))
  change(()=>targets.forEach(obj=>{
    if(reset){
      for(const k of Object.keys(base))if((tab===4)===['effect','duration'].includes(k)){
        if(scope==='all')obj[k]=base[k];else delete obj[k]
      }
    }else Object.assign(obj,values)
  }))
  if(tab===4)preview(1)
}
function editText(p){
  if(p.image)return
  const tools=[['bold','bold',t('Жирный','Bold')],['italic','italic',t('Курсив','Italic')],['formatBlock:h2','heading-2',t('Заголовок','Heading')],['formatBlock:p','pilcrow',t('Абзац','Paragraph')],['justifyLeft','align-left','←'],['justifyCenter','align-center','↔'],['justifyRight','align-right','→'],['insertUnorderedList','list',t('Список','List')],['insertOrderedList','list-ordered','1, 2, 3'],['createLink','link',t('Ссылка','Link')]]
  dialog(p.title,`<div class="row wrap" id="tools">${tools.map(([cmd,i,l])=>sq('format:'+cmd,i,l)).join('')}${btn('split','scissors',t('Разбить здесь','Split here'),'tiny')}</div><div contenteditable="true" class="editable" id="text">${clean(p.html)}</div>`,()=>{
    const html=clean($('#text').innerHTML)
    change(()=>{p.html=html})
  },saveLabel(),true)
  $('#tools').onmousedown=e=>e.preventDefault()
  $('#text').focus()
  $('#text').onpaste=e=>{
    e.preventDefault()
    document.execCommand('insertText',false,e.clipboardData.getData('text/plain'))
  }
}
function split(){
  const sel=window.getSelection()
  if(!sel.rangeCount||!$('#text').contains(sel.focusNode))return
  const range=sel.getRangeAt(0)
  range.setEndAfter($('#text').lastChild)
  const tmp=document.createElement('div')
  tmp.append(range.extractContents())
  change(()=>{
    current().html=clean($('#text').innerHTML)
    b.pages.splice(++index,0,page(titlePage(index),clean(tmp.innerHTML)))
  })
  modal.close()
}
function chapter(value){
  const c=b.toc[value]
  dialog(t('Глава','Chapter'),field(t('Название','Title'),'value',c?.title||current().title)+
    select(t('Страница','Page'),'target',b.pages.map((p,i)=>[p.id,(i+1)+'. '+p.title]),c?.target||current().id)+
    field(t('Уровень вложенности','Nesting level'),'depth',c?.depth||0,'number','min="0" max="6"')+(c?btn('delChapter:'+value,'trash-2',delLabel(),'danger'):''),()=>{
      const title=$('#value').value.trim()
      if(!title)throw Error(t('Укажите название','Enter a title'))
      const item={title,target:$('#target').value,depth:Math.max(0,Math.min(6,+$('#depth').value))}
      change(()=>{if(c)b.toc[value]=item;else b.toc.push(item)})
    })
}
function addPages(chunk,ids,replace,name){
  const pages=ids.map(i=>chunk.pages[i])
  const toc=chunk.toc.filter(c=>pages.some(p=>p.id===c.target))
  if(replace)replaceProject({...project(name,pages),toc})
  else change(()=>{index=b.pages.length;b.pages.push(...pages);b.toc.push(...toc)})
  openTab(2)
}
async function loadFiles(files){
  if(importing||!files.length)return
  importing=true
  try{
    toast(t('Читаю файлы…','Reading files…'))
    const chunk=await importFiles(files)
    const name=files[0].name.replace(/\.[^.]+$/,'')
    $('#toast').hidden=true
    dialog(t('Импорт книги','Import book'),
      select(t('Действие','Action'),'mode',[['new',t('Создать новый проект','New project')],['add',t('Добавить страницы','Append pages')]],'new')+
      select(t('Страницы','Pages'),'which',[['all',t('Все','All')],['some',t('Только выбранные','Selected only')],['range',t('Диапазон','Range')]],'all')+
      field(t('Диапазон','Range'),'range','','text','placeholder="3–7, 12, 16–18"')+
      `<div style="max-height:34vh;overflow:auto">${chunk.pages.map((p,i)=>`<label class="item"><input type="checkbox" class="importPage" value="${i}">${thumb(p)}${i+1}. ${esc(p.title)}</label>`).join('')}</div>`,async()=>{
        const ids=$('#which').value==='range'?ranges($('#range').value,chunk.pages.length):$('#which').value==='some'?$$('.importPage:checked').map(el=>+el.value):chunk.pages.map((_,i)=>i)
        if(!ids.length)throw Error(t('Выберите страницы','Select pages'))
        const replace=$('#mode').value==='new'
        const button=modal.querySelector('[data-action=ok]')
        button.textContent=t('Добавляю…','Importing…')
        for(const resource of chunk.resources)for(const id of ids){
          const n=resource.pages.indexOf(chunk.pages[id])
          if(n>=0)await resource.render(n,false)
        }
        if(!button.isConnected||!modal.open)return
        addPages(chunk,ids,replace,name)
      },t('Импортировать','Import'))
    modal.addEventListener('close',()=>chunk.resources.forEach(r=>r.destroy()),{once:true})
    $('#range').oninput=()=>$('#which').value='range'
    $$('.importPage').forEach(el=>el.onchange=()=>$('#which').value='some')
  }catch(err){toast(t('Ошибка импорта. ','Import error. ')+(err.message||''))}
  finally{importing=false}
}
function selectText(){
  const sel=window.getSelection()
  const root=sel.anchorNode?.parentElement?.closest('.leaf')
  if(!root||!sel.rangeCount||sel.isCollapsed||!root.contains(sel.focusNode))return
  const range=sel.getRangeAt(0),text=range.cloneContents().textContent
  if(!text.trim())return
  if(!root.querySelector('.copy,.pdfText'))return
  const before=range.cloneRange()
  before.selectNodeContents(root.querySelector('.copy,.pdfText'))
  before.setEnd(range.startContainer,range.startOffset)
  anchor={quote:text,offset:before.cloneContents().textContent.length}
  index=b.pages.findIndex(p=>p.id===root.dataset.page)
  const pos=range.getBoundingClientRect()
  selectionMenu(pos.left,pos.top)
}
function selectionMenu(x,y){
  const menu=$('#selection')
  menu.innerHTML=btn('quoteNote','sticky-note',t('Заметка','Note'),'tiny')+btn('quoteArt','image',t('Иллюстрация','Illustration'),'tiny')
  menu.hidden=false
  menu.style.left=Math.max(4,Math.min(x,innerWidth-272))+'px'
  menu.style.top=Math.max(5,y-56)+'px'
  icons()
}
function area(){
  aside.classList.remove('open')
  toast(t('Протяните рамку на странице','Drag a box on the page'))
  const leaf=$$('.leaf').find(el=>el.dataset.page===current().id)
  const overlay=document.createElement('div')
  overlay.style='position:absolute;inset:0;cursor:crosshair;touch-action:none;z-index:5'
  overlay.innerHTML='<div class="region"></div>'
  const frame=leaf.querySelector('.imageFrame')||leaf
  frame.append(overlay)
  overlay.onpointerdown=e=>{
    overlay.setPointerCapture(e.pointerId)
    const bounds=frame.getBoundingClientRect()
    const point=e=>[Math.max(0,Math.min(100,(e.clientX-bounds.left)/bounds.width*100)),Math.max(0,Math.min(100,(e.clientY-bounds.top)/bounds.height*100))]
    const [x,y]=point(e)
    overlay.onpointermove=e=>{
      const [x2,y2]=point(e)
      anchor={rect:{left:Math.min(x,x2),top:Math.min(y,y2),width:Math.abs(x-x2),height:Math.abs(y-y2)}}
      for(const k in anchor.rect)overlay.firstChild.style[k]=anchor.rect[k]+'%'
    }
    overlay.onpointerup=e=>{
      overlay.onpointermove(e)
      overlay.remove()
      selectionMenu(e.clientX,e.clientY)
    }
  }
}
function note(a={}){
  const p=current()
  dialog(t('Заметка','Note'),field(t('Цитата (необязательно)','Quote (optional)'),'quote',a.quote)+
    `<label>${t('Текст заметки','Note text')}<textarea id="note">${esc(a.text)}</textarea></label>`+
    field(t('Цвет выделения','Highlight color'),'color',a.color||p.style.mark||b.design.mark,'color')+
    check(t('Показывать ученикам','Show to students'),'public',a.public)+(a.id?btn('deleteNote:'+a.id,'trash-2',delLabel(),'danger'):''),()=>{
      const text=$('#note').value.trim()
      if(!text)throw Error(t('Напишите заметку','Enter a note'))
      const item={...a,id:a.id||uid(),quote:$('#quote').value,text,public:$('#public').checked,color:$('#color').value}
      change(()=>{if(a.id)Object.assign(a,item);else p.notes.push(item)})
    })
}
function attach(a){
  const p=current()
  dialog(t('Размещение','Placement'),`<img src="${a.src}" style="max-height:110px;max-width:100%" alt="">`+field(t('Цитата','Quote'),'quote',a.quote)+field(t('Подпись','Caption'),'caption',a.text)+field(t('Альтернативный текст','Alternative text'),'alt',a.alt)+
    select(t('Показ','Display'),'placement',[['inline',t('На странице','On page')],['popup',t('По маркеру','On click')]],a.popup?'popup':'inline')+
    '<div class="row">'+[['x','X',10],['y','Y',10],['w',t('Ширина','Width'),40]].map(([k,label,v])=>field(label+' %',k,a[k]??v,'number','min="0" max="100"')).join('')+'</div>'+
    check(t('Показывать ученикам','Show to students'),'public',a.public??true)+(a.id?btn('deleteNote:'+a.id,'trash-2',delLabel(),'danger'):''),()=>{
      const val=k=>Math.min(100,Math.max(0,+$('#'+k).value))
      const w=Math.max(5,val('w'))
      const item={...a,id:a.id||uid(),quote:$('#quote').value,text:$('#caption').value,alt:$('#alt').value,w,x:Math.min(100-w,val('x')),y:Math.min(95,val('y')),popup:$('#placement').value==='popup',public:$('#public').checked}
      change(()=>{if(a.id)Object.assign(a,item);else p.notes.push(item);if(!b.gallery.includes(a.src))b.gallery.push(a.src)})
    },t('Прикрепить','Attach'))
}
function art(a={}){
  if(a.src)return attach(a)
  if(!artDraft||a.quote||a.rect||artDraft.page!==current().id)artDraft={page:current().id,anchor:a,prompt:a.quote||''}
  const draft=artDraft
  dialog(t('Создать иллюстрацию','Create illustration'),
    `<label>${t('Описание','Description')}<textarea id="prompt">${esc(draft.prompt)}</textarea></label>`+
    select(t('Стиль','Style'),'artStyle',[['watercolor',t('Акварель','Watercolor')],['storybook',t('Книжная графика','Storybook')],['pixel art',t('Пиксельный','Pixel art')]],draft.style)+
    select(t('Формат','Format'),'size',[['1024x1024',t('Квадрат','Square')],['1024x1536',t('Портрет','Portrait')],['1536x1024',t('Пейзаж','Landscape')]],draft.size)+
    field(t('Пароль сервера генерации','Generation server password'),'token','','password','autocomplete="off"')+
    hint(t('При генерации на сервер отправятся описание, стиль и формат. Можно загрузить свою картинку.','Generation sends the description, style and size to the server. You can also upload a picture.'))+
    btn('generate','sparkles',draft.pending?t('Создаю…','Generating…'):draft.src?t('Перегенерировать','Regenerate'):t('Сгенерировать','Generate'),'primary wide',draft.pending)+btn('uploadArt','upload',t('Загрузить свою','Upload your own'),'wide')+
    `<div id="generated">${draft.src?`<img src="${draft.src}" alt="">`+btn('attach','plus',t('Прикрепить','Attach'))+btn('gallery','images',t('В галерею','To gallery')):''}</div>`)
  $('#prompt').oninput=e=>draft.prompt=e.target.value
  $('#artStyle').onchange=e=>draft.style=e.target.value
  $('#size').onchange=e=>draft.size=e.target.value
}
async function generate(){
  const d=artDraft,button=modal.querySelector('[data-action=generate]')
  if(!d.prompt.trim())return toast(t('Добавьте описание','Enter a description'))
  d.pending=true;button.disabled=true;button.textContent=t('Создаю…','Generating…')
  try{
    const res=await fetch('./api/illustrate',{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+$('#token').value},body:JSON.stringify({prompt:d.prompt,style:$('#artStyle').value,size:$('#size').value})})
    if(!res.ok)throw Error(String(res.status))
    const {src}=await res.json()
    if(!imageOK(src))throw Error()
    d.src=src;d.pending=false
    if(modal.open&&button.isConnected)art()
    else toast(t('Иллюстрация готова. Откройте создание иллюстрации.','Illustration ready. Reopen the generator.'))
  }catch(err){
    toast(err.message==='401'?t('Проверьте пароль','Check password'):err.message==='429'?t('Лимит запросов исчерпан','Rate limit reached'):t('Генерация недоступна. Проверьте подключение сервера или загрузите файл.','Generation unavailable. Check server or upload an image.'))
  }finally{d.pending=false;button.disabled=false;button.textContent=t('Сгенерировать','Generate')}
}
function publish(kind){
  const data=published(b)
  if(!data.pages.length)return toast(t('Нет видимых страниц','No visible pages'))
  const broken=b.toc.filter(c=>!b.pages.some(p=>p.id===c.target))
  if(broken.length&&kind!=='test'){
    openTab(1)
    return toast(t('Исправьте ссылки оглавления: ','Fix contents links: ')+broken.map(c=>c.title).join(', '))
  }
  const html=exportHTML(data)
  if(kind==='html')return download(html,b.title+'.html','text/html')
  if(kind==='test'){
    modal.className='student'
    modal.innerHTML=sq('close','x',closeLabel(),'')+'<iframe sandbox="allow-scripts allow-popups" title="Student"></iframe>'
    modal.querySelector('iframe').srcdoc=html
    icons();modal.showModal()
    return
  }
  dialog(genLabel(),hint(t('Скачайте HTML и разместите на HTTPS-хостинге, который разрешает iframe. Вставьте адрес книги и скопируйте код в Genially. Проверьте опубликованный слайд.','Download the HTML and host it on HTTPS with iframe support. Paste the URL and copy the code to Genially. Check the published slide.'))+
    btn('compress','package',t('Сжать код для Genially','Optimize for Genially'),'wide tint')+
    '<div id="sizeInfo"></div>'+field(t('Адрес книги','Book URL'),'url','','url','placeholder="https://…"')+
    '<div class="row">'+field(t('Ширина','Width'),'width','100%')+field(t('Высота','Height'),'height','600')+'</div>'+
    '<textarea id="code" readonly></textarea>'+btn('copy','copy',t('Скопировать код','Copy code'),'wide primary',true)+
    `<a id="link" hidden target="_blank" rel="noopener noreferrer">${t('Открыть книгу','Open book')}</a>`)
  for(const id of ['url','width','height'])$('#'+id).oninput=()=>{
    $('#code').value=''
    $('#link').hidden=true
    const copy=modal.querySelector('[data-action=copy]')
    copy.disabled=true
    try{
      const url=new URL($('#url').value)
      if(url.protocol!=='https:'||url.username||url.password)return
      const w=$('#width').value,h=$('#height').value
      if(![w,h].every(s=>/^[1-9]\d{0,3}%?$/.test(s)))return
      $('#link').hidden=false;$('#link').href=url.href
      $('#code').value=`<iframe src="${esc(url.href)}" title="${esc(b.title)}" width="${w}" height="${h}" style="border:0" allowfullscreen></iframe>`
      copy.disabled=false
    }catch{}
  }
  modal.querySelector('[data-action=compress]').onclick=async e=>{
    const button=e.currentTarget
    button.disabled=true
    try{
      const mini=await optimized(data)
      const kb=s=>(new Blob([s]).size/1024).toFixed(1)+' KB'
      if(!button.isConnected)return
      $('#sizeInfo').textContent=kb(html)+' → '+kb(mini)
      download(mini,b.title+'.html','text/html')
    }catch{toast(t('Не удалось сжать книгу','Optimization failed'))}
    finally{button.disabled=false}
  }
}
function swap(array,from,to){
  if(to<0||to>=array.length)return
  change(()=>{
    ;[array[from],array[to]]=[array[to],array[from]]
    if(array===b.pages)index=to
  })
}
function dispatch(action,value){
  const p=current(),n=Number(value)
  switch(action){
    case 'tab':return openTab(n)
    case 'mobile':return aside.classList.toggle('open')
    case 'dismiss':return $('#toast').hidden=true
    case 'close':return modal.close()
    case 'undo':return historyMove(undo,redo)
    case 'redo':return historyMove(redo,undo)
    case 'rename':return rename(t('Название проекта','Project title'),b.title,title=>change(()=>b.title=title))
    case 'load':case 'import':return $('#'+action).click()
    case 'save':return download(pack(b),b.title+'.bookproj','application/zip')
    case 'gen':case 'test':case 'html':return publish(action)
    case 'copy':{
      const code=$('#code')
      code.select()
      return navigator.clipboard?.writeText(code.value).then(()=>toast(t('Скопировано','Copied'))).catch(()=>document.execCommand('copy'))??document.execCommand('copy')
    }
    case 'ru':case 'en':
      en=action==='en'
      try{localStorage.setItem('editorLang',action)}catch{}
      return draw()
    case 'single':case 'spread':return change(()=>b.spread=action==='spread')
    case 'device':device=value;return previewAndControls()
    case 'full':
      $('#preview').classList.toggle('expanded')
      return draw()
    case 'go':aside.classList.remove('open');return go(n)
    case 'back':return view.turn(-1)
    case 'next':return view.turn(1)
    case 'play':return preview(1)
    case 'contents':return openTab(1)
    case 'bookMenu':return dialog(b.title,btn('rename','pencil',t('Переименовать','Rename'),'wide')+btn('pages','files',t('Управление страницами','Manage pages'),'wide')+btn('demo','book-open',t('Открыть демопроект','Open demo'),'wide'))
    case 'demo':modal.close();return replaceProject(demo())
    case 'pages':modal.close();return openTab(2)
    case 'new':return rename(newLabel(),t('Новая книга','New book'),title=>{
      replaceProject(project(title,[page(titlePage(0))]))
      openTab(2)

    })
    case 'paste':return dialog(t('Вставить текст','Paste text'),field(t('Заголовок','Title'),'value',titlePage(b.pages.length))+'<label>'+t('Текст','Text')+'<textarea id="paste"></textarea></label>'+check(t('Создать новый проект','New project'),'replace',false),()=>{
      const text=$('#paste').value.trim(),name=$('#value').value.trim()||titlePage(b.pages.length)
      if(!text)throw Error(t('Введите текст','Enter text'))
      const pages=text.split(/\f/).map((s,i)=>page(name+(i?' · '+(i+1):''),plain(s)))
      addPages({pages,toc:[]},pages.map((_,i)=>i),$('#replace').checked,name)
    },addLabel())
    case 'blank':return change(()=>{b.pages.splice(++index,0,page(titlePage(index)))})
    case 'edit':return editText(p)
    case 'format':{
      const [cmd,arg]=value.split(':')
      let param=arg
      if(cmd==='createLink'){
        param=prompt('https://')
        if(!/^https?:\/\//i.test(param))return
      }
      return document.execCommand(cmd,false,param)
    }
    case 'split':return split()
    case 'pageName':return rename(t('Название страницы','Page title'),p.title,title=>change(()=>p.title=title))
    case 'left':case 'right':return swap(b.pages,index,index+(action==='left'?-1:1))
    case 'hide':return change(()=>p.hidden=!p.hidden)
    case 'duplicate':return change(()=>{
      const copy=structuredClone(p)
      copy.id=uid();copy.notes.forEach(a=>a.id=uid());copy.title+=' (2)'
      b.pages.splice(++index,0,copy)
    })
    case 'remove':return dialog(t('Удалить страницу?','Delete page?'),hint(p.title+' · '+t('Заметок и иллюстраций','Notes and illustrations')+' '+p.notes.length+' · '+t('Глав','Chapters')+' '+b.toc.filter(c=>c.target===p.id).length),()=>change(()=>b.pages.splice(index,1)),delLabel())
    case 'chapter':return chapter(value)
    case 'upChapter':case 'downChapter':return swap(b.toc,n,n+(action==='upChapter'?-1:1))
    case 'delChapter':modal.close();return change(()=>b.toc.splice(n,1))
    case 'auto':return change(()=>{
      b.toc=[]
      for(const p of b.pages){
        const div=document.createElement('div')
        div.innerHTML=p.html
        for(const h of div.querySelectorAll('h1,h2,h3,h4,h5,h6'))b.toc.push({title:h.textContent,target:p.id,depth:Number(h.tagName[1])-1})
      }
      if(!b.toc.length)b.toc=b.pages.map(p=>({title:p.title,target:p.id,depth:0}))
    })
    case 'palette':{
      const [paper,ink,accent,note,mark]=palettes[n]
      return applyStyle({paper,ink,accent,note,mark})
    }
    case 'landscape':return applyStyle({background:''})
    case 'reset':return applyStyle({},true)
    case 'area':return area()
    case 'note':return note()
    case 'art':return art()
    case 'quoteNote':return note(anchor)
    case 'quoteArt':return art(anchor)
    case 'annotation':{
      const [i,j]=value.split(':').map(Number)
      go(i)
      const a=current().notes[j]
      return a.src?attach(a):note(a)
    }
    case 'deleteNote':modal.close();return change(()=>p.notes=p.notes.filter(a=>a.id!==value))
    case 'upload':case 'uploadArt':
      $('#picture').artAnchor=action==='uploadArt'?artDraft.anchor:{}
      return $('#picture').click()
    case 'generate':return generate()
    case 'gallery':modal.close();return change(()=>{if(!b.gallery.includes(artDraft.src))b.gallery.push(artDraft.src)})
    case 'attach':return attach({...artDraft.anchor,src:artDraft.src})
    case 'use':return attach({src:b.gallery[n]})
  }
}
function previewAndControls(){
  $$('#controls [data-action=device]').forEach(el=>el.classList.toggle('on',device===el.dataset.value))
  preview()
}
document.addEventListener('click',e=>{
  const button=e.target.closest('[data-action]')
  if(!e.target.closest('#selection')&&!e.target.closest('.leaf'))$('#selection').hidden=true
  if(aside.classList.contains('open')&&!e.target.closest('aside,dialog')&&button?.dataset.action!=='mobile')aside.classList.remove('open')
  if(!button||button.disabled)return
  const {action,value=''}=button.dataset
  if(action.startsWith('quote'))$('#selection').hidden=true
  try{dispatch(action,value)}catch(err){toast(err.message)}
})
document.addEventListener('change',async e=>{
  const el=e.target,k=el.id
  if(el.dataset.choose){
    if(el.checked)selected.add(el.dataset.choose)
    else selected.delete(el.dataset.choose)
    panel()
  }else if(k==='scope'){scope=el.value;panel()}
  else if(k==='filter'){filter=el.checked;panel()}
  else if(k==='lang')change(()=>b.lang=el.value)
  else if(k==='cover')change(()=>b.cover=el.checked)
  else if(el.hasAttribute('data-style')||k==='effect'||k==='font')applyStyle({[k]:el.type==='range'?Number(el.value):el.value})
  else if(el.type==='file'){
    const files=[...el.files]
    el.value=''
    if(!files.length)return
    try{
      if(k==='import')return await loadFiles(files)
      if(k==='load')return replaceProject(unpack(new Uint8Array(await files[0].arrayBuffer())))
      if(k==='picture'){
        const src=await readURL(files[0])
        if(!imageOK(src))throw Error()
        attach({...el.artAnchor,src})
      }
    }catch(err){toast(t('Не удалось открыть файл. ','Unable to open file. ')+err.message)}
  }
})
document.addEventListener('keydown',e=>{
  if(modal.open||e.target.matches('input,textarea,select,[contenteditable]'))return
  if(e.key==='Escape'){
    aside.classList.remove('open');$('#preview').classList.remove('expanded');draw()
  }
  if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='z'){
    e.preventDefault();dispatch(e.shiftKey?'redo':'undo','')
  }
  if(e.key==='ArrowRight')view.turn(1)
  if(e.key==='ArrowLeft')view.turn(-1)
})
$('#stage').addEventListener('pointerup',()=>setTimeout(selectText,20))
$('#stage').addEventListener('pointerdown',e=>{
  $('#selection').hidden=true
  const leaf=e.target.closest('.leaf')
  if(!leaf)return
  const target=b.pages.findIndex(p=>p.id===leaf.dataset.page)
  if(target>=0&&target!==index){
    index=target
    panel()
    const first=b.pages.findIndex(p=>p.id===$('.leaf').dataset.page)
    pager(first,$$('.leaf').length)
  }
})
document.addEventListener('dragover',e=>{e.preventDefault();$('.drop')?.classList.add('over')})
document.addEventListener('dragleave',()=>$('.drop')?.classList.remove('over'))
document.addEventListener('drop',e=>{
  e.preventDefault();$('.drop')?.classList.remove('over')
  if(!modal.open)loadFiles([...e.dataTransfer.files])
})
window.addEventListener('pagehide',()=>{if(undo.length&&db)autosave()})
new ResizeObserver(()=>view?.render()).observe($('#stage'))
start()
