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
const scripts=['vendor/fflate.js','vendor/lucide.min.js','demo.js','reader.js','formats.js','editor.js']
for(const s of scripts){
  const script=new w.Function(file(s)+(s==='demo.js'?';window.foxData=foxData;window.readerMin=readerMin':''))
  if(s.startsWith('vendor'))w.eval(file(s))
  else if(s==='demo.js')script()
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
  book.pages[0].hidden=true
  book.pages[0].title='Hidden 001'
  book.pages[1].notes.push({id:'123',text:'Private 002',public:false})
  book.title='</script><img src=x onerror=alert()>'
  for(const compact of [false,true]){
    const html=evaluate('(b,c)=>exportHTML(published(b),c)')(book,compact)
    assert.ok(!html.includes('Hidden 001')&&!html.includes('Private 002')&&!html.includes('data:image/'))
    const out=new JSDOM(html,{runScripts:'dangerously',beforeParse:setup})
    const doc=out.window.document
    assert.equal(doc.title,book.title)
    assert.equal(doc.querySelector('mark').textContent,'маленький лисёнок')
    doc.querySelector('.marker').click()
    assert.ok(doc.querySelector('dialog').textContent.includes('Каким'))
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
test('HTTPS embed and local overrides',()=>{
  click('gen')
  $('#url').value='http://example.org/book'
  $('#url').oninput()
  assert.equal($('#code').value,'')
  $('#url').value='https://example.org/book'
  $('#url').oninput()
  assert.ok($('#code').value.startsWith('<iframe src="https://example.org/book"'))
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
