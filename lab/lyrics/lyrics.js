(function(){
  const ID='lbmoBf-CguQ';
  const TXT={
    es:{back:'← camilog',eyebrow:'Laboratorio · Lyric video',
      lead:'La letra de «Breathe a Little Louder», de mi banda Ciudad Pasarela, dibujada y animada en pantalla.',
      note:'Hecho 100% en código con Claude Code (Opus 5.6).',
      yt:'Ver en YouTube',play:'Reproducir el lyric video'},
    en:{back:'← camilog',eyebrow:'Lab · Lyric video',
      lead:'The lyrics of “Breathe a Little Louder”, by my band Ciudad Pasarela, drawn and animated on screen.',
      note:'Made 100% in code with Claude Code (Opus 5.6).',
      yt:'Watch on YouTube',play:'Play the lyric video'}
  };
  let lang=null;try{lang=localStorage.getItem('lang')}catch{}
  lang=(lang||(navigator.language||'es').slice(0,2))==='en'?'en':'es';
  function apply(l){
    lang=l;const t=TXT[l];document.documentElement.lang=l;
    document.querySelectorAll('[data-t]').forEach(e=>{e.textContent=t[e.dataset.t]});
    document.getElementById('back').textContent=t.back;
    document.getElementById('vbtn').setAttribute('aria-label',t.play);
    document.querySelectorAll('.lang button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.l===l)));
    document.title='Breathe a Little Louder · Lyric video · camilog';
  }
  document.querySelectorAll('.lang button').forEach(b=>b.addEventListener('click',()=>{try{localStorage.setItem('lang',b.dataset.l)}catch{};apply(b.dataset.l)}));
  apply(lang);
  {let r=null;try{r=sessionStorage.getItem('retSec')}catch{}document.getElementById('back').href='/#'+(r||'laboratorio');}
  document.getElementById('vbtn').addEventListener('click',()=>{
    const f=document.createElement('iframe');
    f.src='https://www.youtube-nocookie.com/embed/'+ID+'?autoplay=1&rel=0';
    f.title='Breathe a Little Louder · Ciudad Pasarela · lyric video';
    f.allow='autoplay; fullscreen; picture-in-picture';f.allowFullscreen=true;
    document.querySelector('.video').replaceChildren(f);
  });
})();
