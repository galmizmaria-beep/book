const test=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const {JSDOM}=require('jsdom')
const file=name=>fs.readFileSync(name,'utf8')
function setup(w){
  w.structuredClone=structuredClone
  w.TextDecoder=TextDecoder
  w.ResizeObserver=class{observe(){}}
  w.matchMedia=()=>({matches:false})
  w.HTMLDialogElement.prototype.showModal=function(){this.open=true}
  w.HTMLDialogElement.prototype.close=function(){this.open=false}
  w.HTMLElement.prototype.scrollIntoView=function(){}
}
const dom=new JSDOM(file('index.html'),{url:'http://localhost/',runScripts:'outside-only'})
const w=dom.window
setup(w)
Object.defineProperties(w.document.querySelector("#stage"),{clientWidth:{value:950},clientHeight:{value:580}})
const scripts=['vendor/lame.min.js','vendor/fflate.js','vendor/lucide.min.js','demo.js','reader-min.js','reader.js','formats.js','editor.js']
for(const s of scripts){
  const script=new w.Function(file(s))
  if(s.startsWith('vendor'))w.eval(file(s))
  else if(s==='demo.js'||s==='reader-min.js')script()
}
const evaluate=w.eval([file('reader.js'),file('formats.js'),file('editor.js'),'expr=>eval(expr)'].join('\n;\n'))
const $=s=>w.document.querySelector(s)
const click=(action,val='')=>{
  const selector='[data-action="'+action+'"]'+(val!==''?'[data-value="'+val+'"]':'')
  const el=$(selector)
  assert.ok(el,selector)
  el.click()
}
test('demo and all editor panels',()=>{
  assert.equal($('footer').textContent.trim(),'Все права защищены, принадлежат Гальмиз Марии Александровне.')
  assert.equal(w.document.querySelectorAll('.leaf').length,2)
  assert.equal($('mark').textContent,'маленький лисёнок')
  for(let n=0;n<8;n++){
    click('tab',String(n))
    assert.ok($('#panel h2').textContent)
  }
  click('next')
  assert.equal(evaluate('index'),2)
  click('back')
  assert.equal(evaluate('index'),1)
  click('single')
  assert.equal(w.document.querySelectorAll('.leaf').length,1)
  click('spread')
})
test('new collection, rich text, annotation, reorder and undo',async()=>{
  click('tab','0');click('new')
  $('#value').value='Моя книга';click('ok');await Promise.resolve()
  click('edit')
  $('#text').innerHTML='<p><b>Глава</b> первая</p>'
  click('ok');await Promise.resolve()
  assert.equal($('.copy b').textContent,'Глава')
  click('tab','5');click('note')
  $('#note').value='Private 002';click('ok');await Promise.resolve()
  assert.equal(evaluate('current().notes[0].public'),false)
  click('tab','2');click('blank');click('left')
  assert.equal(evaluate('b.pages[1].notes[0].text'),'Private 002')
  click('undo')
  assert.equal(evaluate('b.pages[0].notes[0].text'),'Private 002')
})
test('project ZIP round trip with media and private material',()=>{
  const proj=evaluate('demo()')
  const result=evaluate('(b)=>unpack(pack(b))')(proj)
  assert.equal(result.pages[0].image,proj.pages[0].image)
  assert.equal(result.toc[0].target,result.pages[1].id)
  assert.throws(()=>evaluate('unpack(new Uint8Array([0]))'))
})
test('student reader runs offline in both builds without editor-only data',()=>{
  const book=evaluate('demo()')
  book.pages[0].image='data:image/png;base64,SElEREVO';book.pages[0].hidden=true
  book.pages[0].title='Hidden 001'
  book.pages[1].notes.push({id:'123',text:'Private 002',public:false})
  book.title='</script><img src=x onerror=alert()>'
  for(const compact of [false,true]){
    const html=evaluate('(b,c)=>exportHTML(published(b),c)')(book,compact)
    assert.ok(!html.includes('Hidden 001')&&!html.includes('Private 002')&&!html.includes('SElEREVO'))
    const out=new JSDOM(html,{runScripts:'dangerously',beforeParse:setup})
    const doc=out.window.document
    assert.equal(doc.querySelector('footer'),null)
    assert.ok(doc.querySelector('.readerFoot nav'))
    assert.equal(doc.title,book.title)
    assert.equal(doc.querySelector('mark').textContent,'маленький лисёнок')
    doc.querySelector('.marker').click()
    assert.ok(doc.querySelector('#sidePanel').textContent.includes('Каким'))
    doc.querySelector('#close').click()
    doc.querySelector('#forward').click()
    assert.equal(doc.querySelector('#jump').value,'2')
    out.window.close()
  }
})
test('input cleanup and ranges',()=>{
  assert.deepEqual([...evaluate("ranges('3–5, 7, 9-10',10)")],[2,3,4,6,8,9])
  assert.throws(()=>evaluate("ranges('4-1',4)"))
  const text=evaluate('clean')('<p onclick="x()">ok<img src="https://invalid"><a href="javascript:bad">link</a></p>')
  assert.equal(text,'<p>ok<a>link</a></p>')
})
test('HTTPS embed and local overrides',async()=>{
  click('gen')
  await $('[data-action=lighten]').onclick()
  $('#url').value='http://example.org/book'
  $('#url').oninput()
  assert.equal($('#code').value,'')
  $('#url').value='https://example.org/book'
  $('#url').oninput()
  assert.equal($('#code').value,'')
  w.fetch=async()=>new Response(null,{status:404})
  await $('[data-action=verify]').onclick()
  assert.match($('#codeInfo').textContent,/404/)
  assert.equal($('#code').value,'')
  assert.ok($('[data-action=copy]').disabled)
  assert.ok($('#manual').hidden)
  w.fetch=async()=>new Response('<html><title>Ordinary website</title></html>',{headers:{'Content-Type':'text/html'}})
  await $('[data-action=verify]').onclick()
  assert.equal($('#code').value,'')
  assert.ok($('[data-action=copy]').disabled)
  w.fetch=async()=>new Response('<meta name="book-workshop" content="1">',{headers:{'Content-Type':'text/html'}})
  await $('[data-action=verify]').onclick()
  assert.ok($('#code').value.startsWith('<iframe src="https://example.org/book"'))
  $('#url').value='https://example.org/new'
  $('#url').oninput()
  assert.equal($('#code').value,'')
  w.fetch=async()=>{throw new TypeError('CORS')}
  await $('[data-action=verify]').onclick()
  assert.ok(!$('#manual').hidden&&$('[data-action=copy]').disabled)
  $('#confirmed').click()
  assert.match($('#code').value,/example.org\/new/)
  delete w.fetch
  click('close');click('tab','3')
  $('#scope').value='current'
  $('#scope').dispatchEvent(new w.Event('change',{bubbles:true}))
  click('palette','2')
  assert.notEqual(evaluate('current().style.ink'),evaluate('b.design.ink'))
  click('reset')
  assert.equal(evaluate('current().style.ink'),undefined)
})
test('EPUB spine, navigation titles and chapter text',async()=>{
  const b=await evaluate(`(async()=>{
    const parts={
      'META-INF/container.xml':'<container><rootfile full-path="OEBPS/book.opf"/></container>',
      'OEBPS/book.opf':'<package><manifest><item id="a" href="page.xhtml"/><item id="nav" href="nav.xhtml" properties="nav"/></manifest><spine><itemref idref="a"/></spine></package>',
      'OEBPS/nav.xhtml':'<html><body><nav><a href="page.xhtml">Сказка</a></nav></body></html>',
      'OEBPS/page.xhtml':'<html xmlns="http://www.w3.org/1999/xhtml"><body><p>Однажды</p></body></html>'
    }
    return epub(fflate.zipSync(Object.fromEntries(Object.entries(parts).map(([k,v])=>[k,fflate.strToU8(v)]))))
  })()`)
  assert.equal(b.pages[0].title,'Сказка')
  assert.equal(b.pages[0].html,'<p>Однажды</p>')
  assert.equal(b.toc[0].target,b.pages[0].id)
})
test('real DOCX converter, headings and inline formatting',async()=>{
  w.eval(file('vendor/mammoth.browser.min.js'))
  const b=await evaluate(`(async()=>{
    const doc='<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:pPr><w:pStyle w:val="Heading1"/></w:pPr><w:r><w:t>Оглавление</w:t></w:r></w:p><w:p><w:r><w:rPr><w:b/></w:rPr><w:t>Слово</w:t></w:r></w:p></w:body></w:document>'
    const styles='<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="heading 1"/></w:style></w:styles>'
    const bytes=fflate.zipSync({'word/document.xml':fflate.strToU8(doc),'word/styles.xml':fflate.strToU8(styles)})
    return importFiles([{name:'book.docx',arrayBuffer:()=>bytes.buffer}])
  })()`)
  assert.match(b.pages[0].html,/<strong>Слово<\/strong>/)
  assert.equal(b.toc[0].title,'Оглавление')
})
test('all classic scripts load together and can switch languages',()=>{
  const html=file('index.html').replace(/<script.*?<\/script>/g,'')
  const browserDOM=new JSDOM(html,{url:'http://localhost/',runScripts:'dangerously',beforeParse:setup})
  const doc=browserDOM.window.document
  for(const s of scripts){
    const tag=doc.createElement('script')
    tag.textContent=file(s)
    doc.body.append(tag)
  }
  doc.querySelector('[data-action="en"]').click()
  assert.equal(doc.querySelector('#panel h2').textContent,'Book')
  assert.equal(doc.querySelector('.story').textContent,'Лесная тропа')
  browserDOM.window.close()
})
test('PDF preview, outline, full render and text layer',async()=>{
  const canvas=require('@napi-rs/canvas')
  Object.assign(global,{DOMMatrix:canvas.DOMMatrix,ImageData:canvas.ImageData,Path2D:canvas.Path2D})
  const pdf=await import('../vendor/pdf.min.mjs')
  pdf.GlobalWorkerOptions.workerSrc=require('node:url').pathToFileURL(process.cwd()+'/vendor/pdf.worker.min.mjs').href
  const stream='BT /F1 14 Tf 10 150 Td (Fox) Tj ET'
  const objects=[
    '<< /Type /Catalog /Pages 2 0 R /Outlines 6 0 R >>',
    '<< /Type /Pages /Count 1 /Kids [3 0 R] >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 120 180] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
    '<< /Type /Outlines /First 7 0 R /Last 7 0 R /Count 1 >>',
    '<< /Title (A chapter) /Parent 6 0 R /Dest [3 0 R /Fit] >>'
  ]
  let input='%PDF-1.4\n',table='xref\n0 8\n0000000000 65535 f \n'
  objects.forEach((v,i)=>{
    table+=String(input.length).padStart(10,'0')+' 00000 n \n'
    input+=(i+1)+' 0 obj\n'+v+'\nendobj\n'
  })
  input+=table+'trailer\n<< /Size 8 /Root 1 0 R >>\nstartxref\n'+input.length+'\n%%EOF'
  const doc=await pdf.getDocument({data:new TextEncoder().encode(input),standardFontDataUrl:process.cwd()+'/vendor/standard_fonts/',isEvalSupported:false}).promise
  const result=await evaluate('pdfPages')(pdf,doc,()=>canvas.createCanvas(1,1))
  const p=result.pages[0],thumb=p.image
  assert.equal(result.toc[0].title,'A chapter')
  assert.equal(result.toc[0].target,p.id)
  await result.render(0,false)
  assert.ok(p.image.length>thumb.length)
  assert.equal(p.runs[0].str,'Fox')
  await result.destroy()
})
test('inline author editing saves or cancels and can be undone',()=>{
  evaluate('replaceProject(demo());go(1)')
  click('quickEdit')
  $('#inlineText').innerHTML='<p>Редактирование на листе</p>'
  click('inlineSave')
  assert.equal($('.copy').textContent,'Редактирование на листе')
  click('quickEdit')
  $('#inlineText').textContent='Отменить'
  click('inlineCancel')
  assert.equal($('.copy').textContent,'Редактирование на листе')
  click('undo')
  assert.ok($('.copy h1'))
})
test('new Genially code opens public snapshot, without providing a URL',async()=>{
  evaluate("current().notes.push({id:'priv',text:'private caption',public:false,audio:bellData});current().style.ink='#184082'")
  click('gen')
  assert.equal($('#code').value,'')
  assert.ok($('[data-action=copy]').disabled)
  assert.equal($('[data-action=lighten]').textContent,'Облегчить код')
  const ready=$('[data-action=lighten]').onclick()
  assert.ok($('[data-action=copy]').disabled)
  await ready
  const code=$('#code').value
  let copied
  w.navigator.clipboard={writeText:async text=>{copied=text}}
  click('copy')
  await Promise.resolve()
  assert.equal(copied,code)
  $('#width').value='broken'
  $('#width').oninput()
  assert.ok($('[data-action=copy]').disabled)
  $('#width').value='95%'
  $('#width').oninput()
  assert.match($('#code').value,/width="95%"/)
  assert.ok(code.startsWith('<iframe src="https://galmizmaria-beep.github.io/book/player.html?v=7#v1.'))
  assert.ok(!$('#modal [data-action=copy]').disabled)
  const hash=new URL($('#link').href).hash
  const p=evaluate('decodeLink')(hash)
  assert.equal(p.pages[1].style.ink,'#184082')
  assert.ok(p.landscape.startsWith('data:image/jpeg;base64,'))
  assert.equal(p.pages[1].notes.length,1)
  assert.ok(p.pages[2].notes[0].audio.startsWith('data:audio/wav;'))
  assert.equal(p.pages[3].notes[0].src,p.pages[0].image)
  const readerDOM=new JSDOM(file('player.html'),{url:$('#link').href,runScripts:'dangerously',beforeParse:setup})
  const d=readerDOM.window.document
  for(const name of ['vendor/fflate.js','demo.js','reader-min.js','formats.js','reader.js','player.js']){
    const tag=d.createElement('script')
    tag.textContent=file(name);d.body.append(tag)
  }
  assert.equal(d.querySelector('footer'),null)
  assert.ok(d.querySelector('#stage').style.backgroundImage.includes('data:image/jpeg'))
  d.querySelector('#forward').click()
  assert.equal(d.querySelector('.leaf').style.getPropertyValue('--ink'),'#184082')
  readerDOM.window.close()
  click('close')
})
test('audio archives retain original bytes, public filter excludes private audio',()=>{
  const proj=evaluate('demo()')
  proj.pages[3].notes.push({id:'secret',audio:'data:audio/mpeg;base64,Zm9vYmFy',public:false,text:'private'})
  const result=evaluate('(b)=>unpack(pack(b))')(proj)
  assert.equal(result.pages[2].notes[0].audio,proj.pages[2].notes[0].audio)
  assert.equal(result.pages[3].notes[1].audio,proj.pages[3].notes[1].audio)
  assert.ok(!evaluate('(b)=>exportHTML(published(b))')(result).includes('data:audio/mpeg;base64,Zm9vYmFy'))
})
function student(){
  const data=evaluate('published(demo())')
  data.design.background='#abcdab'
  data.pages[1].style={paper:'#ece2d3',size:24,accent:'#4a357a',effect:'flip',duration:730}
  const out=new JSDOM(evaluate('exportHTML')(data,true),{url:'https://example.org/read',runScripts:'dangerously',beforeParse(win){
    setup(win)
    win.HTMLMediaElement.prototype.play=()=>Promise.resolve()
  }})
  return out
}
test('media, contents, style overrides and learner text on a separate copy',()=>{
  const out=student(),d=out.window.document,q=s=>d.querySelector(s)
  assert.equal(q('#stage').style.backgroundImage,'none')
  q('#contents').click()
  assert.equal(d.querySelectorAll('.chapterRow').length,7)
  q('.chapterRow').click()
  assert.equal(q('.leaf').style.getPropertyValue('--paper'),'#ece2d3')
  assert.equal(q('.copy').style.getPropertyValue('--text-size'),'6cqw')
  assert.equal(d.documentElement.style.getPropertyValue('--accent'),'#4a357a')
  q('#editMode').click()
  q('.copy').innerHTML='<p>Ученик</p>';q('.copy').oninput()
  q('#editMode').click()
  q('#forward').click()
  q('[data-kind=audio]').click()
  assert.ok(q('audio').controls&&q('audio').src.startsWith('data:audio/wav;'))
  q('#close').click()
  q('#forward').click()
  q('[data-kind=photo]').click()
  assert.ok(q('#sidePanel img').src.startsWith('data:image/jpeg'))
  q('#close').click()
  q('#back').click();q('#back').click()
  assert.equal(q('.copy').textContent,'Ученик')
  assert.ok(evaluate('demo().pages[1].html').includes('Лесная тропа'))
  out.window.close()
})
test('drawing, erase, undo and both pages of notebook',()=>{
  const out=student(),d=out.window.document,q=s=>d.querySelector(s)
  q('#pencil').click()
  const draw=svg=>{
    svg.getBoundingClientRect=()=>({left:0,top:0,width:400,height:600})
    const e={pointerId:1,button:0,clientX:25,clientY:45,preventDefault(){},stopPropagation(){}}
    svg.onpointerdown(e)
    svg.onpointermove({...e,clientX:37,clientY:50})
    svg.onpointerup()
  }
  draw(q('.drawing'))
  assert.ok(q('polyline'))
  q('#forward').click();assert.ok(!q('polyline'))
  q('#back').click();assert.ok(q('polyline'))
  q('#pageErase').click();draw(q('.drawing'));assert.ok(!q('polyline'))
  q('#pageUndo').click();assert.ok(q('polyline'))
  q('#notebook').click()
  q('textarea').value='строки';q('textarea').oninput()
  q('#squared').click();assert.equal(q('textarea').value,'')
  q('textarea').value='клетки';q('textarea').oninput()
  q('#ruled').click();assert.equal(q('textarea').value,'строки')
  q('#squared').click();assert.equal(q('textarea').value,'клетки')
  q('#sketch').click();q('#padBar [data-ink]').click();draw(q('#sidePanel .drawing'))
  assert.ok(q('#sidePanel polyline'))
  out.window.close()
})
test('a single turning sheet with two faces, correct spine and reverse direction',()=>{
  const stage=$('#stage')
  const calls=[]
  w.HTMLElement.prototype.animate=function(frames,timing){calls.push([frames,timing]);return {}}
  evaluate('replaceProject(demo())')
  click('next')
  assert.equal(stage.querySelectorAll('.sheet').length,1)
  assert.equal($('.sheet').style.transformOrigin,'left center')
  assert.ok($('.recto').textContent.includes('Лесная тропа'))
  assert.ok($('.verso').textContent.includes('На развилке'))
  assert.equal(calls[0][0][2].transform,'rotateY(-180deg)')
  click('back')
  assert.equal($('.sheet').style.transformOrigin,'right center')
  assert.equal(calls[2][0][2].transform,'rotateY(180deg)')
  w.matchMedia=()=>({matches:true})
  click('next');assert.ok(!$('.sheet'))
  w.matchMedia=()=>({matches:false})
  delete w.HTMLElement.prototype.animate
})
test('pointer and keyboard placement of all three marker types, undo, project and public copies',()=>{
  evaluate('replaceProject(demo());go(1)')
  const cases=[['note',1],['audio',2],['photo',3]]
  for(const [kind,i] of cases){
    evaluate('go('+i+')')
    const pin=$('.spread [data-kind='+kind+']')
    assert.ok(pin.classList.contains('movable'))
    const leaf=pin.closest('.leaf')
    leaf.getBoundingClientRect=()=>({left:100,top:50,width:400,height:600})
    pin.getBoundingClientRect=()=>({left:460,top:76,width:32,height:32})
    const start={pointerId:7,clientX:476,clientY:92,button:0,preventDefault(){}}
    const end={...start,clientX:200,clientY:410}
    pin.onpointerdown(start);pin.onpointermove(end)
    assert.equal(pin.style.getPropertyValue('--pin-x'),'25%')
    pin.onpointercancel()
    assert.equal(pin.style.getPropertyValue('--pin-x'),'94%')
    pin.onpointerdown(start);pin.onpointermove(end);pin.onpointerup(end)
    assert.equal(evaluate('current().notes[0].markerPos.y'),60)
    assert.equal($('#modal').open,false)
    const next=$('.spread [data-kind='+kind+']')
    next.dispatchEvent(new w.KeyboardEvent('keydown',{key:'ArrowRight',bubbles:true}))
    assert.equal(evaluate('current().notes[0].markerPos.x'),26)
    click('undo')
    assert.equal(evaluate('current().notes[0].markerPos.x'),25)
  }
  const saved=evaluate('unpack(pack(b))')
  const shared=evaluate('decodeLink(new URL(portableLink(published(b))).hash)')
  for(const [,i] of cases){
    for(const book of [saved,shared]){
      assert.equal(book.pages[i].notes[0].markerPos.x,25)
      assert.equal(book.pages[i].notes[0].markerPos.y,60)
    }
  }
  const html=evaluate('exportHTML(published(b),true)')
  const out=new JSDOM(html,{runScripts:'dangerously',beforeParse:setup})
  const doc=out.window.document
  for(const [kind] of cases){
    doc.querySelector('#forward').click()
    const pin=doc.querySelector('[data-kind='+kind+']')
    assert.equal(pin.style.getPropertyValue('--pin-x'),'25%')
    assert.equal(pin.style.getPropertyValue('--pin-y'),'60%')
    assert.equal(pin.classList.contains('movable'),false)
  }
  out.window.close()
})
test('materials appear only beside the book, keep the page, and never open a browser dialog',()=>{
  const out=student(),d=out.window.document,q=s=>d.querySelector(s)
  for(const fn of ['open','confirm','prompt','alert'])out.window[fn]=()=>assert.fail(fn)
  assert.ok(!q('dialog,header,a[href*="github"]'))
  assert.ok(!d.body.innerHTML.includes('github.io'))
  assert.ok(q('#sidePanel').hidden)
  assert.equal(q('#reading').nextElementSibling,q('#sidePanel'))
  assert.equal(q('#stage').parentElement,q('#reading'))
  assert.ok(!q('#stage #tools'))
  q('#forward').click()
  q('[data-kind=note]').click()
  assert.ok(q('#sidePanel.note:not([hidden])'))
  q('#notebook').click()
  const draft=q('#sidePanel textarea')
  draft.value='Пометки на полях';draft.oninput()
  q('#forward').click()
  assert.equal(q('#sidePanel textarea').value,draft.value)
  q('[data-kind=audio]').click()
  assert.ok(q('#sidePanel audio'))
  q('#forward').click()
  q('[data-kind=photo]').click()
  assert.ok(!q('audio'))
  assert.ok(q('#sidePanel img'))
  assert.ok(!q('#stage .padPaper,#stage figure,#stage audio'))
  q('#notebook').click()
  assert.equal(q('#sidePanel textarea').value,draft.value)
  assert.equal(q('#jump').value,'4')
  q('#close').click()
  assert.ok(q('#sidePanel').hidden)
  q('#editMode').click()
  q('#tools button:last-child').click()
  assert.ok(q('#sidePanel.undo'))
  q('#sidePanel .apply').click()
  assert.ok(q('#sidePanel').hidden)
  out.window.close()
})
test('a private marker does not move nearby public markers after export',()=>{
  const data=evaluate('demo()')
  data.pages[1].notes.unshift({id:'priv',text:'private',public:false})
  const output=evaluate('published')(data)
  assert.equal(output.pages[1].notes.length,1)
  assert.equal(output.pages[1].notes[0].markerPos.y,19)
  data.pages[1].notes[0].markerPos={x:NaN,y:77}
  assert.throws(()=>evaluate('validate')(data))
})

test('changing a hosted URL discards pending verification',async()=>{
  click('gen')
  await $('[data-action=lighten]').onclick()
  $('#url').value='https://example.org/first'
  $('#url').oninput()
  let finish
  w.fetch=()=>new Promise(resolve=>finish=resolve)
  const pending=$('[data-action=verify]').onclick()
  $('#url').value='https://example.org/second'
  $('#url').oninput()
  finish(new Response(null,{headers:{'Content-Type':'text/html'}}))
  await pending
  assert.ok($('[data-action=copy]').disabled)
  assert.equal($('#code').value,'')
  delete w.fetch
  click('close')
})

test('large public book never suggests or copies a nonexistent hosted URL',async()=>{
  const tooLarge=require('node:crypto').randomBytes(195000).toString('base64')
  evaluate("text=>replaceProject(project('Big',[page('Page',text)]))")(tooLarge)
  click('gen')
  await $('[data-action=lighten]').onclick()
  assert.ok($('#hosting').open)
  assert.match($('#genTitle').textContent,/страница 1/)
  assert.ok(!$('[data-action=compress]').disabled)
  assert.equal($('#url').value,'')
  assert.equal($('#code').value,'')
  assert.ok($('#link').hidden)
  assert.ok($('[data-action=copy]').disabled)
  click('close')
})

test('real WebP compression covers image pages, repeated pictures, gallery and inline HTML',async()=>{
  const canvas=require('@napi-rs/canvas')
  const create=w.document.createElement.bind(w.document),Image=w.Image
  w.Image=canvas.Image
  w.document.createElement=(name,...args)=>name==='canvas'?canvas.createCanvas(1,1):create(name,...args)
  try{
    const src='data:image/png;base64,'+canvas.createCanvas(2400,1600).toBuffer('image/png').toString('base64')
    const book=evaluate('project("Media",[page("Page")])')
    const p=book.pages[0]
    p.image=src;p.ratio=1.5
    p.html='<img src="'+src+'">'
    p.notes.push({id:'pic',text:'Picture',src,public:true})
    book.gallery.push(src)
    delete book.mediaVersion
    const result=await evaluate('book=>openProject(pack(book))')(book)
    const webp=result.pages[0].image
    assert.match(webp,/^data:image\/webp;/)
    assert.ok(webp.length<src.length)
    assert.equal(result.gallery[0],webp)
    assert.equal(result.pages[0].notes[0].src,webp)
    assert.ok(result.pages[0].html.includes(webp))
    const image=await canvas.loadImage(webp)
    assert.equal(image.width,1660)
    const reopened=await evaluate('book=>openProject(pack(book))')(result)
    assert.equal(reopened.gallery[0],webp)
    const file=new w.File([Buffer.from(src.split(',')[1],'base64')],'test.png',{type:'image/png'})
    const imported=await evaluate('importFiles')([file])
    assert.equal(imported.pages[0].image,webp)
    assert.equal(imported.pages[0].ratio,1.5)
    await evaluate('loadAsset')($('#picture'),file)
    assert.equal($('#modal img').src,webp)
    assert.match($('#modal .hint').textContent,/→/)
    click('close')
  }finally{
    w.Image=Image
    w.document.createElement=create
  }
})

test('audio compression encodes MP3, keeps smaller originals and never mutates the project on export',async()=>{
  const wav=Buffer.from(w.bellData.split(',')[1],'base64')
  wav.writeUInt32LE(32036,4)
  wav.writeUInt32LE(32000,40)
  const raw='data:audio/wav;base64,'+wav.subarray(0,32044).toString('base64')
  assert.equal(await evaluate('smallerMedia')(raw),raw)
  w.OfflineAudioContext=class{
    constructor(channels,length,rate){this.rate=rate}
    async decodeAudioData(bytes){
      const samples=new Int16Array(bytes,44)
      const pcm=Float32Array.from({length:this.rate},(_,i)=>samples[Math.floor(i*16000/this.rate)]/32768)
      return {duration:1,length:pcm.length,numberOfChannels:1,getChannelData:()=>pcm}
    }
  }
  try{
    const encoded=await evaluate('smallerMedia')(raw)
    assert.match(encoded,/^data:audio\/mpeg;base64,/)
    assert.ok(encoded.length<raw.length/3)
    const file=new w.File([wav.subarray(0,32044)],'clip.wav',{type:'audio/wav'})
    await evaluate('loadAsset')($('#audioFile'),file)
    assert.equal($('#modal audio').src,encoded)
    assert.match($('#modal .hint').textContent,/→/)
    click('close')
    const bytes=Buffer.from(encoded.split(',')[1],'base64')
    assert.equal(bytes[0],255)
    assert.equal(bytes[1]&224,224)
    const small='data:audio/mpeg;base64,Zm9v'
    assert.equal(await evaluate('smallerMedia')(small),small)
    const book=evaluate('project("Sound",[page("Page")])')
    book.pages[0].notes.push({audio:raw,id:'song',public:true,text:'Audio'})
    const data=evaluate('published')(book)
    assert.equal(evaluate('portableLink')(data),'')
    const result=await evaluate('prepareGenially')(data)
    const opened=evaluate('decodeLink')(new URL(result.url).hash)
    assert.match(opened.pages[0].notes[0].audio,/^data:audio\/mpeg;/)
    assert.equal(data.pages[0].notes[0].audio,raw)
  }finally{delete w.OfflineAudioContext}
})

test('PDF pages are resized for the embed, with text, public notes and original project intact',async()=>{
  const canvas=require('@napi-rs/canvas')
  const create=w.document.createElement.bind(w.document),Image=w.Image
  w.Image=canvas.Image
  w.document.createElement=(name,...args)=>name==='canvas'?canvas.createCanvas(1,1):create(name,...args)
  try{
    const c=canvas.createCanvas(1150,1660),ctx=c.getContext('2d')
    ctx.fillStyle='white';ctx.fillRect(0,0,c.width,c.height)
    ctx.font='34px Arial';ctx.fillStyle='black'
    const runs=[]
    for(let i=0;i<24;i++){
      const str='Page one — '+i+' '+require('node:crypto').randomBytes(12).toString('hex')
      ctx.fillText(str,30,66+i*59)
      runs.push({str,x:2.61372,y:i*3.55,width:75,size:3.1})
    }
    const original=c.toDataURL('image/jpeg',.9)
    const page=evaluate("page('PDF')")
    Object.assign(page,{image:original,ratio:c.width/c.height,runs})
    page.notes=[{id:'one',public:true,text:'Visible',markerPos:{x:50,y:60}},{id:'private',public:false,text:'Hidden'}]
    const book=evaluate("p=>published(project('PDF',[p]))")(page)
    assert.equal(evaluate('portableLink')(book),'')
    const result=await evaluate('prepareGenially')(book)
    assert.equal(result.parts.length,1)
    const url=new URL(result.url)
    assert.match(url.hash,/^#v2\./)
    const opened=evaluate('decodeLink')(url.hash)
    const p=opened.pages[0]
    const player=new JSDOM(file('player.html'),{url:url.href,runScripts:'dangerously',beforeParse:setup})
    const doc=player.window.document
    for(const script of [...doc.querySelectorAll('script[src]')]){
      const tag=doc.createElement('script')
      tag.textContent=file(script.getAttribute('src').split('?')[0])
      doc.body.append(tag)
    }
    assert.equal(doc.querySelector('footer'),null)
    assert.equal(doc.querySelector('.pageImage').src,p.image)
    assert.equal(doc.querySelector('.pdfText span').textContent,runs[0].str)
    player.window.close()
    assert.equal(p.runs.length,runs.length)
    assert.equal(p.runs[0].str,runs[0].str)
    assert.equal(p.runs[0].x,2.61)
    assert.equal(p.notes.length,1)
    assert.equal(p.notes[0].markerPos.y,60)
    assert.ok(p.image.length<original.length)
    assert.equal((await canvas.loadImage(p.image)).height,1024)
    assert.equal(page.image,original)
    assert.equal(page.runs[0].x,2.61372)
    assert.throws(()=>evaluate('decodeLink')('#v2.'+'a'.repeat(240001)))
    assert.throws(()=>evaluate('decodeLink')('#v1.'+'a'.repeat(14001)))
  }finally{w.Image=Image;w.document.createElement=create}
})

test('automatic page ranges use actual payload size and copy each part separately',async()=>{
  const pages=Array.from({length:5},(_,i)=>{
    const p=evaluate('page')('P'+i)
    p.image='data:image/webp;base64,'+require('node:crypto').randomBytes(70000).toString('base64')
    p.ratio=.7;p.runs=[]
    return p
  })
  const book=evaluate("pages=>project('Split',pages)")(pages)
  book.toc=pages.map(p=>({title:p.title,target:p.id,depth:0}))
  book.pages.splice(1,0,{...evaluate("page('Hidden')"),hidden:true})
  evaluate('replaceProject')(book)
  click('gen')
  await $('[data-action=lighten]').onclick()
  assert.equal($('#part').options.length,3)
  assert.ok(!$('#partBox').hidden)
  const ids=[]
  for(let i=0;i<3;i++){
    $('#part').selectedIndex=i;$('#part').onchange()
    const frame=w.document.createElement('template')
    frame.innerHTML=$('#code').value
    const url=new URL(frame.content.querySelector('iframe').src)
    assert.ok(url.hash.length<=240004)
    const part=evaluate('decodeLink')(url.hash)
    assert.equal(part.pages.length,i===2?1:2)
    assert.equal(part.toc.length,part.pages.length)
    ids.push(...part.pages.map(p=>p.id))
    assert.ok(!$('[data-action=copy]').disabled)
  }
  assert.deepEqual(ids,book.pages.filter(p=>!p.hidden).map(p=>p.id))
  $('#perCode').value='1'
  $('#perCode').onchange()
  assert.equal($('#code').value,'')
  await $('[data-action=lighten]').onclick()
  assert.equal($('#part').options.length,5)
  click('close')
})
