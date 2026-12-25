const fs=require('node:fs');const path=require('node:path');const assert=require('node:assert/strict');const {chromium}=require('playwright');
const source=fs.readFileSync(path.join(__dirname,'..','reader.js'),'utf8');
const dir='/tmp/book-reader-v2';fs.mkdirSync(dir,{recursive:true});
const pixel='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aLfsAAAAASUVORK5CYII=';
const wav=Buffer.alloc(46);wav.write('RIFF',0);wav.writeUInt32LE(38,4);wav.write('WAVEfmt ',8);wav.writeUInt32LE(16,16);wav.writeUInt16LE(1,20);wav.writeUInt16LE(1,22);wav.writeUInt32LE(8000,24);wav.writeUInt32LE(16000,28);wav.writeUInt16LE(2,32);wav.writeUInt16LE(16,34);wav.write('data',36);wav.writeUInt32LE(2,40);
const audio='data:audio/wav;base64,'+wav.toString('base64');
const design={paper:'#fff9e9',ink:'#352e24',accent:'#317449',note:'#438252',mark:'#ffe19b',font:'Georgia',size:19,leading:1.55,margin:10,effect:'none',duration:0,background:'',paperImage:'',pageRatio:.72};
const quizList=[
 {type:'single',question:'Кто?',options:['А','Б'],correct:[1],explanation:'Пояснение'},
 {type:'multiple',question:'Два ответа',options:['А','Б','В'],correct:[0,2]},
 {type:'text',question:'Слово',answers:['слово','ответ']},
 {type:'cloze',question:'Заполни',prompts:['Первый','Второй'],answers:['а|о','б']},
 {type:'match',question:'Сопоставь',pairs:[{left:'Море',right:'вода'},{left:'Лес',right:'деревья'}]},
 {type:'group',question:'Группы',pairs:[{left:'кот',right:'животные'},{left:'лиса',right:'животные'},{left:'берёза',right:'растения'}]},
 {type:'order',question:'Порядок',items:['первый','второй','третий']},
 {type:'highlight',question:'Найди слова',segments:['Синие','цветы','росли'],correct:[0,2]},
 {type:'correction',question:'Исправь',answers:['Мы читали.']},
 {type:'open',question:'Расскажи',explanation:'Критерии'},
 {type:'listening',question:'Послушай',answers:['звук']}
];
const pages=quizList.map((q,i)=>({id:'p'+i,title:'Страница '+i,html:'<p>Текст страницы '+i+'</p>',style:i===0?{paperImage:pixel,pageRatio:.8}:{},blocks:i===0?[{id:'b1',type:'text',text:'<script> не код',x:10,y:15,w:40,h:15},{id:'b2',type:'image',src:pixel,x:50,y:45,w:25,h:20}]:[],notes:[{id:'q'+i,public:true,text:'К заданию',quiz:q,markerSize:i===0?58:undefined,markerColor:'#ad2345',markerImage:i===0?pixel:undefined,...(i===10?{audio,volume:.23,loop:true,autoplay:false}:{})}]}));
const book={version:1,title:'Книга <тест>',pages,toc:[],lang:'ru',design,spread:false,cover:false,pageOffset:20,intro:{enabled:true,title:'Обложка',description:'Начни чтение',image:pixel,button:'Читать'}};
const make=b=>'<!doctype html><meta charset="utf-8"><body><script>('+source+')('+JSON.stringify(b).replace(/</g,'\\u003c')+')</script>';
fs.writeFileSync(dir+'/book.html',make(book));
const mixed={...book,intro:{enabled:false},spread:true,pages:pages.slice(0,2).map((p,i)=>({...p,style:{...p.style,pageRatio:i===0?.8:1.2}}))};
fs.writeFileSync(dir+'/mixed.html',make(mixed));
const automatic={...book,intro:{enabled:false},pageOffset:0,spread:false,pages:[{...pages[0],notes:[]},{...pages[10],notes:[{id:'auto',public:true,audio,autoplay:true,volume:.5,loop:false}]}]};
fs.writeFileSync(dir+'/auto.html',make(automatic));
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/tmp/chromium',headless:true,args:['--no-sandbox']});
 const ctx=await browser.newContext({viewport:{width:1000,height:670},acceptDownloads:true});const p=await ctx.newPage();await p.addInitScript(()=>{window.playCalls=0;HTMLMediaElement.prototype.play=function(){window.playCalls++;return Promise.resolve()}});p.setDefaultTimeout(5000);const errors=[];p.on('pageerror',e=>errors.push(String(e)));
 const loc=s=>p.locator(s),click=async id=>loc('#'+id).click(),check=async()=>{await click('quizCheck');assert.match(await loc('#quizFeedback').textContent(),/Верно|сохранён/)};
 const go=async i=>{if(await loc('#sidePanel').isVisible())await click('close');await loc('#jump').evaluate((el,n)=>{el.value=String(n);el.dispatchEvent(new Event('change'))},21+i);await p.waitForTimeout(100);await loc('[data-note="q'+i+'"]').click();await loc('#quizCheck').waitFor()};
 await p.goto('file://'+dir+'/book.html');assert(await loc('#bookIntro').isVisible());await click('introStart');assert.equal(await loc('#jump').inputValue(),'21');assert.equal(await loc('.folio').textContent(),'21');assert.match(await loc('.leaf').getAttribute('style'),/background-image/);assert.equal(await loc('[data-block=b1]').textContent(),'<script> не код');assert.equal(await loc('[data-block=b2] img').count(),1);
 assert.equal(await loc('[data-note=q0] img').count(),1);assert.match(await loc('[data-note=q0]').getAttribute('style'),/58px/);
 await go(0);await loc('input[name=quiz-choice][value="0"]').check();await click('quizCheck');assert.match(await loc('#quizFeedback').textContent(),/неверно/);await loc('input[name=quiz-choice][value="1"]').check();assert.equal(await loc('#quizFeedback').textContent(),'');await check();assert(await loc('#quizExplanation').isVisible());await click('close');await loc('[data-note=q0]').click();assert(await loc('input[value="1"]').isChecked());assert.match(await loc('#quizFeedback').textContent(),/Верно/);
 await go(1);await loc('input[value="0"]').check();await loc('input[value="2"]').check();await check();
 await go(2);await loc('#quizText').fill(' Ответ ');await check();
 await go(3);await loc('#quizFields input').nth(0).fill('о');await loc('#quizFields input').nth(1).fill('б');await check();
 await go(4);await loc('#quizFields select').nth(0).selectOption('вода');await loc('#quizFields select').nth(1).selectOption('деревья');await check();
 await go(5);await loc('#quizFields select').nth(0).selectOption('животные');await loc('#quizFields select').nth(1).selectOption('животные');await loc('#quizFields select').nth(2).selectOption('растения');await check();
 await go(6);for(let i=0;i<quizList[6].items.length;i++){const value=quizList[6].items[i];let idx=(await loc('.quizOrderRow span').allTextContents()).indexOf(value);while(idx>i){await loc('.quizOrderRow').nth(idx).locator('[data-move=up]').click();idx--}}await check();
 await go(7);await loc('.quizSegment[data-index="0"]').click();await loc('.quizSegment[data-index="2"]').click();await check();
 await go(8);await loc('#quizText').fill('Мы читали.');await check();
 await go(9);await loc('#quizText').fill('Свободный ответ');await check();assert.match(await loc('#quizFeedback').textContent(),/учитель/);
 await go(10);assert.equal(await loc('#sideBody audio').evaluate(a=>a.volume),.23);assert(await loc('#sideBody audio').evaluate(a=>a.loop));assert((await p.evaluate(()=>window.playCalls))>0);await loc('#quizText').fill('звук');await check();
 await p.waitForTimeout(230);await p.reload();await click('introStart');await go(0);assert(await loc('input[value="1"]').isChecked());assert.match(await loc('#quizFeedback').textContent(),/Верно/);
 await click('notebook');await loc('.padPaper textarea').fill('Текст <script>');await click('squared');await loc('.padPaper textarea').fill('Клетки');await click('sketch');let r=await loc('.padPaper svg').boundingBox();await p.mouse.move(r.x+25,r.y+25);await p.mouse.down();await p.mouse.move(r.x+80,r.y+55);await p.mouse.up();assert(await loc('.padPaper polyline').count());
 const [download]=await Promise.all([p.waitForEvent('download'),click('padDownload')]);await download.saveAs(dir+'/notebook.html');const note=fs.readFileSync(dir+'/notebook.html','utf8');assert(note.includes('Текст &lt;script&gt;')&&note.includes('Клетки')&&note.includes('<polyline')&&note.includes('Свободный ответ')&&note.includes('Ответы на задания'));
 await click('padReset');assert(await loc('#padResetConfirm').isVisible());await click('padResetConfirm');assert.equal(await loc('.padPaper polyline').count(),0);await click('type');assert.equal(await loc('.padPaper textarea').inputValue(),'');await click('ruled');assert.equal(await loc('.padPaper textarea').inputValue(),'');
 await p.goto('file://'+dir+'/mixed.html');const widths=await loc('.spread .leaf').evaluateAll(els=>els.map(e=>e.getBoundingClientRect().width));assert.equal(widths.length,2);assert(Math.abs(widths[1]/widths[0]-1.5)<.05);assert.equal(await loc('.spread').getAttribute('data-mixed'),'true');
 await p.setViewportSize({width:390,height:600});await p.waitForTimeout(100);assert.equal(await loc('.spread .leaf').count(),1);assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),390);
 await p.goto('file://'+dir+'/auto.html');assert.equal(await loc('#sidePanel').isVisible(),false);await click('forward');await loc('#sideBody audio').waitFor();assert.equal(await p.evaluate(()=>window.playCalls),1);await p.setViewportSize({width:410,height:610});await p.waitForTimeout(100);assert.equal(await p.evaluate(()=>window.playCalls),1);assert.deepEqual(errors,[]);await browser.close();console.log('PASS 11 quiz types, persistence/feedback, intro, page offset, blocks, marker customization, audio controls, notebook download/reset, mixed ratios/mobile; zero JS errors');
})().catch(err=>{console.error(err);process.exit(1)});
