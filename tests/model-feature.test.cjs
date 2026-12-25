const test=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const {join}=require('node:path')
const {JSDOM}=require('jsdom')
const file=name=>fs.readFileSync(join(__dirname,'..',name),'utf8')
const dom=new JSDOM('<!doctype html><body></body>',{url:'https://example.org/',runScripts:'outside-only'})
const w=dom.window
w.structuredClone=structuredClone
w.eval(file('vendor/fflate.js'));w.eval(file('demo.js'));w.eval(file('reader-min.js'))
const evaluate=w.eval('const t=(ru,en)=>ru;function reader(){}\n'+file('formats.js')+'\n;expr=>eval(expr)')
const call=(name,...args)=>evaluate(name)(...args)
const serial=v=>JSON.parse(JSON.stringify(v))
const quizzes=[
 {type:'single',question:'Выберите ответ',options:['a','b'],correct:[0]},
 {type:'multiple',question:'Выберите ответы',options:['a','b','c'],correct:[0,2]},
 {type:'text',question:'Введите слово',answers:['слово','ответ']},
 {type:'cloze',question:'Вставьте буквы',prompts:['л...с','д...м'],answers:['е|ё','о']},
 {type:'match',question:'Соотнесите',pairs:[{left:'А',right:'1'},{left:'Б',right:'2'}]},
 {type:'group',question:'Распределите',pairs:[{left:'А',right:'1'},{left:'Б',right:'1'},{left:'В',right:'2'}]},
 {type:'order',question:'Упорядочите',items:['первый','второй']},
 {type:'highlight',question:'Выделите фрагменты',segments:['А','Б'],correct:[1]},
 {type:'correction',question:'Исправьте ошибку',answers:['исправлено']},
 {type:'listening',question:'Что прозвучало?',answers:['колокольчик']},
 {type:'open',question:'Обоснуйте ответ',explanation:'Пример ответа'}
]
function book(){
 const b=evaluate("project('Новая книга',[page('Первая'),page('Вторая'),page('Скрытая')])")
 b.intro={enabled:true,title:'Открываем!',description:'Привет',image:w.foxData,button:'Читать'}
 b.design.paperImage=w.foxData;b.pages[0].style={pageRatio:1.25,paperImage:w.foxData}
 b.pages[0].blocks=[{id:'one',type:'text',text:'Отдельный блок',src:'',x:10,y:15,w:40,h:30},{id:'two',type:'image',src:w.foxData,x:50,y:10,w:40,h:50,text:''}]
 b.pages[0].notes=quizzes.map((quiz,i)=>({id:'quiz'+i,text:'Проверка',public:true,quiz:serial(quiz),markerSize:40,markerColor:'#123456',markerImage:w.foxData,...(quiz.type==='listening'?{audio:w.bellData,volume:.5,loop:true,autoplay:false}:{})}))
 b.pages[0].notes.push({id:'secret',text:'Private note UNPUBLISHED',public:false,quiz:{type:'open',question:'Private quiz UNPUBLISHED',explanation:'UNPUBLISHED'}})
 b.pages[2].html='Hidden content UNPUBLISHED';b.pages[2].hidden=true
 b.toc=b.pages.map(p=>({title:p.title,target:p.id,depth:0}))
 return b
}
test('all new project fields survive ZIP; published and portable data exclude private content',()=>{
 const b=book(),out=call('unpack',call('pack',b));assert.equal(out.intro.image,w.foxData)
 assert.equal(out.pages[0].style.paperImage,w.foxData);assert.equal(out.pages[0].style.pageRatio,1.25)
 assert.equal(out.pages[0].blocks[1].src,w.foxData);assert.equal(out.pages[0].notes.length,12)
 assert.equal(out.pages[0].notes[9].volume,.5);assert.equal(out.pages[0].notes[9].loop,true);assert.equal(out.pages[0].notes[9].audio,w.bellData)
 assert.equal(out.pages[0].notes[0].markerImage,w.foxData);assert.equal(out.pages[0].notes[0].markerSize,40)
 assert.deepEqual(serial(out.pages[0].notes.slice(0,11).map(n=>n.quiz.type)),quizzes.map(q=>q.type))
 const pub=call('published',out);assert.equal(pub.pages.length,2);assert.equal(pub.pages[0].notes.length,11);assert.equal(pub.toc.length,2)
 const html=call('exportHTML',b,false);assert.ok(html.includes('<meta name="book-workshop" content="1">'));assert.ok(!html.includes('UNPUBLISHED'));assert.ok(html.includes('Отдельный блок'))
 const url=call('portableLink',b,180000);assert.ok(url);const link=call('decodeLink',new URL(url).hash)
 assert.equal(link.pages.length,2);assert.equal(link.pages[0].notes.length,11);assert.equal(link.pages[0].blocks[1].src,w.foxData);assert.equal(link.intro.image,w.foxData)
 assert.equal(link.pages[0].notes[9].audio,w.bellData);assert.ok(!JSON.stringify(link).includes('UNPUBLISHED'))
 const split0=call('decodeLink',new URL(call('sectionLink',pub,0,1)).hash),split1=call('decodeLink',new URL(call('sectionLink',pub,1,2)).hash)
 assert.equal(split0.pageOffset??0,0);assert.equal(split0.intro.enabled,true);assert.equal(split1.pageOffset,1);assert.equal(split1.intro?.enabled??false,false);assert.equal(split1.toc.length,1)
})
test('legacy projects and compact links remain valid; incorrect imports are rejected',()=>{
 const b=evaluate("({version:1,title:'Legacy',pages:[{id:'old',title:'Страница',html:'<p>Текст</p>',notes:[],style:{}}],toc:[],gallery:[],spread:true,cover:false,design:{},lang:'ru'})")
 const v=call('validate',b);assert.equal(v.intro.enabled,false);assert.equal(v.pages[0].blocks.length,0);assert.equal(v.design.pageRatio,.72)
 const legacy=evaluate(`(()=>{const data={title:'Old link',pages:[{id:'x',title:'Страница',html:'Текст',style:{},notes:[]}],toc:[],design:{},cover:false,spread:true,lang:'ru'};const bytes=fflate.deflateSync(fflate.strToU8(JSON.stringify(data)));return '#v1.'+btoa(fflate.strFromU8(bytes,true)).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'')})()`)
 assert.equal(call('decodeLink',legacy).title,'Old link')
 for(const modify of [
  b=>b.pages[0].blocks=[{id:'bad',type:'text',text:'bad',x:90,y:5,w:20,h:10}],
  b=>b.pages[0].style.paperImage='data:image/svg+xml;base64,AAAA',
  b=>b.intro.image='https://invalid/image.png',
  b=>b.pages[0].notes[0].markerColor='url(javascript:foo)',
  b=>b.pages[0].notes[0].markerSize=-2,
  b=>b.pages[0].notes[9].volume=2,
  b=>b.pages[0].notes[9].audio='data:audio/mpeg;base64,A',
  b=>b.pages[0].notes[0].quiz.correct=[7],
  b=>b.pages[0].notes[0].quiz.options=['a','A'],
  b=>b.pages[0].notes[3].quiz.answers=['е'],
  b=>b.pages[0].notes[4].quiz.pairs[1].right='1',
  b=>delete b.pages[0].notes[9].audio
 ]){const damaged=book();modify(damaged);assert.throws(()=>call('validate',damaged))}
 const valid=book();Object.assign(valid.pages[0].notes[0],{markerSize:0,markerColor:'',markerImage:''});assert.doesNotThrow(()=>call('validate',valid))
})
test('rich styles and safe tables survive while executable and remote media are removed',()=>{
 const markup=call('clean','<p onclick="bad()"><span style="color:#123456;background-color:#abcdef;font-size:23px;font-family:Georgia;background-image:url(https://bad);position:fixed;top:0">Текст</span></p><table style="border-collapse:collapse"><tr><td colspan="2" style="font-weight:bold">Ячейка</td></tr></table><script>alert(1)</script><img src="https://bad"><a href="javascript:bad">Ссылка</a>')
 const d=w.document.createElement('template');d.innerHTML=markup;const root=d.content,span=root.querySelector('span')
 assert.equal(span.style.fontSize,'23px');assert.equal(span.style.fontFamily,'Georgia');assert.ok(span.style.color);assert.ok(span.style.backgroundColor);assert.equal(span.style.position,'');assert.equal(span.style.backgroundImage,'');assert.equal(root.querySelector('td').getAttribute('colspan'),'2');assert.equal(root.querySelector('td').style.fontWeight,'bold');assert.equal(root.querySelector('script'),null);assert.equal(root.querySelector('img'),null);assert.equal(root.querySelector('a').getAttribute('href'),null);assert.equal(root.querySelector('p').getAttribute('onclick'),null)
})
test('image and audio upload verification checks actual format/data; valid unsupported audio is identified',async()=>{
 const canvas=require('@napi-rs/canvas'),oldImage=w.Image;w.Image=canvas.Image
 try{
  const png=canvas.createCanvas(10,12).toDataURL('image/png');const image=await call('verifyImage',png);assert.ok(image.width===10||image.naturalWidth===10)
  await assert.rejects(call('verifyImage','data:image/png;base64,Zm9vYmFy'))
  await assert.rejects(call('verifyAudio','data:audio/mpeg;base64,Zm9vYmFy'))
  const result=await call('verifyAudio',w.bellData);assert.equal(typeof result.supported,'boolean')
  w.OfflineAudioContext=class{async decodeAudioData(){return {length:100,duration:.01}}};assert.equal((await call('verifyAudio',w.bellData)).supported,true)
 }finally{w.Image=oldImage;delete w.OfflineAudioContext}
})
test('shrink covers paper, illustration blocks, marker artwork and intro, without changing editor copy',async()=>{
 const canvas=require('@napi-rs/canvas'),create=w.document.createElement.bind(w.document),oldImage=w.Image
 w.Image=canvas.Image;w.document.createElement=(name,...args)=>name==='canvas'?canvas.createCanvas(1,1):create(name,...args)
 try{
  const image=canvas.createCanvas(2400,1600).toDataURL('image/png');const b=book();b.design.paperImage=image;b.intro.image=image;b.pages[0].style.paperImage=image;b.pages[0].blocks[1].src=image;b.pages[0].notes[0].markerImage=image
  const out=call('published',b);await call('shrinkMedia',out);const reduced=out.intro.image
  assert.ok(reduced.length<image.length);assert.equal(out.design.paperImage,reduced);assert.equal(out.pages[0].style.paperImage,reduced);assert.equal(out.pages[0].blocks[1].src,reduced);assert.equal(out.pages[0].notes[0].markerImage,reduced);assert.equal(b.pages[0].blocks[1].src,image)
 }finally{w.Image=oldImage;w.document.createElement=create}
})
