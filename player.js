'use strict'
const t=(ru,en)=>navigator.language.startsWith('ru')?ru:en
try{
  const book=location.hash?decodeLink(location.hash):{...published(demo()),landscape:meadowData}
  if(!location.hash){
    book.pages.forEach((p,i)=>{
      const key='forest-demo-'+i
      book.toc.filter(c=>c.target===p.id).forEach(c=>c.target=key)
      p.id=key
    })
  }
  document.getElementById('loading').remove()
  reader(book)
}catch{
  document.body.textContent=t('Не удалось открыть книгу. Скопируйте код из редактора полностью.','Could not open this book. Copy the complete code from the editor.')
}
window.addEventListener('hashchange',()=>location.reload())
