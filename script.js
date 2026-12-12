const dialog=document.querySelector('#post-dialog');
const image=document.querySelector('#post-image');
const video=document.querySelector('#post-video');
let activePost=null, imageIndex=0;
const menu=document.querySelector('.menu');
const navegacion=document.querySelector('#nav');
function mostrarMenu(abierto){
  menu.setAttribute('aria-expanded',String(abierto));
  menu.setAttribute('aria-label',abierto?'Cerrar menú':'Abrir menú');
  navegacion.classList.toggle('open',abierto);
}
menu.addEventListener('click',()=>mostrarMenu(!navegacion.classList.contains('open')));
navegacion.querySelectorAll('a').forEach(a=>a.addEventListener('click',()=>mostrarMenu(false)));
document.addEventListener('keydown',evento=>{
  if(evento.key!=='Escape'||!navegacion.classList.contains('open'))return;
  mostrarMenu(false);
  menu.focus();
});
document.addEventListener('focusin',({target})=>{
  if(navegacion.classList.contains('open')&&!navegacion.contains(target)&&!menu.contains(target))mostrarMenu(false);
});
const contactForm=document.querySelector('#contact-form');
contactForm.addEventListener('submit',async event=>{
  event.preventDefault();
  if(!contactForm.reportValidity()) return;
  const button=contactForm.querySelector('button');
  const status=document.querySelector('#form-status');
  if(button.disabled) return;
  button.disabled=true;
  status.textContent='Enviando tu consulta…';
  try {
    const response=await fetch(contactForm.action.replace('formsubmit.co/','formsubmit.co/ajax/'),{
      method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded',Accept:'application/json'},
      body:new URLSearchParams(new FormData(contactForm)),signal:AbortSignal.timeout(20000)
    });
    const result=await response.json();
    if(/activat/i.test(result.message||'')) throw new Error('El correo todavía necesita confirmación. Mientras tanto, escribime por email o WhatsApp.');
    if(!response.ok || (result.success!==true && result.success!=='true')) throw new Error('No pudimos enviar tu consulta. Intentá de nuevo o escribime por email o WhatsApp.');
    status.textContent='¡Consulta enviada! Te responderé a tu correo.';
    contactForm.reset();
  } catch(error) {
    status.textContent=error.name==='TimeoutError'?'El envío tardó demasiado. Intentá de nuevo o escribime por email o WhatsApp.':error instanceof TypeError?'No pudimos conectar. Revisá tu conexión o escribime por email o WhatsApp.':error.message;
  } finally {button.disabled=false;}
});
document.querySelector('#year').textContent=new Date().getFullYear();
function showImage(){
  const images=activePost.images||[];
  const hasVideo=Boolean(activePost.video);
  document.querySelector('.modal-layout').classList.toggle('no-image',!images.length&&!hasVideo);
  image.hidden=hasVideo||!images.length;
  video.hidden=!hasVideo;
  if(hasVideo){video.src=activePost.video;video.poster=images[0]||'';video.setAttribute('aria-label','Video: '+activePost.title);}
  else if(images.length){image.src=images[imageIndex];image.alt=activePost.title+' · imagen '+(imageIndex+1);document.querySelector('#image-counter').textContent=`${imageIndex+1} / ${images.length}`;}
  document.querySelector('.gallery-controls').hidden=hasVideo||images.length<2;
}
function openPost(post){activePost=post;imageIndex=0;document.querySelector('#post-title').textContent=post.title;document.querySelector('#post-body').textContent=post.body;document.querySelector('#post-network').textContent=`CELESTE RIVERO · ${post.network}`;const source=document.querySelector('#post-source');source.href=post.url;source.textContent=post.sourceLabel||`Ver en ${post.network} ↗`;showImage();dialog.showModal();document.body.classList.add('modal-open');if(activePost.video)video.play().catch(()=>{});}
function step(n){if(activePost?.video)return;const count=activePost?.images?.length||0;if(count){imageIndex=(imageIndex+n+count)%count;showImage();}}
document.querySelector('#previous').addEventListener('click',()=>step(-1));document.querySelector('#next').addEventListener('click',()=>step(1));document.querySelector('.close').addEventListener('click',()=>dialog.close());dialog.addEventListener('close',()=>{document.body.classList.remove('modal-open');video.pause();video.removeAttribute('src');video.load();});
if (!('closedBy' in HTMLDialogElement.prototype)) {
  dialog.addEventListener('click', evento => {
    if (evento.target !== dialog) return;
    const limites = dialog.getBoundingClientRect();
    if (evento.clientX < limites.left || evento.clientX > limites.right || evento.clientY < limites.top || evento.clientY > limites.bottom) dialog.close();
  });
}
dialog.addEventListener('keydown',e=>{if(e.key==='ArrowRight'){e.preventDefault();step(1);}if(e.key==='ArrowLeft'){e.preventDefault();step(-1);}});
let touchX=null;image.addEventListener('touchstart',e=>{touchX=e.changedTouches[0].clientX;},{passive:true});image.addEventListener('touchend',e=>{if(touchX!==null){const delta=e.changedTouches[0].clientX-touchX;if(Math.abs(delta)>45)step(delta<0?1:-1);touchX=null;}},{passive:true});
function node(tag,cls,text){const el=document.createElement(tag);if(cls)el.className=cls;if(text)el.textContent=text;return el;}
function card(post,journal=false){const button=node('button',journal?'journal-card':'post-card');button.type='button';if(journal){button.append(node('span','in','in'));if(post.images?.length){const img=node('img');img.src=post.images[0];img.alt='';img.loading='lazy';button.append(img);}button.append(node('h3','',post.title),node('p','',post.body.slice(0,145)+'…'),node('span','','Leer publicación ↗'));}else{const media=node('div','post-image');const img=node('img');img.src=post.images[0];img.alt='';img.loading='lazy';media.append(img,node('span','badge',post.images.length>1?'▧':post.type==='Clip'?'▶':'↗'));button.append(media,node('span','post-label',post.images.length>1?`${post.images.length} imágenes · Instagram`:'CRecer · Instagram'),node('h3','',post.title));}button.addEventListener('click',()=>openPost(post));return button;}
fetch('content.json').then(r=>{if(!r.ok)throw Error();return r.json();}).then(data=>{for(const post of data.instagram){const target=post.group==='featured'?'ig-featured':post.group==='quotes'?'ig-quotes':'ig-remaining';document.getElementById(target).append(card(post));}data.linkedin.forEach((post,i)=>{const el=card(post,true);el.hidden=i>=6;document.querySelector('#linkedin-posts').append(el);});const more=document.querySelector('#more-posts');more.hidden=data.linkedin.length<=6;more.addEventListener('click',()=>{document.querySelectorAll('.journal-card[hidden]').forEach(c=>c.hidden=false);more.hidden=true;});}).catch(()=>{for(const id of ['ig-featured','linkedin-posts']){document.getElementById(id).append(node('p','load-error','No pudimos cargar las publicaciones. Podés visitarlas desde los enlaces a las redes de Celeste.'));}});
