const uid=()=>crypto.randomUUID()
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const base={paper:'#fff9e9',ink:'#352e24',accent:'#317449',note:'#438252',mark:'#ffe19b',font:'Georgia',size:19,leading:1.55,margin:10,effect:'flip',duration:500,background:''}
const page=(title,html='')=>({id:uid(),title,html,style:{},notes:[]})
function project(title,pages){
  return {version:1,title,pages,toc:[],gallery:[],spread:true,cover:false,design:{...base},lang:'ru'}
}
const audioOK=src=>typeof src==='string'&&/^data:audio\/(mpeg|mp4|wav|ogg|webm|aac|flac);base64,[a-z0-9+/]+=*$/i.test(src)
const imageOK=src=>typeof src==='string'&&/^data:image\/(jpeg|jpg|webp|png|gif);base64,[a-z0-9+/]+=*$/i.test(src)
const readURL=file=>new Promise((resolve,reject)=>{
  const r=new FileReader()
  r.onload=()=>resolve(r.result)
  r.onerror=()=>reject(r.error)
  r.readAsDataURL(file)
})
function clean(markup){
  const template=document.createElement('template')
  template.innerHTML=markup
  for(const el of [...template.content.querySelectorAll('*')]){
    if(!/^(P|DIV|H[1-6]|B|I|STRONG|EM|UL|OL|LI|A|IMG|BR|SPAN|BLOCKQUOTE|U)$/.test(el.tagName)){
      el.replaceWith(...el.childNodes)
      continue
    }
    const href=el.getAttribute('href'),src=el.getAttribute('src'),cls=el.className,align=el.style.textAlign||el.getAttribute('align')
    for(const a of [...el.attributes])el.removeAttribute(a.name)
    if(['left','center','right','justify'].includes(align))el.style.textAlign=align
    if(['chapter','story','initial'].includes(cls))el.className=cls
    if(el.tagName==='IMG'){
      if(imageOK(src))el.src=src
      else el.remove()
    }
    if(el.tagName==='A'&&/^https?:\/\//i.test(href)){
      el.href=href;el.target='_blank';el.rel='noopener noreferrer'
    }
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
function validate(b){
  if(b?.version!==1||!Array.isArray(b.pages)||!b.pages.length||!Array.isArray(b.toc)||!Array.isArray(b.gallery)||typeof b.title!=='string')throw Error(t('Неверный формат или версия проекта','Unsupported project format or version'))
  const check=(v)=>{if(!v)throw Error(t('Повреждённый проект','Damaged project'))}
  const ids=new Set()
  b.design={...base,...b.design}
  b.lang=b.lang==='en'?'en':'ru'
  for(const p of b.pages){
    check(typeof p.id==='string'&&/^[\w-]{1,100}$/.test(p.id)&&!ids.has(p.id)&&typeof p.title==='string'&&typeof p.html==='string'&&Array.isArray(p.notes))
    ids.add(p.id)
    p.style=p.style||{}
    p.html=clean(p.html)
    if(p.image)check(imageOK(p.image)&&Number.isFinite(p.ratio)&&p.ratio>0)
    if(p.runs)check(Array.isArray(p.runs)&&p.runs.every(r=>typeof r.str==='string'))
    for(const a of p.notes){
      check(typeof a.id==='string'&&/^[\w-]+$/.test(a.id)&&(!a.src||imageOK(a.src)))
      check(typeof a.text==='string'&&(!a.quote||typeof a.quote==='string'))
      if(a.audio)check(audioOK(a.audio)&&!a.src)
      if(a.markerPos)check([a.markerPos.x,a.markerPos.y].every(n=>Number.isFinite(n)&&n>=0&&n<=100))
      a.public=a.public===true
    }
  }
  b.gallery.forEach(src=>check(imageOK(src)))
  b.toc.forEach(c=>check(typeof c.title==='string'&&typeof c.target==='string'&&/^[\w-]+$/.test(c.target)))
  return b
}
function pack(b){
  const files={},refs=new Map()
  const json=JSON.stringify(b,(key,val)=>{
    if(!imageOK(val)&&!audioOK(val))return val
    if(!refs.has(val)){
      const path='media/'+refs.size+'.'+val.split(';')[0].split('/')[1]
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
  const pages=b.pages.filter(p=>!p.hidden).map(({id,title,html,style,image,ratio,runs,notes})=>({
    id,title,html:clean(html),style,image,ratio,runs,notes:notes.map((a,i)=>a.markerPos?a:{...a,markerPos:{x:Math.max(5,94-Math.floor(i/8)*11),y:7+(i%8)*12}}).filter(a=>a.public===true)
  }))
  const ids=new Set(pages.map(p=>p.id))
  return {title:b.title,lang:b.lang,cover:b.cover,spread:b.spread,design:b.design,pages,toc:b.toc.filter(c=>ids.has(c.target))}
}
function exportHTML(data,compact=false){
  if(!data.pages.length)throw Error(t('Нет видимых страниц','No visible pages'))
  const landscape=data.pages.some(p=>!(p.style.background??data.design.background))?meadowData:''
  const json=JSON.stringify({...data,landscape},null,compact?0:2).replaceAll('<','\\u003c')
  return '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+esc(data.title)+'</title><body><script>('+ (compact?readerMin:reader.toString())+')('+json+')</script></body>'
}
function download(data,name,type){
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([data],{type}))
  a.download=name.replace(/[\\/:*?"<>|]/g,'-')
  a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}
async function resizeImage(src){
  const img=new Image()
  img.src=src
  await img.decode()
  const canvas=document.createElement('canvas'),s=Math.min(1,1500/Math.max(img.width,img.height))
  canvas.width=img.width*s;canvas.height=img.height*s
  canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height)
  const result=canvas.toDataURL('image/webp',.84)
  return result.length<src.length?result:src
}
async function optimized(data){
  const out=structuredClone(data)
  for(const p of out.pages){
    if(p.image)p.image=await resizeImage(p.image)
    for(const a of p.notes)if(a.src)a.src=await resizeImage(a.src)
    const tmp=document.createElement('template')
    tmp.innerHTML=p.html
    for(const img of tmp.content.querySelectorAll('img'))img.src=await resizeImage(img.src)
    p.html=tmp.innerHTML
  }
  return exportHTML(out,true)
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
    p.image=canvas.toDataURL('image/jpeg',small?.7:.93)
    if(!small){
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
      pages.push({...page(name),image,ratio:img.width/img.height})
      continue
    }
    if(chunk.render)resources.push(chunk)
    pages.push(...chunk.pages);toc.push(...chunk.toc)
  }
  if(!pages.length)throw Error(t('Нет доступных страниц','No readable pages'))
  return {pages,toc,resources}
}

// The URL stores public data only. Standard artwork and sample audio already live with the hosted reader.
const readerURL='https://galmizmaria-beep.github.io/book/player.html'
function portableLink(data){
  const media=[foxData,bellData]
  const json=JSON.stringify(data,(k,v)=>{
    if(k!=='src'&&k!=='image'&&k!=='audio')return v
    const slot=media.indexOf(v)
    return slot<0?v:{asset:slot}
  })
  if(json.length>256000)return ''
  const buffer=fflate.deflateSync(fflate.strToU8(json),{level:6})
  if(buffer.length>10500)return ''
  return readerURL+'#v1.'+btoa(fflate.strFromU8(buffer,true)).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'')
}
function decodeLink(hash){
  if(!/^#v1\.[a-zA-Z0-9_-]{1,14000}$/.test(hash))throw Error('link')
  const bytes=fflate.strToU8(atob(hash.slice(4).replaceAll('-','+').replaceAll('_','/')),true)
  const json=fflate.strFromU8(fflate.inflateSync(bytes,{out:new Uint8Array(1024*1024)}))
  const data=JSON.parse(json,(k,v)=>{
    if(v&&typeof v==='object'&&Object.hasOwn(v,'asset')&&['src','image','audio'].includes(k))return [foxData,bellData][v.asset]
    return v
  })
  const safe=validate({...data,version:1,gallery:[]})
  const publishedBook=published(safe)
  if(!publishedBook.pages.length)throw Error('pages')
  return {...publishedBook,landscape:meadowData}
}
function frameCode(url,title,w,h){
  const src=new URL(url)
  if(src.protocol!=='https:'||src.username||src.password||![w,h].every(s=>/^[1-9]\d{0,3}%?$/.test(s)))throw Error('iframe')
  return `<iframe src="${esc(src.href)}" title="${esc(title)}" width="${w}" height="${h}" style="border:0" allow="fullscreen; autoplay" allowfullscreen></iframe>`
}
