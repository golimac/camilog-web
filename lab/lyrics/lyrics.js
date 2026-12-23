(function(){
  const ID='lbmoBf-CguQ';
  const TXT={
    es:{back:'← camilog',eyebrow:'Laboratorio · Lyric video',
      lead:'La letra de «Breathe a Little Louder», de mi banda Ciudad Pasarela, dibujada y animada en pantalla.',
      note:'Hecho 100% en código con Claude Code (Opus 5.6).',
      yt:'Ver en YouTube',listen:'Escúchala en Spotify',play:'Reproducir el lyric video',
      warn:'⚠ Este video contiene destellos y cambios rápidos de imagen.',credits:'Créditos',follow:'Síguenos',rights:'Todos los derechos reservados.',
      cr:[['Canción',[['Letra y música','Ciudad Pasarela'],['Voz, guitarras, teclados','Tejota Donner'],['Bajo y voz','Camilo Galeano'],['Batería y percusión','Juanfer Montoya'],['Voces','Sandra Moore']]],
          ['Video',[['Arte y dirección','Camilo Galeano'],['Animación','Hecha 100 % con código, en colaboración con Claude (Anthropic)']]]]},
    en:{back:'← camilog',eyebrow:'Lab · Lyric video',
      lead:'The lyrics of “Breathe a Little Louder”, by my band Ciudad Pasarela, drawn and animated on screen.',
      note:'Made 100% in code with Claude Code (Opus 5.6).',
      yt:'Watch on YouTube',listen:'Listen on Spotify',play:'Play the lyric video',
      warn:'⚠ This video contains flashing lights and rapid image changes.',credits:'Credits',follow:'Follow us',rights:'All rights reserved.',
      cr:[['Song',[['Lyrics and music','Ciudad Pasarela'],['Vocals, guitars, keyboards','Tejota Donner'],['Bass and vocals','Camilo Galeano'],['Drums and percussion','Juanfer Montoya'],['Vocals','Sandra Moore']]],
          ['Video',[['Art and direction','Camilo Galeano'],['Animation','Made 100% in code, in collaboration with Claude (Anthropic)']]]]}
  };
  let lang=null;try{lang=localStorage.getItem('lang')}catch{}
  lang=(lang||(navigator.language||'es').slice(0,2))==='en'?'en':'es';
  function apply(l){
    lang=l;const t=TXT[l];document.documentElement.lang=l;
    document.querySelectorAll('[data-t]').forEach(e=>{e.textContent=t[e.dataset.t]});
    document.getElementById('back').textContent=t.back;
    document.getElementById('vbtn').setAttribute('aria-label',t.play);
    document.querySelectorAll('.lang button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.l===l)));
    const dl=document.getElementById('cr');dl.textContent='';
    t.cr.forEach(([g,rows])=>{const h=document.createElement('div');h.className='grp mono';h.textContent=g;dl.append(h);
      rows.forEach(([k,v])=>{const r=document.createElement('div');r.className='row';const a=document.createElement('dt');a.textContent=k;const b=document.createElement('dd');b.textContent=v;r.append(a,b);dl.append(r)})});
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
