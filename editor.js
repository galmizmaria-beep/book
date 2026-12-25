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
let draftStamp=0,draftDirty=false;const DRAFT_KEY='book-workshop.editor-fallback-v1'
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
  scheduleSave()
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
function draftRecord(){return {b,index,time:new Date().toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'}),stamp:draftStamp}}
function scheduleSave(){
  draftStamp=Math.max(Date.now(),draftStamp+1);draftDirty=true
  // Small drafts are saved synchronously, including the last undo and page navigation.
  try{const json=JSON.stringify(draftRecord());if(json.length<4000000)localStorage.setItem(DRAFT_KEY,json);else localStorage.removeItem(DRAFT_KEY)}catch{}
  clearTimeout(timer);timer=setTimeout(autosave,80)
  if(db)autosave()
}
function autosave(){
  if(!db)return
  try{
    const tx=db.transaction('projects','readwrite'),record=draftRecord()
    tx.objectStore('projects').put(record,'active')
    tx.oncomplete=()=>{if(record.stamp===draftStamp){saved=record.time;draftDirty=false;statusLine()}}
    tx.onabort=saveError
  }catch{saveError()}
}
function saveError(){
  try{const r=JSON.parse(localStorage.getItem(DRAFT_KEY)||'null');if(r?.stamp===draftStamp){saved=r.time;statusLine();return}}catch{}
  saved='!'
  statusLine()
  toast(t('Автосохранение недоступно. Скачайте проект.','Autosave unavailable. Download your project.'),true)
}
function statusLine(){
  $('#saved').innerHTML=icon(saved==='!'?'cloud-off':'check-check')+'<span>'+esc(saved==='!'?t('Не сохранено','Unsaved'):saved?t('Сохранено в браузере · ','Saved locally · ')+saved:t('Демопроект','Demo project'))+'</span>'
  icons()
}
function start(){
  let local=null
  try{local=JSON.parse(localStorage.getItem(DRAFT_KEY)||'null');if(local){b=validate(local.b);index=Math.max(0,Math.min(local.index,b.pages.length-1));saved=local.time;draftStamp=local.stamp||0}}catch{local=null}
  draw()
  try{
    const req=indexedDB.open('book-workshop',1)
    req.onupgradeneeded=()=>req.result.createObjectStore('projects')
    req.onerror=saveError
    req.onsuccess=()=>{
      db=req.result
      const get=db.transaction('projects').objectStore('projects').get('active')
      get.onsuccess=()=>{
        if(draftDirty||undo.length){autosave();return}
        if(!get.result||(local&&(get.result.stamp||0)<=(local.stamp||0)))return
        try{
          b=validate(get.result.b);index=Math.max(0,Math.min(get.result.index,b.pages.length-1))
          saved=get.result.time;draftStamp=get.result.stamp||0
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
  $('#controls').innerHTML=`<div class="segments view">${btn('single','file',t('Страница','Page'),b.spread?'':'on')}${btn('spread','book-open',t('Разворот','Spread'),b.spread?'on':'')}</div><div class="row quick"></div><div class="row"><div class="segments">${[['desktop','monitor',t('Компьютер','Desktop')],['tablet','tablet',t('Планшет','Tablet')],['phone','smartphone',t('Телефон','Phone')]].map(([k,i,l])=>sq('device:'+k,i,l,device===k?'on':'')).join('')}</div><div class="sep"></div>${sq('full',$('#preview').classList.contains('expanded')?'minimize':'maximize',t('Полный экран','Full screen'))}</div>`
  panel()
  preview()
}
function preview(direction=0){
  $('#selection').hidden=true
  view=reader(b,{index,device,direction,go,pager,
    move:(a,p,pos,target=p)=>change(()=>{
      if(target!==p&&b.pages.includes(target)&&p.notes.includes(a)){
        p.notes.splice(p.notes.indexOf(a),1);target.notes.push(a)
        // The old region/offset describes the old page. Keep the quote text as context.
        delete a.rect;delete a.offset
      }else target=p
      index=b.pages.indexOf(target)
      a.markerPos=pos
    }),
    moveBlock:(a,p,pos)=>change(()=>{index=b.pages.indexOf(p);Object.assign(a,pos)}),
    openBlock:(a,p)=>{index=b.pages.indexOf(p);panel();blockDialog(a)},
    open:(a,p)=>{
      index=b.pages.indexOf(p);panel();a.quiz?quizDialog(a):a.audio?audioPanel(a):a.src?art(a):note(a)
    }
  })
  icons()
}
function pager(first,count){
  for(const leaf of $$('#stage .spread .leaf'))leaf.dataset.editorActive=String(leaf.dataset.page===current().id)
  $('#pager').innerHTML=sq('contents','list',t('Оглавление','Contents'),'plain left')+
    sq('back','chevron-left',backLabel(),'',!first)+
    `<div class="pageCount"><span>${count===2?t('Выбрана','Selected')+' '+(index+1):t('Страница','Page')}</span><input id="jump" inputmode="numeric" aria-label="${goLabel()}" value="${count===2?(first+1)+'–'+(first+2):index+1}"> ${t('из','of')} ${b.pages.length}</div>`+
    sq('next','chevron-right',t('Вперёд','Next'),'',first+count>=b.pages.length)+
    (current().image?sq('area','scan',t('Выделить область','Select area'),'plain right'):btn('edit','square-pen',t('Править текст','Edit text'),'plain right'))
  const quick=$('#controls .quick')
  if(quick)quick.innerHTML=sq('quickEdit',current().image?'sticky-note':'type',current().image?t('Заметка','Note'):t('Править на странице','Edit on page'))+sq('upload','image-plus',t('Добавить картинку','Add image'))+sq('audio','headphones',t('Добавить аудио','Add audio'))
  $('#jump').onfocus=e=>e.target.select()
  $('#jump').onchange=e=>go(Number(e.target.value)-1)
  $('#jump').onkeydown=e=>{if(e.key==='Enter')e.target.blur()}
  $('#pager').style.setProperty('--green',current().style.accent||b.design.accent)
  icons()
}
function go(i,direction=Math.sign(i-index)){
  if(Number.isInteger(i)&&i>=0&&i<b.pages.length&&i!==index){index=i;scheduleSave()}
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
  const tabs=[['book-open',t('Книга','Book')],['list-tree',t('Оглавление','Contents')],['files',t('Страницы','Pages')],['palette',t('Дизайн','Design')],['book-open-check',t('Перелистывание','Transitions')],['sticky-note',t('Заметки','Notes')],['images',t('Медиа','Media')],['download',t('Экспорт','Export')],['clipboard-check',t('Задания','Exercises')]]
  $('#tabs').innerHTML=tabs.map(([i,l],n)=>btn('tab:'+n,i,l,n===tab?'on':'')).join('')
  const section=$('#panel'),scroll=section.scrollTop
  const p=current()
  let out=`<div class="row between"><h2>${tabs[tab][1]}</h2>${sq('mobile','x',closeLabel(),'mobile plain')}</div>`
  if(tab===0){
    out+=`<button class="drop" data-action="import">${icon('cloud-upload')}<b>${t('Импортировать книгу','Import book')}</b><small>${t('Перетащите файлы или нажмите сюда','Drop files here or click to browse')}</small><small>PDF, DOCX, EPUB, TXT, JPG, PNG, WebP</small></button>`+
      btn('new','plus',newLabel(),'wide')+btn('paste','clipboard-paste',t('Вставить текст','Paste text'),'wide')+btn('intro','book-image',t('Обложка и начало книги','Cover and start'),'wide')+
      `<hr><h3>${t('Текущая книга','Current book')}</h3><div class="item">${thumb(b.pages[0])}<div class="grow"><div class="truncate">${esc(b.title)}</div><small>${t('Страниц','Pages')} · ${b.pages.length}</small></div>${sq('bookMenu','ellipsis',t('Действия с книгой','Book actions'))}</div>`+
      `<div class="row between"><small>${t('Язык редактора','Editor language')}</small><div class="segments">${btn('ru','','RU',!en?'on':'')}${btn('en','','EN',en?'on':'')}</div></div>`
  }
  if(tab===1){
    out+=btn('chapter','plus',t('Добавить главу','Add chapter'),'wide tint')+btn('auto','list-start',t('Собрать по заголовкам','Build from headings'),'wide')
    b.toc.forEach((c,i)=>{
      const n=b.pages.findIndex(p=>p.id===c.target)
      out+=`<div class="tocLine ${n===index?'active':''}"><button class="plain" data-action="go" data-value="${n}" style="padding-left:${Math.min(4,c.depth||0)*9+4}px"><span class="tocNum">${n<0?'⚠':n+1}</span><span>${esc(c.title)}</span>${b.pages[n]?.hidden?icon('eye-off'):''}</button>${sq('upChapter:'+i,'chevron-up',t('Выше','Up'),'plain',!i)}${sq('downChapter:'+i,'chevron-down',t('Ниже','Down'),'plain',i===b.toc.length-1)}${sq('chapter:'+i,'pencil',editLabel())}</div>`
    })
  }
  if(tab===2){
    out+=`<div class="row wrap">${btn('blank','plus',t('Страница','Page'),'tint')}${sq('left','arrow-up',t('Выше','Up'),'',!index)}${sq('right','arrow-down',t('Ниже','Down'),'',index===b.pages.length-1)}${sq('duplicate','copy',t('Дублировать','Duplicate'),'')}${sq('remove','trash-2',delLabel(),'danger',b.pages.length===1)}</div>`+
      `<div class="row wrap">${btn('pageName','pencil',t('Название','Title'),'tiny plain')}${btn('hide',p.hidden?'eye':'eye-off',p.hidden?t('Показать','Show'):t('Скрыть','Hide'),'tiny plain')}${!p.image?btn('edit','square-pen',t('Текст','Text'),'tiny plain'):''}</div>`+
      scopeSelect()+`<div class="row">${btn('tab:3','palette',tabs[3][1],'tiny')}${btn('tab:4','book-open',tabs[4][1],'tiny')}</div>`
    out+='<div class="bulk-actions row wrap">'+btn('selectAll','list-checks',t('Выбрать все','Select all'),'tiny')+btn('selectNone','list-x',t('Снять выбор','Clear selection'),'tiny')+'</div>'
    if(selected.size)out+='<div class="bulk-actions row wrap">'+btn('bulk:duplicate','copy',t('Копировать','Duplicate'),'tiny')+btn('bulk:hide','eye-off',t('Скрыть','Hide'),'tiny')+btn('bulk:show','eye',t('Показать','Show'),'tiny')+btn('bulk:delete','trash-2',t('Удалить','Delete'),'tiny danger')+'</div>'
    out+=hint(t('Перетащите карточку страницы для изменения порядка.','Drag a page card to reorder.'))
    b.pages.forEach((pg,n)=>{
      out+=`<div draggable="true" data-page-drag="${esc(pg.id)}" class="item ${index===n?'active':''}"><input type="checkbox" aria-label="${titlePage(n)}" data-choose="${pg.id}" ${selected.has(pg.id)?'checked':''}><button class="plain grow" style="white-space:normal;justify-content:start;text-align:left" data-action="go" data-value="${n}">${thumb(pg)}<span class="grow">${n+1}. ${esc(pg.title)}</span>${pg.hidden?icon('eye-off'):''}</button></div>`
    })
    out+='<hr><h3>'+t('Объекты на странице','Page objects')+'</h3>'+btn('block','plus',t('Добавить текст или картинку','Add text or image'),'wide tint')
    for(const a of p.blocks||[])out+=`<div class="item"><div class="grow truncate">${esc(a.type==='image'?t('Изображение','Image'):a.text)}</div>${sq('block:'+a.id,'pencil',editLabel())}${sq('deleteBlock:'+a.id,'trash-2',delLabel(),'danger')}</div>`
  }
  if(tab===3||tab===4)out+=settings(tab)
  if(tab===5||tab===6){
    out+=hint(t('Выберите страницу щелчком. Значок можно перетащить в другую страницу разворота; щелчок по значку открывает настройки.','Click a page to select it. Drag an icon across the spread; click it to edit.'))+
      btn(tab===5?'note':'art','plus',tab===5?t('Добавить заметку','Add note'):t('Создать иллюстрацию','Create illustration'),'wide tint')
    if(tab===6)out+=btn('audio','headphones',t('Добавить аудио','Add audio'),'wide audioButton')+hint(t('MP3, WAV, M4A, OGG, AAC, FLAC, WebM. Аудио и картинки сжимаются при загрузке.', 'MP3, WAV, M4A, OGG, AAC, FLAC, WebM. Audio and images are compressed on upload.'))
    if(p.image)out+=btn('area','scan',t('Выделить область','Select area'),'wide')
    out+=check(t('Только текущая страница','Current page only'),'filter',filter)
    b.pages.forEach((pg,i)=>pg.notes.forEach((a,j)=>{
      if(a.quiz||(filter&&i!==index)||Boolean(a.src||a.audio)!==(tab===6))return
      out+=`<div class="item">${a.audio?icon('headphones'):a.src?`<img src="${a.src}" alt="">`:''}<div class="grow"><small>${titlePage(i)} · ${a.public?t('Ученикам','Public'):t('Личная','Private')}</small><div class="truncate">${esc(a.text||a.alt||a.quote)}</div></div>${sq('go:'+i,'locate',goLabel())}${sq('annotation:'+i+':'+j,'pencil',editLabel())}</div>`
    }))
    if(tab===6)out+=`<hr><h3>${t('Галерея','Gallery')}</h3>`+btn('upload','image-plus',t('Загрузить изображение','Upload image'),'wide')+`<div class="gallery">${b.gallery.map((src,i)=>`<button class="item" data-action="use" data-value="${i}"><img src="${src}" alt="${i+1}"></button>`).join('')}</div>`
  }
  if(tab===7){
    out+=btn('save','save',saveProject(),'wide')+hint(t('Файл .bookproj содержит все материалы для дальнейшей работы.','The .bookproj file includes all editing materials.'))+
      btn('test','play',t('Тест ученика','Student preview'),'wide')+btn('html','download',exportLabel(),'wide primary')+
      hint(t('Книга открывается без сети. Скрытые страницы и личные заметки исключены.','Works offline. Hidden pages and private notes are excluded.'))+btn('gen','blocks',genLabel(),'wide')
  }
  if(tab===8){
    out+=btn('quiz','plus',t('Добавить задание','Add exercise'),'wide tint')+hint(t('Выберите страницу, тип и правильный ответ. Чтобы привязать вопрос к цитате, выделите текст на странице. На скане выделите область.','Select a page, type and answer. To anchor an exercise, select text or a scan region.'))
    if(p.image)out+=btn('area','scan',t('Выделить область','Select area'),'wide')
    out+=check(t('Только текущая страница','Current page only'),'filter',filter)
    b.pages.forEach((pg,i)=>pg.notes.forEach((a,j)=>{if(!a.quiz||(filter&&i!==index))return
      out+=`<div class="item"><div class="grow"><small>${titlePage(i)} · ${esc(EDITOR_QUIZ_TYPES.find(x=>x[0]===a.quiz.type)?.[en?2:1]||a.quiz.type)}${a.public?'':' · '+t('Личное','Private')}</small><div class="truncate">${esc(a.quiz.question)}</div></div>${sq('annotation:'+i+':'+j,'pencil',editLabel())}${sq('transferQuiz:'+i+':'+j,'arrow-right-left',t('Перенести','Move'))}${sq('copyQuiz:'+i+':'+j,'copy',t('Копировать','Copy'))}</div>`
    }))
  }
  section.innerHTML=out;section.scrollTop=scroll
  icons()
}
function scopeSelect(){
  return select(t('Применить к','Apply to'),'scope',[['all',t('Вся книга','Whole book')],['current',t('Текущая страница','Current page')],['selected',t('Выбранные страницы','Selected pages')+' ('+selected.size+')']],scope)
}
const palettes=[['#fff9e9','#352e24','#317449','#438252','#ffe19b'],['#ffffff','#243851','#3065a0','#397ec4','#bfdfff'],['#252940','#f5eede','#9369c8','#a151a9','#905936']]
function settings(n){
  const targets=scope==='selected'?b.pages.filter(p=>selected.has(p.id)):scope==='current'?[current()]:[]
  const s={...b.design,...(targets[0]?.style||{})}
  let out=scopeSelect()
  if(scope==='selected'&&targets.length){const mixed=Object.keys(base).some(k=>targets.some(p=>(p.style[k]??b.design[k])!==s[k]));out+=hint(mixed?t('У выбранных страниц разные настройки. Показаны значения первой выбранной страницы.','Selected pages differ. Showing the first selected page.') :t('Показаны настройки выбранных страниц.','Showing selected page settings.'))}
  if(scope==='all'&&Object.keys(current().style).length)out+=hint(t('У страницы есть собственные настройки.','This page has local overrides.'))
  if(n===3){
    out+=`<div class="swatches">${palettes.map((a,i)=>`<button data-action="palette" data-value="${i}" aria-label="${t('Палитра','Palette')} ${i+1}">${a.map(c=>`<i style="background:${c}"></i>`).join('')}</button>`).join('')}</div>`
    const colors={paper:t('Бумага','Paper'),ink:t('Текст','Text'),accent:t('Кнопки','Buttons'),note:t('Заметки','Notes'),mark:t('Выделение','Highlight'),background:t('Фон','Backdrop')}
    out+='<div class="swatches">'+Object.entries(colors).map(([k,l])=>field(l,k,s[k]||'#a7d8ff','color','data-style')).join('')+'</div>'+btn('landscape','trees',t('Вернуть пейзаж','Restore landscape'),'tiny')
    out+=select(t('Шрифт','Font'),'font',['Georgia','Arial','Verdana','Times New Roman','Courier New'].map(a=>[a,a]),s.font)
    for(const [k,l,min,max,step] of [['size',t('Размер текста','Text size'),12,36,1],['leading',t('Интервал','Line height'),1,2.4,.05],['margin',t('Поля','Margins'),2,20,1]])out+=field(l+' · '+esc(s[k]),k,s[k],'range',`min="${min}" max="${max}" step="${step}" data-style`)
    out+=select(t('Формат страницы','Page ratio'),'pageRatio',[[.72,t('Книжный','Portrait')],[1,t('Квадрат','Square')],[1.414,t('Альбомный','Landscape')],[1.777,t('Широкий 16:9','Wide 16:9')]],s.pageRatio||.72)+btn('paperImage','image',t('Свой фон страницы','Custom page background'),'wide')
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
  dialog(p.title,`<div class="row wrap" id="tools">${tools.map(([cmd,i,l])=>sq('format:'+cmd,i,l)).join('')}${btn('split','scissors',t('Разбить здесь','Split here'),'tiny')}</div><div class="row wrap text-format">${select(t('Шрифт фрагмента','Text selection font'),'fragmentFont',[['',t('Выберите','Select')],...['Georgia','Arial','Verdana','Times New Roman','Courier New','Comic Sans MS'].map(x=>[x,x])],'')}${select(t('Размер фрагмента','Text selection size'),'fragmentSize',[['',t('Выберите','Select')],...[12,14,16,18,20,22,24,28,32,36,42].map(x=>[x,x+' px'])],'')}${field(t('Цвет текста','Text color'),'fragmentColor','#243851','color')}${field(t('Выделение','Highlight'),'fragmentHighlight','#ffe19b','color')}${sq('format:underline','underline',t('Подчеркнуть','Underline'))}</div><div contenteditable="true" class="editable" id="text">${clean(p.html)}</div>`,()=>{
    const html=clean($('#text').innerHTML)
    change(()=>{p.html=html})
  },saveLabel(),true)
  $('#tools').onmousedown=e=>e.preventDefault()
  $('#text').focus()
  let savedRange=null
  function cacheRange(){const sel=getSelection();if(sel?.rangeCount&&!sel.isCollapsed&&$('#text')?.contains(sel.anchorNode)&&$('#text').contains(sel.focusNode))savedRange=sel.getRangeAt(0).cloneRange()}
  $('#text').onmouseup=cacheRange;$('#text').onkeyup=cacheRange;$('#text').ontouchend=cacheRange
  for(const [id,prop] of [['fragmentFont','fontFamily'],['fragmentSize','fontSize'],['fragmentColor','color'],['fragmentHighlight','backgroundColor']]){
    const input=$('#'+id);input.onpointerdown=cacheRange;input.onchange=e=>{e.stopPropagation();if(!input.value)return;if(!savedRange||savedRange.collapsed)return toast(t('Сначала выделите текст','Select text first'))
      const span=document.createElement('span');span.style[prop]=prop==='fontSize'?input.value+'px':input.value
      try{span.append(savedRange.extractContents());savedRange.insertNode(span);savedRange.selectNodeContents(span);const selection=getSelection();selection.removeAllRanges();selection.addRange(savedRange);$('#text').focus()}catch{toast(t('Не удалось оформить выделение','Selection could not be formatted'))}
    }
  }
  $('#text').onpaste=e=>{
    e.preventDefault()
    document.execCommand('insertText',false,e.clipboardData.getData('text/plain'))
  }
}
function split(){
  const sel=window.getSelection(),text=$('#text'),old=current()
  if(!sel.rangeCount||!text.contains(sel.focusNode)||!text.lastChild)return
  const range=sel.getRangeAt(0).cloneRange(),full=text.textContent,before=range.cloneRange()
  before.selectNodeContents(text);before.setEnd(range.startContainer,range.startOffset)
  const offset=before.cloneContents().textContent.length
  if(offset<=0||offset>=full.length)return toast(t('Поставьте курсор внутри текста.','Place the cursor inside the text.'))
  range.setEndAfter(text.lastChild)
  const tmp=document.createElement('div');tmp.append(range.extractContents())
  change(()=>{
    old.html=clean(text.innerHTML)
    const next={...page(titlePage(index+1),clean(tmp.innerHTML)),style:structuredClone(old.style)}
    const remain=[]
    for(const a of old.notes){
      let pos=Number.isInteger(a.offset)&&full.slice(a.offset,a.offset+(a.quote||'').length)===a.quote?a.offset:full.indexOf(a.quote||'')
      if(a.quote&&pos>=offset&&full.lastIndexOf(a.quote)===pos){next.notes.push({...a,offset:pos-offset})}
      else if(a.quote&&Number.isInteger(a.offset)&&a.offset>=offset&&full.slice(a.offset,a.offset+a.quote.length)===a.quote){next.notes.push({...a,offset:a.offset-offset})}
      else remain.push(a)
    }
    old.notes=remain
    b.pages.splice(++index,0,next)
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
  if($('#inlineText'))return
  const sel=window.getSelection()
  const root=sel.anchorNode?.parentElement?.closest('.leaf')
  if(!root||!sel.rangeCount||sel.isCollapsed||!root.contains(sel.focusNode))return
  const range=sel.getRangeAt(0),text=range.cloneContents().textContent
  if(!text.trim())return
  const textRoot=root.querySelector('.copy,.pdfText');if(!textRoot||!textRoot.contains(range.startContainer)||!textRoot.contains(range.endContainer))return
  const before=range.cloneRange()
  before.selectNodeContents(textRoot)
  before.setEnd(range.startContainer,range.startOffset)
  anchor={quote:text,offset:before.cloneContents().textContent.length}
  index=b.pages.findIndex(p=>p.id===root.dataset.page);scheduleSave()
  const pos=range.getBoundingClientRect()
  selectionMenu(pos.left,pos.top)
}
function selectionMenu(x,y){
  const menu=$('#selection')
  menu.innerHTML=btn('quoteNote','sticky-note',t('Заметка','Note'),'tiny')+btn('quoteArt','image',t('Иллюстрация','Illustration'),'tiny')
  menu.innerHTML+=sq('quoteAudio','headphones',t('Аудио','Audio'),'tiny')+btn('quoteQuiz','clipboard-check',t('Задание','Exercise'),'tiny')
  menu.hidden=false
  menu.style.left=Math.max(4,Math.min(x,innerWidth-390))+'px'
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
    check(t('Показывать ученикам','Show to students'),'public',a.public)+markerFields(a)+(a.id?btn('deleteNote:'+a.id,'trash-2',delLabel(),'danger'):''),()=>{
      const text=$('#note').value.trim()
      if(!text)throw Error(t('Напишите заметку','Enter a note'))
      const item={...a,id:a.id||uid(),quote:$('#quote').value,text,public:$('#public').checked,color:$('#color').value,...markerRead()}
      change(()=>{if(a.id)Object.assign(a,item);else p.notes.push(item)})
    });bindMarker()
}
async function loadAsset(input,file){
  const projectFile=input.id==='load',audio=input.id==='audioFile'
  dialog(projectFile?t('Открываю проект…','Opening project…'):t('Сжимаю файл…','Compressing file…'),hint(file.name))
  const progress=modal.querySelector('.hint')
  const active=()=>modal.open&&progress.isConnected
  try{
    if(projectFile){
      const book=await openProject(new Uint8Array(await file.arrayBuffer()))
      if(active()){modal.close();replaceProject(book)}
      return
    }
    let source=await readURL(file),audioCheck
    if(audio){
      const ext=file.name.split('.').pop().toLowerCase()
      const mime=({mp3:'mpeg',m4a:'mp4',mp4:'mp4',wav:'wav',ogg:'ogg',oga:'ogg',webm:'webm',aac:'aac',flac:'flac'})[ext]
      if(!mime)throw Error(t('Нужен аудиофайл','Select an audio file'))
      source='data:audio/'+mime+';base64,'+source.split(',')[1]
      if(!audioOK(source)||!(audioCheck=await verifyAudio(source)))throw Error(t('Не удалось прочитать аудио','Invalid audio file'))
    }else if(!imageOK(source)||!(await verifyImage(source)))throw Error(t('Повреждённое изображение. Выберите исправный файл.','Invalid image. Select a readable file.'))
    const result=await smallerMedia(source)
    if(!active())return
    const bytes=(result.length-result.indexOf(',')-1)*.75-(result.endsWith('==')?2:result.endsWith('=')?1:0)
    const size=n=>(n/1024).toFixed(1)+' '+t('КБ','KB')
    const message=(result===source?t('Оставлен исходный файл','Original retained')+' · '+size(file.size):
      t('Сжато','Compressed')+' · '+size(file.size)+' → '+size(bytes))+(audioCheck?.supported===false?' · '+audioCheck.reason:'')
    if(audio)audioPanel({...input.anchor,audio:result,text:file.name.replace(/\.[^.]+$/,'')},message)
    else attach({...input.artAnchor,src:result},message)
  }catch(err){
    if(active()){
      modal.close()
      toast(t('Не удалось открыть файл. ','Unable to open file. ')+err.message)
    }
  }
}

function attach(a,message){
  const p=current()
  dialog(t('Размещение','Placement'),(message?hint(message):'')+`<img src="${a.src}" style="max-height:110px;max-width:100%" alt="">`+field(t('Цитата','Quote'),'quote',a.quote)+field(t('Подпись','Caption'),'caption',a.text)+field(t('Альтернативный текст','Alternative text'),'alt',a.alt)+
    hint(t('Перетащите значок картинки на странице. Ученик откроет её в боковой панели.','Drag the image icon into place. It opens in the side panel.'))+
    check(t('Показывать ученикам','Show to students'),'public',a.public??true)+markerFields(a)+(a.id?btn('deleteNote:'+a.id,'trash-2',delLabel(),'danger'):''),()=>{
      const item={...a,id:a.id||uid(),quote:$('#quote').value,text:$('#caption').value,alt:$('#alt').value,popup:true,public:$('#public').checked,...markerRead()}
      change(()=>{if(a.id)Object.assign(a,item);else p.notes.push(item);if(!b.gallery.includes(a.src))b.gallery.push(a.src)})
    },t('Прикрепить','Attach'));bindMarker()
}
function audioPanel(a,message){
  const p=current()
  dialog(t('Аудио','Audio')+' · '+titlePage(index),
    (message?hint(message):'')+`<audio controls preload="metadata" src="${a.audio}"></audio>`+
    field(t('Название записи','Recording title'),'caption',a.text)+
    field(t('Цитата (необязательно)','Quote (optional)'),'quote',a.quote)+
    check(t('Показывать ученикам','Show to students'),'public',a.public??true)+
    hint(t('На странице появится значок наушников. Запись войдёт в проект и в опубликованную книгу, если открыта ученикам.','A headphones icon opens this recording. Public recordings are included in the exported book.'))+field(t('Громкость, %','Volume, %'),'audioVolume',Math.round((a.volume??1)*100),'number','min="0" max="100"')+check(t('Повторять запись','Loop recording'),'audioLoop',!!a.loop)+check(t('Автовоспроизведение при открытии страницы','Autoplay on opening page'),'audioAuto',!!a.autoplay)+markerFields(a)+
    (a.id?btn('deleteNote:'+a.id,'trash-2',delLabel(),'danger'):''),()=>{
      const record={...a,id:a.id||uid(),text:$('#caption').value.trim()||t('Аудио','Audio'),public:$('#public').checked,quote:$('#quote').value,volume:bounded($('#audioVolume').value,0,100,100)/100,loop:$('#audioLoop').checked,autoplay:$('#audioAuto').checked,...markerRead()}
      change(()=>{if(a.id)Object.assign(a,record);else p.notes.push(record)})
    },a.id?saveLabel():t('Прикрепить','Attach'));bindMarker()
}
$('#stage').addEventListener('dblclick',e=>{
  if(e.target.closest('.copy')&&!$('#inlineText')&&!e.target.closest('mark,a')){
    $('#selection').hidden=true
    quickEdit()
  }
})
function quickEdit(){
  const p=current(),leaf=$$('.spread .leaf').find(el=>el.dataset.page===p.id)
  if(!leaf)return
  if(p.image)return note()
  aside.classList.remove('open')
  const box=leaf.querySelector('.copy')
  box.innerHTML=p.html
  $('#stage').ontouchend=null
  box.contentEditable='true'
  box.id='inlineText'
  box.focus()
  box.onpaste=e=>{e.preventDefault();document.execCommand('insertText',false,e.clipboardData.getData('text/plain'))}
  box.ondrop=e=>e.preventDefault()
  const tools=$('#controls')
  tools.innerHTML=`<div class="row">${sq('inlineBold','bold',t('Жирный','Bold'))}${sq('inlineItalic','italic',t('Курсив','Italic'))}${btn('inlineFull','settings-2',t('Ещё','More'),'tiny')}</div><div class="row">${sq('inlineCancel','x',t('Отмена','Cancel'))}${btn('inlineSave','check',saveLabel(),'primary')}</div>`
  tools.onmousedown=e=>e.preventDefault()
  icons()
  const cancel=()=>{tools.onmousedown=null;document.removeEventListener('keydown',key,true);document.removeEventListener('click',click,true);draw()}
  const save=()=>{
    const result=clean(box.innerHTML)
    cancel()
    if(result!==p.html)change(()=>p.html=result)
  }
  function key(e){
    if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();cancel()}
    else if(e.key==='Enter'&&(e.ctrlKey||e.metaKey)){e.preventDefault();save()}
    else if(!box.contains(e.target))e.stopImmediatePropagation()
  }
  function click(e){
    if(box.contains(e.target)){if(e.target.closest('a'))e.preventDefault();return}
    const action=e.target.closest('button')?.dataset.action
    e.preventDefault();e.stopImmediatePropagation()
    if(action==='inlineCancel')cancel()
    else if(action==='inlineBold'||action==='inlineItalic')document.execCommand(action==='inlineBold'?'bold':'italic')
    else if(action==='inlineFull'){save();editText(p)}
    else if(action==='inlineSave')save()
    else toast(t('Сохраните текст или нажмите ×','Save your changes or click ×'))
  }
  document.addEventListener('keydown',key,true)
  document.addEventListener('click',click,true)
}
function art(a={}){
  if(a.src)return attach(a)
  if(!artDraft||a.quote||a.rect||artDraft.page!==current().id)artDraft={page:current().id,anchor:a,prompt:a.quote||''}
  const draft=artDraft
  dialog(t('Создать иллюстрацию','Create illustration'),
    `<label>${t('Описание','Description')}<textarea id="prompt">${esc(draft.prompt)}</textarea></label>`+
    select(t('Стиль','Style'),'artStyle',[['watercolor',t('Акварель','Watercolor')],['storybook',t('Книжная графика','Storybook')],['pixel art',t('Пиксельный','Pixel art')]],draft.style)+
    select(t('Формат','Format'),'size',[['1024x1024',t('Квадрат','Square')],['1024x1536',t('Портрет','Portrait')],['1536x1024',t('Пейзаж','Landscape')]],draft.size)+
    (location.hostname.endsWith('github.io')?hint(t('Генерация изображений доступна при локальном запуске с сервером. Здесь загрузите свою картинку.','Image generation requires a local server. Upload an image here.')):field(t('Пароль сервера генерации','Generation server password'),'token','','password','autocomplete="off"'))+
    hint(t('При генерации на сервер отправятся описание, стиль и формат. Можно загрузить свою картинку.','Generation sends the description, style and size to the server. You can also upload a picture.'))+
    btn('generate','sparkles',draft.pending?t('Создаю…','Generating…'):draft.src?t('Перегенерировать','Regenerate'):t('Сгенерировать','Generate'),'primary wide',draft.pending||location.hostname.endsWith('github.io'))+btn('uploadArt','upload',t('Загрузить свою','Upload your own'),'wide')+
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
    d.src=await smallerMedia(src);d.pending=false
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
  if(kind==='html')return download(exportHTML(data),b.title+'.html','text/html')
  if(kind==='test'){
    modal.className='student'
    modal.innerHTML=sq('close','x',closeLabel(),'')+'<iframe sandbox="allow-scripts allow-downloads" title="Student"></iframe>'
    modal.querySelector('iframe').srcdoc=exportHTML(data)
    icons();modal.showModal()
    return
  }
  geniallyDialog(data)
}

function geniallyDialog(data){
  const file='book-'+data.pages[0].id.slice(0,8)+'.html'
  const kb=s=>(new Blob([s]).size/1024).toFixed(1)+' '+t('КБ','KB')
  const total=data.pages.length
  const capacity=t('Видимых страниц — ','Visible pages — ')+total+'. '+t('Нажмите «Облегчить код». Сожмём PDF, картинки и аудио в копии для Genially.','Click “Optimize code” to compress PDF pages, images and audio in the Genially copy.')
  dialog(genLabel(),
    `<div class="genLead">${icon('blocks')}<div aria-live="polite"><h3 id="genTitle">${t('Подготовьте книгу','Prepare your book')}</h3>`+
    `<p class="hint" id="genHint">${capacity}</p></div></div>`+
    `<div id="limitBox" ${total===1?'hidden':''}>${select(t('Страниц в одном коде','Pages per code'),'perCode',[['auto',t('Автоматически','Automatic')],...[1,2,3,4,8].filter(n=>n<total).map(n=>[n,t('До ','Up to ')+n])],'auto')}</div>`+
    '<div id="estimates">'+hint(t('Ориентир на один код — 1–2 страницы PDF с иллюстрациями или 2–3 с текстом. Аудио уменьшает это количество. Точный расчёт появится после сжатия.','Estimate per code — 1–2 illustrated PDF pages or 2–3 text PDF pages. Audio reduces capacity. See the actual count after compression.'))+'</div>'+
    btn('lighten','minimize-2',t('Облегчить код','Optimize code'),'wide primary')+
    `<label id="partBox" hidden>${t('Часть книги · видимые страницы','Book part · visible pages')}<select id="part"></select></label>`+
    '<p class="hint" id="partWarning" hidden></p>'+
    `<details id="hosting" hidden><summary>${t('Вся книга по короткой ссылке через HTTPS','Whole book via a short HTTPS link')}</summary>`+
    hint(t('Если ссылка слишком длинная, скачайте HTML и разместите на сайте, который разрешает встраивание. Вставьте прямую ссылку на опубликованную книгу.','If the link is too long, download the HTML and upload it to a site that allows embedding. Paste the direct link to the published book.'))+
    btn('compress','download',t('Скачать сжатый HTML','Download optimized HTML'),'wide tint')+
    '<div id="sizeInfo"></div>'+
    field(t('Адрес опубликованной книги','Published book URL'),'url','','url','placeholder="https://…"')+
    btn('verify','link',t('Проверить адрес','Check URL'),'wide',true)+
    `<div id="manual" hidden>${check(t('Я открыл(а) ссылку и вижу свою книгу','I opened the link and saw my book'),'confirmed',false)}</div></details>`+
    `<div class="row" id="dimensions">${field(t('Ширина','Width'),'width','100%')}${field(t('Высота','Height'),'height','650')}</div>`+
    `<label id="codeBox" hidden>${t('Код для Genially','Code for Genially')}<textarea id="code" readonly spellcheck="false"></textarea></label>`+
    '<div id="codeInfo" role="status"></div>'+
    btn('copy','copy',t('Скопировать код','Copy code'),'wide primary',true)+btn('previewEmbed','external-link',t('Предпросмотр этой части','Preview this part'),'wide',true)+
    `<a id="link" hidden target="_blank" rel="noopener noreferrer">${t('Открыть книгу в браузере ↗','Open book in browser ↗')}</a>`)
  const button=name=>modal.querySelector('[data-action='+name+']')
  const lighten=button('lighten'),copy=button('copy'),verify=button('verify'),save=button('compress'),previewEmbed=button('previewEmbed')
  const url=$('#url'),hosting=$('#hosting'),info=$('#codeInfo'),code=$('#code'),link=$('#link')
  const manual=$('#manual'),confirmed=$('#confirmed')
  const part=$('#part'),perCode=$('#perCode')
  let instant='',hosted='',html='',request,parts=[]
  const active=()=>lighten.isConnected&&modal.open
  function explain(title,hint){
    $('#genTitle').textContent=title
    $('#genHint').textContent=hint
  }
  function update(){
    code.value=''
    const target=url.value.trim()?hosted:instant
    part.disabled=Boolean(url.value.trim())
    link.hidden=!target&&manual.hidden
    if(!link.hidden)link.href=target||url.value.trim()
    info.textContent=''
    if(target){
      try{
        code.value=frameCode(target,data.title,$('#width').value,$('#height').value)
        if(!hosted&&parts.length>1){
          const current=parts[part.selectedIndex]
          const count=current.last-current.first+1
          explain(t('В этом коде страниц — ','Pages in this code — ')+count+t(' из ',' of ')+total,
            t('Скопируйте каждую часть отдельно и вставьте на свой слайд Genially. Для всей книги на одном слайде используйте HTTPS.','Copy each part to its own Genially slide. Use HTTPS for the entire book on one slide.'))
        }else explain(t('Код готов · все страницы — ','Code ready · all pages — ')+total,t('Проверьте книгу по ссылке, затем скопируйте код в Genially. Если код обрезается, используйте короткую ссылку HTTPS.','Check the book link, then copy the code into Genially. If truncated, use the short HTTPS link.'))
        info.textContent=t('Длина кода — ','Code length — ')+code.value.length+t(' знаков',' characters')
      }catch{
        explain(t('Проверьте размеры блока','Check dimensions'),t('Например, ширина 100% и высота 650.','For example, enter 100% for width and 650 for height.'))
      }
    }
    if(!target&&lighten.hidden){
      if(url.value.trim())explain(t('Проверьте ссылку','Check your link'),t('Копирование станет доступно после проверки адреса.','Check the URL to enable copying.'))
      else explain(t('Не помещается страница ','Page too large — ')+parts[part.selectedIndex].first,t('Сократите аудио или уменьшите иллюстрации на ней. Для всей книги без изменений скачайте сжатый HTML и разместите на сайте.','Shorten the audio or reduce images on this page. To keep the whole book, download and host the optimized HTML.'))
    }
    copy.disabled=$('#codeBox').hidden=!code.value;previewEmbed.disabled=!target
  }
  previewEmbed.onclick=()=>{const target=url.value.trim()?hosted:instant;if(target)window.open(target,'_blank','noopener,noreferrer')}
  $('#width').oninput=$('#height').oninput=()=>{if(hosted||instant&&!url.value.trim())update()}
  part.onchange=()=>{
    instant=parts[part.selectedIndex].url
    hosting.open=!instant
    update()
  }
  perCode.onchange=()=>{
    url.value=''
    instant=''
    $('#estimates').hidden=lighten.hidden=false
    hosting.hidden=$('#partBox').hidden=$('#partWarning').hidden=true
    url.oninput()
    explain(t('Подготовьте книгу','Prepare your book'),capacity)
  }
  lighten.onclick=async()=>{
    perCode.disabled=lighten.disabled=true
    info.textContent=t('Сжимаю книгу…','Compressing book…')
    try{
      const stages={compress:t('Сжимаю страницы','Compressing pages'),reduce:t('Дополнительно сжимаю','Reducing size'),split:t('Подбираю диапазоны','Grouping pages')}
      const result=await prepareGenially(data,Number(perCode.value)||Infinity,(i,stage)=>{
        if(!active())throw Error('closed')
        info.textContent=stages[stage]+' · '+i+' / '+total
      })
      if(!active())return
      parts=result.parts
      part.innerHTML=options(parts.map(({first,last,url},i)=>[i,
        (i+1)+' / '+parts.length+' · '+t('стр. ','pp. ')+first+(first===last?'':'–'+last)+(url?'':t(' · нужен HTTPS',' · needs hosting'))]),0)
      $('#partBox').hidden=parts.length<2
      const large=parts.filter(p=>!p.url).map(p=>p.first)
      $('#partWarning').hidden=!large.length||parts.length===1
      $('#partWarning').textContent=t('Без размещения на сайте не поместятся страницы ','Pages requiring hosting ')+large.join(', ')
      $('#estimates').hidden=lighten.hidden=true
      hosting.hidden=false
      part.onchange()
    }catch{
      if(active())info.textContent=t('Не удалось подготовить книгу. Попробуйте ещё раз.','Could not prepare book. Try again.')
    }finally{perCode.disabled=lighten.disabled=false}
  }
  save.onclick=async()=>{
    save.disabled=true
    try{
      html=html||await optimized(data)
      if(!active())return
      $('#sizeInfo').textContent=file+' · '+kb(html)
      download(html,file,'text/html')
    }catch{
      info.textContent=t('Не удалось скачать HTML.','Could not download HTML.')
    }finally{save.disabled=false}
  }
  url.oninput=()=>{
    request?.abort()
    request=null
    hosted=''
    confirmed.checked=false
    manual.hidden=verify.disabled=true
    update()
    if(!url.value.trim())return
    try{
      frameCode(url.value.trim(),data.title,'100%','650')
      verify.disabled=false
      info.textContent=t('Нажмите «Проверить адрес».','Click “Check URL”.')
    }catch{
      info.textContent=t('Укажите прямой адрес книги с https://','Enter the direct HTTPS book URL.')
    }
  }
  confirmed.onchange=()=>{
    hosted=confirmed.checked?url.value.trim():''
    update()
  }
  verify.onclick=async()=>{
    url.oninput()
    if(verify.disabled)return
    verify.disabled=true
    const address=url.value.trim(),controller=new AbortController()
    request=controller
    const timeout=setTimeout(()=>controller.abort(),10000)
    info.textContent=t('Проверяю адрес…','Checking URL…')
    try{
      const res=await fetch(address,{method:'GET',credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store',signal:controller.signal})
      if(!active()||request!==controller||address!==url.value.trim())return
      if([405,501].includes(res.status))throw Error()
      if(!res.ok){
        info.textContent='HTTP '+res.status+t(' — проверьте адрес и убедитесь, что файл опубликован.',' — check the URL and make sure the file is published.')
        return
      }
      if(!res.headers.get('content-type')?.includes('text/html')){
        info.textContent=t('Нужна ссылка на HTML-страницу книги.','Use the book’s HTML page URL.')
        return
      }
      const body=await res.text()
      if(!active()||request!==controller||address!==url.value.trim())return
      if(!/<meta\s+name=["']book-workshop["']\s+content=["']1["']/i.test(body)&&!(body.includes('workshop.learner.2.')&&body.includes('"pages"')&&body.includes('"design"'))){
        info.textContent=t('Это HTML-страница, но не распознана книга. Загрузите файл из «Скачать HTML».','This HTML page is not a recognized book. Use the exported HTML file.')
        return
      }
      hosted=address
      update()
    }catch{
      if(!active()||request!==controller||address!==url.value.trim())return
      manual.hidden=false
      update()
      info.textContent=t('Автопроверка недоступна. Откройте ссылку ниже и подтвердите, что книга видна.','Cannot check automatically. Open the link below and confirm you see the book.')
    }finally{
      clearTimeout(timeout)
      if(request===controller)verify.disabled=false
    }
  }
  modal.addEventListener('close',()=>request?.abort(),{once:true})
}
function swap(array,from,to){
  if(to<0||to>=array.length)return
  change(()=>{
    ;[array[from],array[to]]=[array[to],array[from]]
    if(array===b.pages)index=to
  })
}
const EDITOR_QUIZ_TYPES=[['single','Один ответ','Single choice'],['multiple','Несколько ответов','Multiple choice'],['text','Ввод ответа','Text answer'],['cloze','Пропуски / знаки препинания','Fill gaps / punctuation'],['match','Сопоставление','Matching'],['group','Группировка','Grouping'],['order','Восстановление порядка','Ordering'],['highlight','Выделить в тексте','Select text'],['correction','Исправить ошибку','Correction'],['listening','Аудирование','Listening'],['open','Развёрнутый ответ (учитель)','Open response (teacher)']]
const textArea=(label,id,value='',placeholder='')=>'<label>'+esc(label)+'<textarea id="'+id+'" placeholder="'+esc(placeholder)+'">'+esc(value)+'</textarea></label>'
const lines=v=>String(v||'').split(/\r?\n/).map(x=>x.trim()).filter(Boolean)
const asLines=a=>(a||[]).join('\n')
const bounded=(v,min,max,d=min)=>Number.isFinite(+v)?Math.min(max,Math.max(min,+v)):d
function imageInput(id,label,value=''){return '<label>'+esc(label)+'<input type="file" id="'+id+'" accept="image/png,image/jpeg,image/webp,image/gif"></label><img id="'+id+'Preview" '+(value?'src="'+esc(value)+'"':'hidden')+' style="max-width:100%;max-height:100px;object-fit:contain" alt=""><input type="hidden" id="'+id+'Data" value="'+esc(value)+'"><button type="button" class="tiny" id="'+id+'Clear">'+t('Удалить картинку','Remove image')+'</button>'}
function bindImage(id){
 const input=$('#'+id),preview=$('#'+id+'Preview'),data=$('#'+id+'Data');if(!input)return
 input.onchange=async e=>{e.stopPropagation();const file=input.files[0];if(!file)return
 const ok=modal.querySelector('[data-action=ok]');if(ok)ok.disabled=true
 try{const source=await readURL(file);if(!imageOK(source)||!(await verifyImage(source)))throw Error(t('Повреждённая картинка','Invalid image'));const src=await smallerMedia(source);data.value=src;preview.src=src;preview.hidden=false}
 catch(err){toast(err.message)}finally{if(ok)ok.disabled=false;input.value=''}}
 $('#'+id+'Clear').onclick=()=>{data.value='';preview.removeAttribute('src');preview.hidden=true}
}
function markerFields(a={}){
 return '<details class="featureDetails"><summary>'+t('Оформление значка','Marker design')+'</summary>'+
 field(t('Размер значка, px (0 — стандартный)','Marker size, px (0 — default)'),'markerSize',a.markerSize||0,'number','min="0" max="90"')+
 check(t('Свой цвет значка','Custom marker color'),'markerCustom',!!a.markerColor)+field(t('Цвет значка','Marker color'),'markerColor',a.markerColor||'#317449','color')+
 imageInput('markerImage',t('Своя картинка значка','Custom marker image'),a.markerImage||'')+'</details>'
}
function markerRead(){return {markerSize:+($('#markerSize')?.value||0)===0?0:bounded($('#markerSize')?.value,8,90,8),markerColor:$('#markerCustom')?.checked?$('#markerColor').value:'',markerImage:$('#markerImageData')?.value||''}}
function bindMarker(){bindImage('markerImage');const color=$('#markerColor');if(color)color.oninput=()=>$('#markerCustom').checked=true}
function introDialog(){
 const a=b.intro||{};
 dialog(t('Обложка и начало книги','Cover and start'),check(t('Показывать титульный экран','Show title screen'),'introEnabled',!!a.enabled)+field(t('Название','Title'),'introTitle',a.title||b.title)+textArea(t('Описание','Description'),'introDescription',a.description||'')+field(t('Текст кнопки','Button text'),'introButton',a.button||t('Читать','Read'))+imageInput('introImage',t('Картинка обложки','Cover image'),a.image||''),()=>change(()=>b.intro={enabled:$('#introEnabled').checked,title:$('#introTitle').value.trim()||b.title,description:$('#introDescription').value,button:$('#introButton').value.trim()||t('Читать','Read'),image:$('#introImageData').value}))
 bindImage('introImage')
}
function paperDialog(){
 const target=scope==='selected'?b.pages.find(p=>selected.has(p.id))?.style:scope==='current'?current().style:b.design
 if(!target)return toast(t('Отметьте страницы','Select pages'))
 dialog(t('Изображение на бумаге','Page background image'),imageInput('paperImage',t('Фон страниц','Page background'),target.paperImage??b.design.paperImage??''),()=>applyStyle({paperImage:$('#paperImageData').value}));bindImage('paperImage')
}
function blockDialog(a={}){
 const p=current(),isNew=!a.id
 const item={id:a.id||uid(),type:a.type||'text',text:a.text||'',src:a.src||'',x:a.x??12,y:a.y??14,w:a.w??55,h:a.h??20}
 dialog(t('Объект на странице','Page object'),select(t('Тип объекта','Object type'),'blockType',[['text',t('Текст','Text')],['image',t('Изображение','Image')]],item.type)+textArea(t('Текст (если выбран текст)','Text (for text block)'),'blockText',item.text)+imageInput('blockImage',t('Картинка (если выбрано изображение)','Picture (for image block)'),item.src)+
 '<div class="row wrap">'+field('X %','blockX',item.x,'number','min="0" max="100" step="1"')+field('Y %','blockY',item.y,'number','min="0" max="100" step="1"')+'</div><div class="row wrap">'+field(t('Ширина %','Width %'),'blockW',item.w,'number','min="4" max="100"')+field(t('Высота %','Height %'),'blockH',item.h,'number','min="4" max="100"')+'</div>'+
 hint(t('Передвигайте объект мышью по странице; эти поля задают точный размер и положение.','Drag the object on the page; use these fields for exact size and placement.'))+(!isNew?btn('deleteBlock:'+a.id,'trash-2',delLabel(),'danger'):''),
 ()=>{const type=$('#blockType').value,w=bounded($('#blockW').value,4,100),h=bounded($('#blockH').value,4,100);const next={id:item.id,type,text:$('#blockText').value,src:$('#blockImageData').value,x:bounded($('#blockX').value,0,100-w),y:bounded($('#blockY').value,0,100-h),w,h};if(type==='image'&&!next.src)throw Error(t('Загрузите картинку','Upload a picture'));if(type==='text'&&!next.text.trim())throw Error(t('Введите текст','Enter text'));if(type==='text')next.src='';else next.text='';change(()=>{p.blocks??=[];if(isNew)p.blocks.push(next);else Object.assign(a,next)})});bindImage('blockImage')
}
function quizDialog(a={}){
 const p=current(),old=a.quiz||{},q={type:old.type||'single',question:old.question||'',options:old.options||[],correct:old.correct||[],answers:old.answers||[],prompts:old.prompts||[],pairs:old.pairs||[],items:old.items||[],segments:old.segments||[],explanation:old.explanation||''}
 let audio=a.audio||'',target=p.id
 const typeOpts=EDITOR_QUIZ_TYPES.map(([k,r,e])=>[k,t(r,e)])
 const info=t('Задание прикрепляется к странице или выбранной цитате/области PDF.','Attach the exercise to a page or a selected quote/PDF area.')
 dialog(t('Интерактивное задание','Interactive exercise'),hint(info)+
 select(t('Страница','Page'),'quizPage',b.pages.map((pg,i)=>[pg.id,(i+1)+'. '+pg.title]),target)+select(t('Тип задания','Exercise type'),'quizType',typeOpts,q.type)+field(t('Цитата (необязательно)','Quote (optional)'),'quizQuote',a.quote||'')+
 textArea(t('Вопрос или инструкция','Question or instructions'),'quizQuestion',q.question)+
 '<div id="quizFields" class="quizFields"></div>'+
 textArea(t('Пояснение или образец ответа','Explanation or sample answer'),'quizExplanation',q.explanation)+
 '<label>'+t('Аудиозапись (необязательно для любого задания)','Audio (optional for any exercise)')+'<input id="quizAudio" type="file" accept=".mp3,.wav,.m4a,.mp4,.ogg,.oga,.webm,.flac,.aac"></label><div id="quizAudioStatus">'+(audio?t('Запись прикреплена','Recording attached'):'')+'</div><button id="quizAudioClear" type="button" class="tiny">'+t('Убрать запись','Remove recording')+'</button>'+
 check(t('Показывать ученикам','Show to students'),'quizPublic',a.public??true)+markerFields(a)+(a.id?btn('deleteNote:'+a.id,'trash-2',delLabel(),'danger'):''),
 ()=>{readQuizFields();q.question=$('#quizQuestion').value.trim();q.explanation=$('#quizExplanation').value.trim();if(!q.question)throw Error(t('Введите вопрос','Enter the question'));const type=q.type
 if(['single','multiple'].includes(type)&&(q.options.length<2||new Set(q.options.map(x=>x.toLowerCase())).size!==q.options.length||!q.correct.length||q.correct.some(n=>n<0||n>=q.options.length)||(type==='single'&&q.correct.length!==1)))throw Error(t('Укажите уникальные варианты и номера правильных ответов','Specify unique options and correct answer numbers'))
 if(['text','correction','listening'].includes(type)&&!q.answers.length)throw Error(t('Добавьте допустимый ответ','Add acceptable answers'))
 if(type==='cloze'&&(!q.prompts.length||q.prompts.length!==q.answers.length))throw Error(t('Для каждого пропуска укажите ответ','Give one answer per gap'))
 if(['match','group'].includes(type)&&(q.pairs.length<2||q.pairs.some(x=>!x.left||!x.right)||new Set(q.pairs.map(x=>x.left)).size!==q.pairs.length||(type==='match'&&new Set(q.pairs.map(x=>x.right)).size!==q.pairs.length)))throw Error(t('Добавьте минимум две однозначные пары','Add at least two unambiguous pairs'))
 if(type==='order'&&(q.items.length<2||new Set(q.items).size!==q.items.length))throw Error(t('Добавьте минимум два разных элемента','Add at least two distinct items'))
 if(type==='highlight'&&(q.segments.length<2||!q.correct.length||q.correct.some(n=>n<0||n>=q.segments.length)))throw Error(t('Укажите фрагменты и правильные номера','Specify fragments and correct numbers'))
 if(type==='listening'&&!audio)throw Error(t('Прикрепите запись для аудирования','Attach a listening recording'))
 const dest=b.pages.find(pg=>pg.id===$('#quizPage').value)||p;const moved=dest!==p
 const item={...a,id:a.id||uid(),text:q.question,quiz:{...q},quote:moved?'':$('#quizQuote').value,public:$('#quizPublic').checked,...markerRead()}
 if(audio)item.audio=audio;else delete item.audio;if(moved){delete item.rect;delete item.offset;delete item.markerPos}
 change(()=>{if(a.id)p.notes=p.notes.filter(x=>x.id!==a.id);dest.notes.push(item);index=b.pages.indexOf(dest)})
 },saveLabel(),true)
 function nums(v){return [...new Set(String(v).split(/[,;\s]+/).filter(Boolean).map(x=>Number(x)-1))].filter(Number.isInteger)}
 function rowsPairs(v){return lines(v).map(l=>{const [left,...right]=l.split('|');return {left:left.trim(),right:right.join('|').trim()}})}
 function readQuizFields(){const f=$('#quizFields');if(!f)return
 if($('#quizOptions'))q.options=lines($('#quizOptions').value)
 if($('#quizCorrect'))q.correct=nums($('#quizCorrect').value)
 if($('#quizAnswers'))q.answers=lines($('#quizAnswers').value)
 if($('#quizPrompts'))q.prompts=lines($('#quizPrompts').value)
 if($('#quizPairs'))q.pairs=rowsPairs($('#quizPairs').value)
 if($('#quizItems'))q.items=lines($('#quizItems').value)
 if($('#quizSegments'))q.segments=lines($('#quizSegments').value)
 }
 function showFields(){const f=$('#quizFields'),type=q.type
 if(['single','multiple'].includes(type))f.innerHTML=textArea(t('Варианты (по одному на строку)','Choices (one per line)'),'quizOptions',asLines(q.options))+field(t('Номера правильных ответов (начиная с 1)','Correct answer numbers (from 1)'),'quizCorrect',q.correct.map(n=>n+1).join(', '))
 else if(['text','correction','listening'].includes(type))f.innerHTML=textArea(t('Допустимые ответы (каждый с новой строки)','Acceptable answers (one per line)'),'quizAnswers',asLines(q.answers))
 else if(type==='cloze')f.innerHTML=textArea(t('Пропуски: подпишите каждое место с новой строки','Gaps (one prompt per line)'),'quizPrompts',asLines(q.prompts),'(1) ..., (2) ...')+textArea(t('Правильный ответ для каждого места, варианты через |','Answer for each gap; alternatives separated by |'),'quizAnswers',asLines(q.answers),t('запятая | ,','comma | ,'))
 else if(type==='match'||type==='group')f.innerHTML=textArea(t('Пары: слово | значение (каждая с новой строки)','Pairs: term | meaning (one pair per line)'),'quizPairs',q.pairs.map(x=>x.left+' | '+x.right).join('\n'),t('берёза | существительное','book | noun'))
 else if(type==='order')f.innerHTML=textArea(t('Элементы в правильном порядке, каждый с новой строки','Items in correct order, one per line'),'quizItems',asLines(q.items))
 else if(type==='highlight')f.innerHTML=textArea(t('Фрагменты текста (слова или группы, каждый с новой строки)','Selectable fragments (one per line)'),'quizSegments',asLines(q.segments.length?q.segments:(a.quote||'').split(/\s+/).filter(Boolean)))+field(t('Номера фрагментов, которые нужно выделить','Numbers of correct fragments'),'quizCorrect',q.correct.map(n=>n+1).join(', '))
 else f.innerHTML=hint(t('Ответ сохраняется в черновике ученика и проверяется учителем.','The response is saved in the learner notebook for teacher review.'))
 }
 $('#quizType').onchange=()=>{readQuizFields();q.type=$('#quizType').value;showFields()};showFields();bindMarker()
 $('#quizAudio').onchange=async e=>{e.stopPropagation();const file=e.target.files[0];if(!file)return;const ok=modal.querySelector('[data-action=ok]');ok.disabled=true;try{const raw=await readURL(file);const ext=file.name.split('.').pop().toLowerCase(),mime=({mp3:'mpeg',m4a:'mp4',mp4:'mp4',wav:'wav',ogg:'ogg',oga:'ogg',webm:'webm',aac:'aac',flac:'flac'})[ext];if(!mime)throw Error(t('Выберите аудио','Select audio'));const src='data:audio/'+mime+';base64,'+raw.split(',')[1];if(!(await verifyAudio(src)))throw Error(t('Повреждённая запись','Invalid recording'));audio=await smallerMedia(src);$('#quizAudioStatus').textContent=file.name}catch(err){toast(err.message)}finally{ok.disabled=false;e.target.value=''}}
 $('#quizAudioClear').onclick=()=>{audio='';$('#quizAudioStatus').textContent=''}
}
function transferQuiz(i,j,duplicate){
 const a=b.pages[i]?.notes[j];if(!a?.quiz)return
 dialog(duplicate?t('Копировать задание','Copy exercise'):t('Перенести задание','Move exercise'),select(t('На страницу','To page'),'target',b.pages.map((pg,k)=>[pg.id,(k+1)+'. '+pg.title]),b.pages[i].id),()=>{const dest=b.pages.find(p=>p.id===$('#target').value);if(!dest)return;change(()=>{const item=structuredClone(a);if(duplicate)item.id=uid();else b.pages[i].notes.splice(j,1);if(dest!==b.pages[i]){delete item.quote;delete item.offset;delete item.rect;delete item.markerPos}dest.notes.push(item);index=b.pages.indexOf(dest)})})
}
let dragPageId=''
function bulkPages(action){
 const targets=b.pages.filter(p=>selected.has(p.id));if(!targets.length)return toast(t('Отметьте страницы','Select pages'))
 if(action==='duplicate')return change(()=>{const copies=targets.map(p=>{const c=structuredClone(p);c.id=uid();c.title+=' (2)';c.notes.forEach(a=>a.id=uid());(c.blocks||[]).forEach(a=>a.id=uid());return c});b.pages.splice(Math.max(...targets.map(p=>b.pages.indexOf(p)))+1,0,...copies);selected=new Set(copies.map(p=>p.id));index=b.pages.indexOf(copies[0])})
 if(action==='hide'||action==='show')return change(()=>targets.forEach(p=>p.hidden=action==='hide'))
 if(action==='delete'){if(targets.length===b.pages.length)return toast(t('Оставьте хотя бы одну страницу','Keep at least one page'));return dialog(t('Удалить выбранные страницы?','Delete selected pages?'),hint(t('Ссылки на удалённые страницы будут удалены из оглавления.','Contents links to deleted pages will also be removed.')),()=>change(()=>{const ids=new Set(targets.map(p=>p.id));b.pages=b.pages.filter(p=>!ids.has(p.id));b.toc=b.toc.filter(c=>!ids.has(c.target));selected.clear()}),delLabel())}
}

function dispatch(action,value){
  const p=current(),n=Number(value)
  switch(action){
    case 'intro':return introDialog()
    case 'paperImage':return paperDialog()
    case 'block':return blockDialog(current().blocks?.find(x=>x.id===value)||{})
    case 'deleteBlock':modal.close();return change(()=>current().blocks=(current().blocks||[]).filter(a=>a.id!==value))
    case 'quiz':return quizDialog()
    case 'quoteQuiz':return quizDialog(anchor)
    case 'transferQuiz':case 'copyQuiz':{const [i,j]=value.split(':').map(Number);return transferQuiz(i,j,action==='copyQuiz')}
    case 'selectAll':selected=new Set(b.pages.map(p=>p.id));return panel()
    case 'selectNone':selected.clear();return panel()
    case 'bulk':return bulkPages(value)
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
      if(!code?.value)return
      code.select()
      const result=ok=>$('#codeInfo').textContent=ok?t('Код скопирован','Code copied'):t('Код выделен. Нажмите ⌘C или Ctrl+C.','Code selected. Press Cmd+C or Ctrl+C.')
      const fallback=()=>{try{result(document.execCommand('copy'))}catch{result(false)}}
      if(!navigator.clipboard?.writeText)return fallback()
      return navigator.clipboard.writeText(code.value).then(()=>result(true)).catch(fallback)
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
      if(cmd!=='createLink')return document.execCommand(cmd,false,arg)
      const selection=window.getSelection()
      if(!selection.rangeCount||selection.isCollapsed||!$('#text').contains(selection.anchorNode))return toast(t('Сначала выделите текст ссылки','Select the link text first'))
      const range=selection.getRangeAt(0).cloneRange()
      $('#insertLink')?.remove()
      const row=document.createElement('div')
      row.className='row'
      row.id='insertLink'
      row.innerHTML='<input type="url" required placeholder="https://…" aria-label="URL">'+sq('applyLink','check',addLabel())+sq('cancelLink','x',closeLabel())
      $('#tools').after(row)
      icons()
      const input=row.querySelector('input')
      input.focus()
      function apply(){
        if(!input.reportValidity()||!/^https?:\/\//i.test(input.value))return
        $('#text').focus()
        selection.removeAllRanges()
        selection.addRange(range)
        document.execCommand('createLink',false,input.value)
        row.remove()
      }
      row.querySelector('[data-action=applyLink]').onclick=apply
      row.querySelector('[data-action=cancelLink]').onclick=()=>row.remove()
      input.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();apply()}}
      return
    }
    case 'split':return split()
    case 'pageName':return rename(t('Название страницы','Page title'),p.title,title=>change(()=>p.title=title))
    case 'left':case 'right':return swap(b.pages,index,index+(action==='left'?-1:1))
    case 'hide':return change(()=>p.hidden=!p.hidden)
    case 'duplicate':return change(()=>{
      const copy=structuredClone(p)
      copy.id=uid();copy.notes.forEach(a=>a.id=uid());(copy.blocks||[]).forEach(a=>a.id=uid());copy.title+=' (2)'
      b.pages.splice(++index,0,copy)
    })
    case 'remove':if(b.pages.length<2)return;return dialog(t('Удалить страницу?','Delete page?'),hint(p.title+' · '+t('Заметок и иллюстраций','Notes and illustrations')+' '+p.notes.length+' · '+t('Глав','Chapters')+' '+b.toc.filter(c=>c.target===p.id).length)+check(t('Удалить также ссылки на страницу из оглавления','Remove contents links to this page too'),'removeLinks',true),()=>change(()=>{if($('#removeLinks').checked)b.toc=b.toc.filter(c=>c.target!==p.id);b.pages.splice(index,1)}),delLabel())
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
    case 'quickEdit':return quickEdit()
    case 'audio':case 'quoteAudio':
      $('#audioFile').anchor=action==='quoteAudio'?anchor:{}
      return $('#audioFile').click()
    case 'art':return art()
    case 'quoteNote':return note(anchor)
    case 'quoteArt':return art(anchor)
    case 'annotation':{
      const [i,j]=value.split(':').map(Number)
      go(i)
      const a=current().notes[j]
      return a.quiz?quizDialog(a):a.audio?audioPanel(a):a.src?attach(a):note(a)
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
  else if(k==='pageRatio')applyStyle({pageRatio:Number(el.value)})
  else if(el.hasAttribute('data-style')||k==='effect'||k==='font')applyStyle({[k]:el.type==='range'?Number(el.value):el.value})
  else if(el.type==='file'){
    const files=[...el.files]
    el.value=''
    if(!files.length)return
    if(k==='import')return loadFiles(files)
    return loadAsset(el,files[0])
  }
})
document.addEventListener('keydown',e=>{
  if(modal.open||$('#inlineText')||e.target.matches('input,textarea,select,[contenteditable]'))return
  if(e.key==='Escape'){
    aside.classList.remove('open');$('#preview').classList.remove('expanded');draw()
  }
  if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='z'){
    e.preventDefault();dispatch(e.shiftKey?'redo':'undo','')
  }
  if(e.key==='ArrowRight')view.turn(1)
  if(e.key==='ArrowLeft')view.turn(-1)
})
$('#stage').addEventListener('pointerup',e=>{if(!e.target.closest('.marker'))setTimeout(selectText,20)})
$('#stage').addEventListener('pointerdown',e=>{
  $('#selection').hidden=true
  if($('#inlineText'))return
  const leaf=e.target.closest('.leaf')
  if(!leaf)return
  const target=b.pages.findIndex(p=>p.id===leaf.dataset.page)
  if(target>=0&&target!==index){
    index=target;scheduleSave()
    panel()
    const first=b.pages.findIndex(p=>p.id===$('.leaf').dataset.page)
    pager(first,$$('.leaf').length)
  }
})
document.addEventListener('dragstart',e=>{const el=e.target.closest('[data-page-drag]');if(!el)return;dragPageId=el.dataset.pageDrag;e.dataTransfer.setData('text/plain',dragPageId);e.dataTransfer.effectAllowed='move'})
document.addEventListener('dragend',()=>{dragPageId=''})
document.addEventListener('dragover',e=>{e.preventDefault();if(!dragPageId)$('.drop')?.classList.add('over')})
document.addEventListener('dragleave',()=>$('.drop')?.classList.remove('over'))
document.addEventListener('drop',e=>{
  e.preventDefault();$('.drop')?.classList.remove('over')
  if(dragPageId){const target=e.target.closest('[data-page-drag]')?.dataset.pageDrag,from=b.pages.findIndex(p=>p.id===dragPageId),to=b.pages.findIndex(p=>p.id===target);dragPageId='';if(from>=0&&to>=0&&from!==to)change(()=>{const [pg]=b.pages.splice(from,1);b.pages.splice(to,0,pg);index=to});return}
  if(!modal.open)loadFiles([...e.dataTransfer.files])
})
window.addEventListener('pagehide',()=>{if(draftDirty&&db)autosave()})
new ResizeObserver(()=>{if(!$('#inlineText'))view?.render()}).observe($('#stage'))
start()
