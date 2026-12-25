const uid=()=>crypto.randomUUID()
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const base={paper:'#fff9e9',ink:'#352e24',accent:'#317449',note:'#438252',mark:'#ffe19b',font:'Georgia',size:19,leading:1.55,margin:10,effect:'flip',duration:500,background:'',paperImage:'',pageRatio:.72}
const defaultIntro=()=>({enabled:false,title:'',description:'',image:'',button:'Читать'})
const page=(title,html='')=>({id:uid(),title,html,style:{},notes:[],blocks:[]})
function project(title,pages){
  return {version:1,mediaVersion:1,title,pages,toc:[],gallery:[],spread:true,cover:false,design:{...base},lang:'ru',intro:defaultIntro()}
}
function mediaSyntax(src,kind){
  if(typeof src!=='string')return false
  const mime=kind==='audio'?/^data:audio\/(mpeg|mp4|wav|ogg|webm|aac|flac);base64,/i:/^data:image\/(jpeg|jpg|webp|png|gif);base64,/i
  const head=mime.exec(src)
  if(!head)return false
  const value=src.slice(head[0].length)
  // Use strictly formed base64. Existing v1 links may omit final padding.
  const pad=value.endsWith('==')?2:value.endsWith('=')?1:0
  return !!value.length&&value.length%4!==1&&(!pad||value.length%4===0)&&/^[a-z0-9+/]+={0,2}$/i.test(value)
}
const audioOK=src=>mediaSyntax(src,'audio')
const imageOK=src=>mediaSyntax(src,'image')
const readURL=file=>new Promise((resolve,reject)=>{
  const r=new FileReader()
  r.onload=()=>resolve(r.result)
  r.onerror=()=>reject(r.error)
  r.readAsDataURL(file)
})
const safeColor=value=>typeof value==='string'&&(/^(?:#[\da-f]{3,8}|[a-z]+)$/i.test(value)||/^(?:rgba?|hsla?)\([\d.,%+\-\s]+\)$/i.test(value))
const safeFont=value=>typeof value==='string'&&value.length<=150&&/^[\p{L}\p{N}\s,.'"_-]+$/u.test(value)
const sizeCSS=value=>typeof value==='string'&&/^(?:0|\d{1,4}(?:\.\d{1,3})?(?:px|pt|em|rem|%|cqw)?|xx-small|x-small|small|medium|large|x-large|xx-large|smaller|larger)$/.test(value)
function clean(markup){
  const template=document.createElement('template')
  template.innerHTML=String(markup??'')
  const allowed=/^(P|DIV|H[1-6]|B|I|STRONG|EM|UL|OL|LI|A|IMG|BR|SPAN|BLOCKQUOTE|U|S|DEL|SUB|SUP|PRE|CODE|HR|TABLE|THEAD|TBODY|TFOOT|TR|TD|TH|CAPTION|COLGROUP|COL|FONT)$/
  const unsafe=/^(SCRIPT|STYLE|IFRAME|OBJECT|EMBED|META|LINK|SVG|MATH|FORM|INPUT|SELECT|TEXTAREA|BUTTON|TEMPLATE)$/
  for(let el of [...template.content.querySelectorAll('*')]){
    if(unsafe.test(el.tagName)){el.remove();continue}
    if(!allowed.test(el.tagName)){el.replaceWith(...el.childNodes);continue}
    const href=el.getAttribute('href'),src=el.getAttribute('src'),cls=el.className,alt=el.getAttribute('alt')
    const colSpan=el.getAttribute('colspan'),rowSpan=el.getAttribute('rowspan'),span=el.getAttribute('span')
    const styles={},st=el.style
    if(st){
      const align=st.textAlign||el.getAttribute('align')
      if(['left','center','right','justify','start','end'].includes(align))styles.textAlign=align
      for(const k of ['color','backgroundColor','borderColor'])if(safeColor(st[k]))styles[k]=st[k]
      if(safeFont(st.fontFamily))styles.fontFamily=st.fontFamily
      for(const k of ['fontSize','lineHeight','letterSpacing'])if(sizeCSS(st[k]))styles[k]=st[k]
      if(/^(normal|bold|bolder|lighter|[1-9]00)$/.test(st.fontWeight))styles.fontWeight=st.fontWeight
      if(/^(normal|italic|oblique)$/.test(st.fontStyle))styles.fontStyle=st.fontStyle
      if(/^(?:none|underline|line-through|overline)(?: (?:underline|line-through|overline))*$/.test(st.textDecoration))styles.textDecoration=st.textDecoration
      if(/^(?:none|underline|line-through|overline)(?: (?:underline|line-through|overline))*$/.test(st.textDecorationLine))styles.textDecorationLine=st.textDecorationLine
      if(/^(?:baseline|top|middle|bottom|sub|super|text-top|text-bottom)$/.test(st.verticalAlign))styles.verticalAlign=st.verticalAlign
      if(/^(TABLE|TD|TH|COL|COLGROUP|IMG)$/.test(el.tagName))for(const k of ['width','height','maxWidth','padding','borderWidth'])if(sizeCSS(st[k]))styles[k]=st[k]
      if(/^(TABLE|TD|TH)$/.test(el.tagName)&&/^(none|solid|dashed|dotted|double)$/.test(st.borderStyle))styles.borderStyle=st.borderStyle
      if(el.tagName==='TABLE'&&/^(collapse|separate)$/.test(st.borderCollapse))styles.borderCollapse=st.borderCollapse
    }
    if(el.tagName==='FONT'){
      const legacySize=Number(el.getAttribute('size')),legacyColor=el.getAttribute('color'),legacyFace=el.getAttribute('face')
      if(Number.isInteger(legacySize)&&legacySize>=1&&legacySize<=7)styles.fontSize=[0,10,13,16,18,24,32,48][legacySize]+'px'
      if(safeColor(legacyColor))styles.color=legacyColor
      if(safeFont(legacyFace))styles.fontFamily=legacyFace
      const replacement=document.createElement('span');replacement.append(...el.childNodes);el.replaceWith(replacement);el=replacement
    }
    for(const a of [...el.attributes])el.removeAttribute(a.name)
    Object.assign(el.style,styles)
    if(['chapter','story','initial'].includes(cls))el.className=cls
    if(el.tagName==='IMG'){
      if(imageOK(src)){el.src=src;if(alt!==null)el.alt=alt}
      else el.remove()
    }
    if(el.tagName==='A'&&/^https?:\/\//i.test(href)){
      el.href=href;el.target='_blank';el.rel='noopener noreferrer'
    }
    if(['TD','TH'].includes(el.tagName)){
      if(/^[1-9]\d?$/.test(colSpan))el.setAttribute('colspan',colSpan)
      if(/^[1-9]\d?$/.test(rowSpan))el.setAttribute('rowspan',rowSpan)
    }
    if(['COL','COLGROUP'].includes(el.tagName)&&/^[1-9]\d?$/.test(span))el.setAttribute('span',span)
  }
  return template.innerHTML
}
function demo(){
  const pages=[{...page('Лисёнок у тропы'),image:foxData,ratio:2/3}]
  const chapters=[
    ['Лесная тропа','Ранним утром, когда туман ещё стелился над травой, маленький лисёнок вышел из своей норы.','Под лапами тихо шуршали листья. Впереди, между высокими соснами, вилась узкая тропинка.','Куда же она ведёт?'],
    ['На развилке','Справа пахло земляникой, а слева доносился мелодичный звон. Лисёнок замер и навострил уши.','Ветер стих. Снова звякнуло, совсем рядом! На ветке берёзы качался крошечный медный колокольчик.'],
    ['Первая подсказка','На колокольчике была выгравирована звезда. Точно такую же лисёнок заметил на плоском камне у ручья.','Он ступил на камень. Из камышей выглянула выдра в синей шляпе.'],
    ['У ручья','— Ты тоже идёшь в дом с красной крышей? — спросила выдра.','— А что там?','— Сегодня открывается лесная библиотека. Хочешь, покажу дорогу?'],
    ['Красная крыша','За поворотом блеснуло окошко. На крыльце барсук расставлял корзины с книгами.','— Заходите! Вон та, в зелёной обложке, ждала именно вас.'],
    ['Книга без конца','На первой странице был нарисован знакомый лес. На второй — лисёнок у ручья. Дальше шли чистые листы.','— А где продолжение? — удивился лисёнок.'],
    ['Новая история','— Продолжение придумывает тот, кто нашёл дорогу сюда, — ответил барсук.','Лисёнок обмакнул перо в чернила и написал первую строчку.','А как бы ты продолжил эту историю?']
  ]
  chapters.forEach(([title,...lines],i)=>pages.push(page(title,`<div class="chapter">Глава ${i+1}</div><h1 class="story">${title}</h1>`+lines.map((l,j)=>`<p${j?'':' class="initial"'}>${l}</p>`).join(''))))
  pages[1].notes=[{id:uid(),quote:'маленький лисёнок',text:'Каким ты представляешь лисёнка? Найди в тексте подсказки.',public:true}]
  pages[2].notes.push({id:uid(),audio:bellData,text:'Мелодия лесного колокольчика',public:true})
  pages[3].notes.push({id:uid(),src:foxData,text:'Какие детали пейзажа ты заметил?',alt:'Лисёнок на солнечной тропинке',popup:true,public:true})
  const b=project('Тайна лесной тропы',pages)
  b.toc=pages.slice(1).map(p=>({title:p.title,target:p.id,depth:0}))
  return b
}
function damaged(){throw Error(t('Повреждённый проект','Damaged project'))}
const checkBook=v=>{if(!v)damaged()}
const record=v=>v&&typeof v==='object'&&!Array.isArray(v)
const numberIn=(v,min,max)=>typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max
const stringValue=v=>typeof v==='string'
const safeId=v=>stringValue(v)&&/^[\w-]{1,100}$/.test(v)
function hexColor(v,empty=false){
  if(empty&&v==='')return ''
  checkBook(typeof v==='string'&&/^#(?:[\da-f]{3}|[\da-f]{6})$/i.test(v))
  return v.length===4?'#'+[...v.slice(1)].map(ch=>ch+ch).join(''):v
}
function styleData(raw={},defaults=false){
  checkBook(record(raw))
  const out=defaults?{...base}:{}
  for(const key of ['paper','ink','accent','note','mark','background'])if(Object.hasOwn(raw,key))out[key]=hexColor(raw[key],key==='background')
  if(Object.hasOwn(raw,'font')){checkBook(safeFont(raw.font));out.font=raw.font}
  for(const [key,min,max] of [['size',6,100],['leading',.5,5],['margin',0,45],['duration',0,10000],['pageRatio',.1,10]])if(Object.hasOwn(raw,key)){
    checkBook(numberIn(raw[key],min,max));out[key]=raw[key]
  }
  if(Object.hasOwn(raw,'effect')){checkBook(['none','fade','slide','flip'].includes(raw.effect));out.effect=raw.effect}
  if(Object.hasOwn(raw,'paperImage')){checkBook(raw.paperImage===''||imageOK(raw.paperImage));out.paperImage=raw.paperImage}
  return out
}
const BOOK_QUIZ_TYPES=['single','multiple','text','cloze','match','group','order','highlight','correction','open','listening']
function quizData(q){
  function check(v,msg='Проверьте параметры задания (вопрос, варианты и правильные ответы).'){
    if(!v)throw Error(t(msg,'Check quiz type, question, choices and correct answers.'))
  }
  const nonempty=v=>typeof v==='string'&&v.trim().length>0
  const list=(v,min=1)=>Array.isArray(v)&&v.length>=min&&v.every(nonempty)
  const key=v=>v.trim().normalize('NFC').toLowerCase().replace(/\s+/gu,' ')
  const unique=v=>new Set(v.map(key)).size===v.length
  const answers=v=>list(v)&&v.every(item=>item.split('|').every(nonempty))
  function selected(values,limit){return Array.isArray(values)&&values.length>0&&new Set(values).size===values.length&&values.every(i=>Number.isInteger(i)&&i>=0&&i<limit)}
  check(record(q)&&BOOK_QUIZ_TYPES.includes(q.type)&&nonempty(q.question))
  check(q.explanation==null||stringValue(q.explanation))
  const out={type:q.type,question:q.question,explanation:q.explanation??''}
  if(q.type==='single'||q.type==='multiple'){
    check(list(q.options,2)&&unique(q.options),'В задании нужны разные, непустые варианты ответа.')
    check(selected(q.correct,q.options.length)&&(q.type!=='single'||q.correct.length===1),'Укажите корректные индексы правильных ответов.')
    out.options=[...q.options];out.correct=[...q.correct]
  }else if(['text','correction','listening'].includes(q.type)){
    check(answers(q.answers),'Добавьте допустимый ответ без пустых альтернатив.');out.answers=[...q.answers]
  }else if(q.type==='cloze'){
    check(list(q.prompts)&&answers(q.answers)&&q.prompts.length===q.answers.length,'У каждого пропуска должен быть один ключ; альтернативы — через |.')
    out.prompts=[...q.prompts];out.answers=[...q.answers]
  }else if(q.type==='match'||q.type==='group'){
    check(Array.isArray(q.pairs)&&q.pairs.length>=2&&q.pairs.every(p=>record(p)&&nonempty(p.left)&&nonempty(p.right)),'Заполните не менее двух пар.')
    check(unique(q.pairs.map(p=>p.left))&&(q.type==='group'||unique(q.pairs.map(p=>p.right))),'В сопоставлении элементы должны различаться; в группировке названия групп могут повторяться.')
    out.pairs=q.pairs.map(({left,right})=>({left,right}))
  }else if(q.type==='order'){
    check(list(q.items,2)&&unique(q.items),'Для порядка нужны не менее двух разных элементов.');out.items=[...q.items]
  }else if(q.type==='highlight'){
    check(list(q.segments)&&selected(q.correct,q.segments.length),'Выберите правильные фрагменты текста.');out.segments=[...q.segments];out.correct=[...q.correct]
  }
  // open: no automatic key; an optional model answer is displayed on review.
  return out
}
function introData(raw){
  if(raw==null)return defaultIntro()
  checkBook(record(raw)&&typeof raw.enabled==='boolean')
  const out={...defaultIntro(),...raw}
  checkBook(['title','description','image','button'].every(k=>stringValue(out[k]))&&(!out.image||imageOK(out.image)))
  return {enabled:out.enabled,title:out.title,description:out.description,image:out.image,button:out.button||'Читать'}
}
function blockData(raw){
  checkBook(record(raw)&&safeId(raw.id)&&['text','image'].includes(raw.type)&&numberIn(raw.x,0,100)&&numberIn(raw.y,0,100)&&numberIn(raw.w,.1,100)&&numberIn(raw.h,.1,100)&&raw.x+raw.w<=100.00001&&raw.y+raw.h<=100.00001)
  checkBook((raw.text==null||stringValue(raw.text))&&(raw.src==null||stringValue(raw.src))&&(!raw.src||imageOK(raw.src))&&(raw.type!=='image'||imageOK(raw.src)))
  return {id:raw.id,type:raw.type,text:raw.text??'',src:raw.src??'',x:raw.x,y:raw.y,w:raw.w,h:raw.h}
}
function annotationData(raw){
  const a=raw
  checkBook(record(a)&&safeId(a.id)&&(!a.src||imageOK(a.src))&&(!a.audio||audioOK(a.audio))&&(!a.src||!a.audio||!!a.quiz))
  checkBook((stringValue(a.text)||a.quiz&&a.text==null)&&(!a.quote||stringValue(a.quote))&&(a.alt==null||stringValue(a.alt)))
  const out={id:a.id,text:a.text??'',public:a.public===true}
  for(const key of ['src','audio','quote','alt'])if(Object.hasOwn(a,key)){checkBook(a[key]==null||stringValue(a[key]));if(a[key]!=null)out[key]=a[key]}
  if(a.offset!=null){checkBook(Number.isSafeInteger(a.offset)&&a.offset>=0);out.offset=a.offset}
  if(a.color!=null&&a.color!=='')out.color=hexColor(a.color)
  if(a.rect!=null){checkBook(record(a.rect)&&['left','top','width','height'].every(k=>numberIn(a.rect[k],0,100)));out.rect=Object.fromEntries(['left','top','width','height'].map(k=>[k,a.rect[k]]))}
  if(a.markerPos!=null){checkBook(record(a.markerPos)&&numberIn(a.markerPos.x,0,100)&&numberIn(a.markerPos.y,0,100));out.markerPos={x:a.markerPos.x,y:a.markerPos.y}}
  if(a.popup!=null)out.popup=a.popup===true
  if(a.markerSize!=null){checkBook(a.markerSize===0||numberIn(a.markerSize,8,200));out.markerSize=a.markerSize}
  if(a.markerColor!=null)out.markerColor=hexColor(a.markerColor,true)
  if(a.markerImage!=null){checkBook(a.markerImage===''||imageOK(a.markerImage));out.markerImage=a.markerImage}
  if(a.volume!=null){checkBook(numberIn(a.volume,0,1));out.volume=a.volume}
  for(const key of ['loop','autoplay'])if(a[key]!=null){checkBook(typeof a[key]==='boolean');out[key]=a[key]}
  if(a.quiz!=null){out.quiz=quizData(a.quiz);if(a.quiz.type==='listening')checkBook(!!a.audio)}
  return out
}
function validate(b,{published:publicData=false}={}){
  if(!record(b)||b.version!==1||!Array.isArray(b.pages)||!b.pages.length||!Array.isArray(b.toc)||!Array.isArray(b.gallery)||typeof b.title!=='string')throw Error(t('Неверный формат или версия проекта','Unsupported project format or version'))
  const ids=new Set()
  b.design=styleData(b.design??{},true)
  b.lang=b.lang==='en'?'en':'ru'
  b.spread=b.spread!==false;b.cover=b.cover===true;b.intro=introData(b.intro)
  if(publicData){checkBook(b.pageOffset==null||Number.isSafeInteger(b.pageOffset)&&b.pageOffset>=0&&b.pageOffset<=1000000);b.pageOffset=b.pageOffset??0}else delete b.pageOffset
  for(const p of b.pages){
    checkBook(record(p)&&safeId(p.id)&&!ids.has(p.id)&&typeof p.title==='string'&&typeof p.html==='string'&&Array.isArray(p.notes))
    ids.add(p.id)
    p.style=styleData(p.style??{})
    p.html=clean(p.html)
    if(p.image)checkBook(imageOK(p.image)&&numberIn(p.ratio,.01,100))
    else if(p.image!=null)checkBook(p.image==='')
    if(p.runs){checkBook(Array.isArray(p.runs)&&p.runs.every(r=>record(r)&&stringValue(r.str)&&['x','y','width','size'].every(k=>numberIn(r[k],-10000,10000))))
      p.runs=p.runs.map(({str,x,y,width,size})=>({str,x,y,width,size}))}
    checkBook(p.blocks==null||Array.isArray(p.blocks))
    p.blocks=(p.blocks??[]).map(blockData);checkBook(new Set(p.blocks.map(a=>a.id)).size===p.blocks.length)
    p.notes=p.notes.map(annotationData);checkBook(new Set(p.notes.map(a=>a.id)).size===p.notes.length)
    p.hidden=p.hidden===true
  }
  b.gallery.forEach(src=>checkBook(imageOK(src)))
  b.toc=b.toc.map(c=>{checkBook(record(c)&&stringValue(c.title)&&safeId(c.target)&&(c.depth==null||numberIn(c.depth,0,100)));return {title:c.title,target:c.target,depth:c.depth??0}})
  return b
}
function pack(b){
  const files={},refs=new Map()
  const json=JSON.stringify(b,(key,val)=>{
    if(!imageOK(val)&&!audioOK(val))return val
    if(!refs.has(val)){
      const path='media/'+refs.size+'.'+val.split(';')[0].split('/')[1].toLowerCase()
      refs.set(val,path)
      files[path]=fflate.strToU8(atob(val.split(',')[1]),true)
    }
    return {media:refs.get(val)}
  })
  files['project.json']=fflate.strToU8(json)
  return fflate.zipSync(files,{level:1})
}
function unzip(bytes){
  let total=0
  return fflate.unzipSync(bytes,{filter(file){
    total+=file.originalSize
    if(total>320*1024*1024)throw Error(t('Слишком большой архив','Archive is too large'))
    return !file.name.endsWith('/')
  }})
}
function unpack(bytes){
  const files=unzip(bytes)
  if(!files['project.json'])throw Error(t('Файл проекта не найден','Missing project file'))
  return validate(JSON.parse(fflate.strFromU8(files['project.json']),(k,v)=>{
    if(v?.media&&/^media\/\d+\.(jpeg|jpg|webp|png|gif|mpeg|mp4|wav|ogg|webm|aac|flac)$/.test(v.media)){
      const bin=files[v.media]
      if(!bin)throw Error(t('Нет изображения','Missing image'))
      const ext=v.media.split('.')[1]
      return 'data:'+(/^(mpeg|mp4|wav|ogg|webm|aac|flac)$/.test(ext)?'audio/':'image/')+ext+';base64,'+btoa(fflate.strFromU8(bin,true))
    }
    return v
  }))
}
function published(b){
  const pages=b.pages.filter(p=>!p.hidden).map(({id,title,html,style,image,ratio,runs,notes,blocks})=>{
    const out={id,title,html:clean(html),style:styleData(style??{}),image,ratio,runs:runs?.map(({str,x,y,width,size})=>({str,x,y,width,size})),notes:(notes||[]).map((a,i)=>a.markerPos?a:{...a,markerPos:{x:Math.max(5,94-Math.floor(i/8)*11),y:7+(i%8)*12}}).filter(a=>a.public===true).map(annotationData)}
    if(blocks?.length)out.blocks=blocks.map(blockData)
    return out
  })
  const ids=new Set(pages.map(p=>p.id)),intro=introData(b.intro)
  const out={title:b.title,lang:b.lang==='en'?'en':'ru',cover:b.cover===true,spread:b.spread!==false,design:styleData(b.design??{},true),pages,toc:(b.toc||[]).filter(c=>ids.has(c.target)).map(({title,target,depth})=>({title,target,depth:depth??0}))}
  // Disabled/earlier introduction content is editor-only, like hidden pages.
  if(intro.enabled)out.intro=intro
  if(Number.isSafeInteger(b.pageOffset)&&b.pageOffset>0)out.pageOffset=b.pageOffset
  return out
}
function exportHTML(data,compact=false,backdrop=meadowData){
  data=published(data)
  if(!data.pages.length)throw Error(t('Нет видимых страниц','No visible pages'))
  const landscape=data.pages.some(p=>!(p.style.background??data.design.background))?backdrop:''
  const json=JSON.stringify({...data,landscape},null,compact?0:2).replaceAll('<','\\u003c')
  return '<!doctype html><meta charset="utf-8"><meta name="book-workshop" content="1"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+esc(data.title)+'</title><body><script>('+ (compact?readerMin:reader.toString())+')('+json+')</script></body>'
}
function download(data,name,type){
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([data],{type}))
  a.download=name.replace(/[\\/:*?"<>|]/g,'-')
  a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}
const uploadQuality={edge:1660,quality:.82,rate:24000,kbps:56}
const htmlQuality={edge:1360,quality:.72,rate:24000,kbps:40}
const linkQuality={edge:1024,quality:.66,rate:16000,kbps:24}
const smallLinkQuality={edge:800,quality:.50,rate:16000,kbps:16}

// Actual decoding is required on new uploads; structural URI checks remain
// synchronous so old ZIPs and portable links can be reopened without network.
async function verifyImage(src){
  if(!imageOK(src))throw Error(t('Неверный формат изображения','Invalid image format'))
  const img=new Image()
  if(typeof img.decode==='function'){
    img.src=src
    try{await img.decode()}catch{throw Error(t('Повреждённое изображение','Corrupt image'))}
  }else await new Promise((ok,fail)=>{
    let timer=setTimeout(()=>fail(Error(t('Не удалось декодировать изображение','Unable to decode image'))),10000)
    img.onload=()=>{clearTimeout(timer);ok()}
    img.onerror=()=>{clearTimeout(timer);fail(Error(t('Повреждённое изображение','Corrupt image')))}
    img.src=src
  })
  if(!(img.naturalWidth||img.width)||!(img.naturalHeight||img.height))throw Error(t('Повреждённое изображение','Corrupt image'))
  return img
}
function audioContainer(src){
  if(!audioOK(src))return false
  const mime=src.slice(11,src.indexOf(';')).toLowerCase()
  const base64=src.slice(src.indexOf(',')+1)
  const h=atob(base64.slice(0,Math.min(128,base64.length)))
  const at=(i)=>h.charCodeAt(i)
  const ascii=(str,i=0)=>h.slice(i,i+str.length)===str
  if(h.length<8)return false
  switch(mime){
    case 'mpeg':return ascii('ID3')&&h.length>=10||at(0)===255&&(at(1)&224)===224&&(at(1)&6)!==0
    case 'wav':return (ascii('RIFF')||ascii('RIFX')||ascii('RF64'))&&ascii('WAVE',8)&&h.length>=20
    case 'ogg':return ascii('OggS')&&at(4)===0&&h.length>=27
    case 'webm':return at(0)===26&&at(1)===69&&at(2)===223&&at(3)===163
    case 'mp4':return ascii('ftyp',4)||ascii('moov',4)||ascii('mdat',4)
    case 'aac':return ascii('ADIF')||at(0)===255&&(at(1)&246)===240
    case 'flac':return ascii('fLaC')
    default:return false
  }
}
async function verifyAudio(src){
  if(!audioContainer(src))throw Error(t('Файл не содержит распознаваемый аудиоформат','The file does not contain a recognized audio container'))
  const Offline=globalThis.OfflineAudioContext||globalThis.webkitOfflineAudioContext
  if(typeof Offline==='function'){
    try{
      const bytes=fflate.strToU8(atob(src.split(',')[1]),true)
      const context=new Offline(1,1,16000)
      const decoded=await context.decodeAudioData(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength))
      if(decoded?.length>0&&decoded.duration>0)return {supported:true,decoded:true,duration:decoded.duration}
    }catch{}
  }
  const audio=typeof Audio==='function'?new Audio():document.createElement('audio')
  const mime=src.slice(5,src.indexOf(';')).toLowerCase()
  // canPlayType is only a capability report, not file verification. Unsupported
  // containers are retained if their signatures are valid, explicitly flagged.
  const playable=typeof audio.canPlayType==='function'&&audio.canPlayType(mime)
  if(!playable)return {supported:false,decoded:false,reason:t('Браузер не поддерживает декодирование этого формата; сохранён исходный аудиофайл.','This browser cannot decode the recognized audio container; original retained.')}
  return await new Promise((resolve,reject)=>{
    let finished=false,timer
    const done=(value)=>{
      if(finished)return;finished=true;clearTimeout(timer)
      audio.onloadedmetadata=audio.onerror=audio.oncanplay=null
      audio.removeAttribute('src');try{audio.load()}catch{}
      if(value)resolve(value);else reject(Error(t('Повреждённый или нечитаемый аудиофайл','Corrupt or unreadable audio file')))
    }
    const valid=()=>done({supported:true,decoded:false,duration:Number.isFinite(audio.duration)?audio.duration:undefined})
    audio.onloadedmetadata=valid;audio.oncanplay=valid
    audio.onerror=()=>done(null)
    audio.preload='metadata';timer=setTimeout(()=>done(null),8000)
    audio.src=src;try{audio.load()}catch{done(null)}
  })
}

async function resizeImage(src,{edge,quality}=uploadQuality,img=new Image()){
  // Drawing animated images on canvas would silently discard their other frames.
  if(src.startsWith('data:image/gif'))return src
  const header=atob(src.slice(src.indexOf(',')+1,src.indexOf(',')+1+128))
  if(header.includes('ANIM')||header.includes('acTL'))return src
  if(!img.width){img.src=src;await img.decode()}
  const canvas=document.createElement('canvas'),s=Math.min(1,edge/Math.max(img.width,img.height))
  canvas.width=Math.max(1,Math.round(img.width*s))
  canvas.height=Math.max(1,Math.round(img.height*s))
  const ctx=canvas.getContext('2d')
  ctx.imageSmoothingQuality='high'
  ctx.drawImage(img,0,0,canvas.width,canvas.height)
  const result=canvas.toDataURL('image/webp',quality)
  return imageOK(result)&&result.length<src.length?result:src
}

async function compressAudio(src,{rate,kbps}=uploadQuality){
  // decodeAudioData resamples to the offline context's rate without playing the file.
  const bytes=fflate.strToU8(atob(src.split(',')[1]),true)
  const context=new OfflineAudioContext(1,1,rate)
  const buffer=await context.decodeAudioData(bytes.buffer)
  if(!buffer.length||buffer.duration*kbps*125>=bytes.length)return src
  const channels=Array.from({length:buffer.numberOfChannels},(_,i)=>buffer.getChannelData(i))
  const encoder=new lamejs.Mp3Encoder(1,rate,kbps)
  const chunks=[],samples=new Int16Array(1152)
  for(let offset=0;offset<buffer.length;offset+=samples.length){
    const count=Math.min(samples.length,buffer.length-offset)
    for(let i=0;i<count;i++){
      let sample=0
      for(const channel of channels)sample+=channel[offset+i]
      samples[i]=Math.round(32767*Math.max(-1,Math.min(1,sample/channels.length)))
    }
    chunks.push(encoder.encodeBuffer(samples.subarray(0,count)))
    if(offset%(1152*80)===0)await new Promise(resolve=>setTimeout(resolve,0))
  }
  chunks.push(encoder.flush())
  const mp3=new Blob(chunks,{type:'audio/mpeg'})
  return mp3.size&&mp3.size<bytes.length?readURL(mp3):src
}

async function smallerMedia(src,settings=uploadQuality,img){
  try{
    return await (src.startsWith('data:audio/')?compressAudio(src,settings):resizeImage(src,settings,img))
  }catch{
    // Keep a playable original when the browser lacks a decoder or encoder.
    return src
  }
}

// Work on newly imported pages or on an isolated public copy, never the active project.
async function shrinkMedia(book,settings=uploadQuality,progress){
  const cache=new Map()
  async function shrink(src){
    if(!src||!imageOK(src)&&!audioOK(src))return src
    if(settings!==htmlQuality&&(src===foxData||src===bellData))return src
    if(!cache.has(src))cache.set(src,await smallerMedia(src,settings))
    return cache.get(src)
  }
  if(book.design?.paperImage)book.design.paperImage=await shrink(book.design.paperImage)
  if(book.intro?.image)book.intro.image=await shrink(book.intro.image)
  for(const [index,p] of book.pages.entries()){
    if(progress)progress(index+1)
    if(p.image)p.image=await shrink(p.image)
    if(p.style?.paperImage)p.style.paperImage=await shrink(p.style.paperImage)
    for(const block of p.blocks||[])if(block.src)block.src=await shrink(block.src)
    for(const a of p.notes){
      if(a.src)a.src=await shrink(a.src)
      if(a.audio)a.audio=await shrink(a.audio)
      if(a.markerImage)a.markerImage=await shrink(a.markerImage)
    }
    if(!p.html.includes('<img'))continue
    const tmp=document.createElement('template')
    tmp.innerHTML=p.html
    for(const img of tmp.content.querySelectorAll('img'))img.src=await shrink(img.src)
    p.html=tmp.innerHTML
  }
  if(book.gallery)for(const [i,src] of book.gallery.entries())book.gallery[i]=await shrink(src)
  return book
}

async function openProject(bytes){
  const book=unpack(bytes)
  if(book.mediaVersion!==1){
    await shrinkMedia(book)
    book.mediaVersion=1
  }
  return book
}

// Local limits for our reader. Genially can apply different limits to pasted HTML.
const linkBytes=180000
const decodedBytes=2*1024*1024

function sectionLink(book,start,end){
  const pages=book.pages.slice(start,end)
  const ids=new Set(pages.map(p=>p.id))
  const toc=book.toc.filter(c=>ids.has(c.target))
  return portableLink({...book,pages,toc,cover:start===0&&book.cover,intro:start===0?book.intro:defaultIntro(),pageOffset:(book.pageOffset||0)+start},linkBytes)
}

// Measure the actual compressed content. Keep page order and account for every visible page,
// including pages that are too large to embed even on their own.
async function splitLinks(book,maxPages,progress){
  const parts=[]
  for(let start=0;start<book.pages.length;){
    const limit=Math.min(book.pages.length-start,maxPages)
    let count=0,url='',upper=1
    while(upper<=limit){
      const candidate=sectionLink(book,start,start+upper)
      if(!candidate)break
      count=upper
      url=candidate
      if(count===limit)break
      upper=Math.min(limit,upper*2)
    }
    while(upper-count>1){
      const mid=Math.floor((count+upper)/2)
      const candidate=sectionLink(book,start,start+mid)
      if(candidate){count=mid;url=candidate}
      else upper=mid
    }
    const end=start+Math.max(count,1)
    parts.push({first:(book.pageOffset||0)+start+1,last:(book.pageOffset||0)+end,url})
    start=end
    progress(start)
    await new Promise(resolve=>setTimeout(resolve,0))
  }
  return parts
}

async function prepareGenially(data,maxPages=Infinity,progress=()=>{}){
  data=published(data)
  const total=data.pages.length,offset=data.pageOffset||0
  if(!total)throw Error(t('Нет видимых страниц','No visible pages'))
  const whole=url=>({parts:[{first:offset+1,last:offset+total,url}],url})
  if(total<=maxPages&&!data.pages.some(p=>p.runs)){
    const short=portableLink(data)
    if(short)return whole(short)
  }
  // All resampling is done from the editor copy. Retain the PDF text and marker coordinates.
  const source={...data,pages:data.pages.map(p=>{
    if(!p.runs)return p
    const runs=p.runs.map(run=>{
      const rounded={...run}
      for(const k of ['x','y','width','size'])if(Number.isFinite(run[k]))rounded[k]=Math.round(run[k]*100)/100
      return rounded
    })
    return {...p,runs}
  })}
  let out
  const qualities=total>maxPages?[smallLinkQuality]:[linkQuality,smallLinkQuality]
  for(const quality of qualities){
    out=await shrinkMedia(structuredClone(source),quality,i=>progress(i,quality===linkQuality?'compress':'reduce'))
    if(total<=maxPages){
      const url=portableLink(out,linkBytes)
      if(url)return whole(url)
    }
  }
  const parts=await splitLinks(out,maxPages,i=>progress(i,'split'))
  return {parts,url:parts[0].url}
}
async function optimized(data){
  const out=await shrinkMedia(structuredClone(published(data)),htmlQuality)
  const backdrop=out.pages.some(p=>!(p.style.background??out.design.background))
  return exportHTML(out,true,backdrop?await smallerMedia(meadowData,htmlQuality):'')
}
function ranges(value,length){
  const chosen=new Set()
  for(const part of value.split(',')){
    const m=part.trim().match(/^(\d+)(?:\s*[-–—]\s*(\d+))?$/)
    const a=Number(m?.[1]),b=Number(m?.[2]??a)
    if(!a||b<a||b>length)throw Error(t('Проверьте диапазон страниц','Check the page range'))
    for(let i=a;i<=b;i++)chosen.add(i-1)
  }
  return [...chosen]
}
async function importPDF(file){
  if(location.protocol==='file:')throw Error(t('Для PDF запустите сервер по инструкции README','For PDF start the server as described in README'))
  const pdf=await import('./vendor/pdf.min.mjs')
  pdf.GlobalWorkerOptions.workerSrc=new URL('vendor/pdf.worker.min.mjs',location.href).href
  const doc=await pdf.getDocument({data:await file.arrayBuffer(),isEvalSupported:false,standardFontDataUrl:new URL('vendor/standard_fonts/',location.href).href}).promise
  return pdfPages(pdf,doc)
}
async function pdfPages(pdf,doc,createCanvas=()=>document.createElement("canvas")){
  const pages=[],toc=[]
  async function render(i,small){
    const src=await doc.getPage(i+1)
    const original=src.getViewport({scale:1})
    const view=src.getViewport({scale:(small?132:1660)/Math.max(original.width,original.height)})
    const canvas=createCanvas()
    canvas.width=view.width;canvas.height=view.height
    await src.render({canvasContext:canvas.getContext('2d'),viewport:view}).promise
    const p=pages[i]
    p.ratio=view.width/view.height
    p.image=canvas.toDataURL('image/jpeg',small?.7:.84)
    if(!small){
      const webp=canvas.toDataURL('image/webp',uploadQuality.quality)
      if(imageOK(webp)&&webp.length<p.image.length)p.image=webp
      const content=await src.getTextContent()
      p.runs=content.items.filter(a=>a.str).map(a=>{
        const m=pdf.Util.transform(view.transform,a.transform)
        const h=Math.hypot(m[2],m[3])
        return {str:a.str,x:m[4]/view.width*100,y:(m[5]-h*.82)/view.height*100,size:h/view.width*100,width:a.width/original.width*100}
      })
    }
    src.cleanup()
  }
  for(let i=0;i<doc.numPages;i++){
    pages.push(page(t('Страница ','Page ')+(i+1)))
    await render(i,true)
  }
  async function outline(items,depth){
    for(const item of items||[]){
      try{
        const dest=typeof item.dest==='string'?await doc.getDestination(item.dest):item.dest
        if(dest){
          const i=Number.isInteger(dest[0])?dest[0]:await doc.getPageIndex(dest[0])
          if(pages[i])toc.push({title:item.title,target:pages[i].id,depth})
        }
      }catch{}
      await outline(item.items,depth+1)
    }
  }
  await outline(await doc.getOutline(),0)
  return {pages,toc,render,destroy:()=>doc.destroy()}
}
function textPages(html,name){
  const doc=document.createElement('div')
  doc.innerHTML=clean(html)
  const pages=[],toc=[]
  let p
  for(const el of doc.childNodes){
    if(!el.textContent.trim()&&!el.outerHTML)continue
    const h=/^H[1-6]$/.test(el.tagName)
    if(!p||h||p.html.replace(/<[^>]*>/g,'').length>1400){
      p=page(h?el.textContent:name+' · '+(pages.length+1));pages.push(p)
      if(h)toc.push({title:p.title,target:p.id,depth:Number(el.tagName[1])-1})
    }
    p.html+=el.outerHTML||esc(el.textContent)
  }
  return {pages,toc}
}
function plain(text){
  return text.replace(/\r/g,'').split(/\n+/).map(s=>'<p>'+esc(s)+'</p>').join('')
}
async function epub(bytes){
  const files=unzip(bytes),pages=[],toc=[]
  const parse=(path,type='application/xml')=>new DOMParser().parseFromString(fflate.strFromU8(files[path]),type)
  const resolve=(file,href)=>decodeURIComponent(new URL(href,'https://book.invalid/'+file).pathname.slice(1))
  const path=parse('META-INF/container.xml').querySelector('rootfile').getAttribute('full-path')
  const opf=parse(path)
  const items=[...opf.querySelectorAll('manifest item')]
  const chapters=new Map()
  const nav=items.find(n=>n.getAttribute('properties')?.split(' ').includes('nav'))
  const ncx=items.find(n=>n.getAttribute('media-type')==='application/x-dtbncx+xml')
  if(nav||ncx){
    const index=resolve(path,(nav||ncx).getAttribute('href'))
    for(const el of parse(index).querySelectorAll(nav?'nav a':'navPoint content')){
      const ref=el.getAttribute(nav?'href':'src')
      if(ref)chapters.set(resolve(index,ref),(nav?el:el.parentNode.querySelector('navLabel')).textContent.trim())
    }
  }
  for(const ref of opf.querySelectorAll('spine itemref')){
    const item=items.find(n=>n.id===ref.getAttribute('idref')||n.getAttribute('id')===ref.getAttribute('idref'))
    if(!item||item===nav)continue
    const file=resolve(path,item.getAttribute('href'))
    const body=parse(file).querySelector('body')
    if(!body)continue
    for(const img of body.querySelectorAll('img')){
      const target=resolve(file,img.getAttribute('src'))
      if(files[target])img.setAttribute('src',await readURL(new Blob([files[target]],{type:'image/'+target.split('.').pop().toLowerCase().replace(/^jpg$/,'jpeg')})))
    }
    const name=chapters.get(file)||body.querySelector('h1,h2')?.textContent||t('Раздел ','Section ')+(pages.length+1)
    const p=page(name,clean(body.innerHTML))
    pages.push(p);toc.push({title:name,target:p.id,depth:0})
  }
  return {pages,toc}
}
async function importFiles(files){
  const pages=[],toc=[],resources=[]
  for(const file of files){
    const ext=file.name.split('.').pop().toLowerCase(),name=file.name.replace(/\.[^.]+$/,'')
    let chunk
    if(ext==='pdf')chunk=await importPDF(file)
    else if(ext==='txt')chunk=textPages(plain(await file.text()),name)
    else if(ext==='epub')chunk=await epub(new Uint8Array(await file.arrayBuffer()))
    else if(ext==='docx'){
      if(!window.mammoth)await new Promise((ok,fail)=>{
        const s=document.createElement('script')
        s.onload=ok;s.onerror=fail;s.src='vendor/mammoth.browser.min.js';document.head.append(s)
      })
      const doc=await mammoth.convertToHtml({arrayBuffer:await file.arrayBuffer()},{externalFileAccess:false})
      chunk=textPages(doc.value,name)
    }else{
      const image=await readURL(file)
      if(!imageOK(image))throw Error(t('Формат не поддерживается','Unsupported format'))
      const img=new Image();img.src=image;await img.decode()
      pages.push({...page(name),image:await smallerMedia(image,uploadQuality,img),ratio:img.width/img.height})
      continue
    }
    if(chunk.render)resources.push(chunk)
    else await shrinkMedia(chunk)
    pages.push(...chunk.pages);toc.push(...chunk.toc)
  }
  if(!pages.length)throw Error(t('Нет доступных страниц','No readable pages'))
  return {pages,toc,resources}
}

// The URL stores public data only. Standard artwork and sample audio already live with the hosted reader.
const readerURL='https://galmizmaria-beep.github.io/book/player.html'
function portableLink(data,limit=10500){
  data=published(data)
  if(!data.pages.length)return ''
  const media=[foxData,bellData]
  // The player restores default design properties during validation.
  const design=Object.fromEntries(Object.entries(data.design).filter(([k,v])=>v!==base[k]))
  const json=JSON.stringify({...data,design},(k,v)=>{
    if(!['src','image','audio','paperImage','markerImage'].includes(k))return v
    const slot=media.indexOf(v)
    return slot<0?v:{asset:slot}
  })
  if(json.length>decodedBytes)return ''
  const raw=fflate.strToU8(json)
  if(raw.length>decodedBytes)return ''
  const buffer=fflate.deflateSync(raw,{level:9})
  if(buffer.length>limit)return ''
  const legacy=buffer.length<=10500&&raw.length<=1024*1024
  const prefix=legacy?'?v=7#v1.':'?v=7#v2.'
  return readerURL+prefix+btoa(fflate.strFromU8(buffer,true)).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'')
}
function decodeLink(hash){
  const max=hash.startsWith('#v1.')?14000:linkBytes*4/3
  if(hash.length>max+4||!/^#v[12]\.[a-zA-Z0-9_-]+$/.test(hash))throw Error('link')
  const bytes=fflate.strToU8(atob(hash.slice(4).replaceAll('-','+').replaceAll('_','/')),true)
  const raw=fflate.inflateSync(bytes,{out:new Uint8Array(decodedBytes+1)})
  if(raw.length>decodedBytes)throw Error('link')
  const json=fflate.strFromU8(raw)
  const data=JSON.parse(json,(k,v)=>{
    if(v&&typeof v==='object'&&Object.hasOwn(v,'asset')&&['src','image','audio','paperImage','markerImage'].includes(k)){if(!Number.isInteger(v.asset)||v.asset<0||v.asset>1)throw Error('asset');return [foxData,bellData][v.asset]}
    return v
  })
  const safe=validate({...data,version:1,gallery:[]},{published:true})
  const publishedBook=published(safe)
  if(!publishedBook.pages.length)throw Error('pages')
  return {...publishedBook,landscape:meadowData}
}
function frameCode(url,title,w,h){
  const src=new URL(url)
  if(src.protocol!=='https:'||src.username||src.password||![w,h].every(s=>/^[1-9]\d{0,3}%?$/.test(s)))throw Error('iframe')
  return `<iframe src="${esc(src.href)}" title="${esc(title)}" width="${w}" height="${h}" style="border:0" allow="fullscreen; autoplay" allowfullscreen></iframe>`
}
