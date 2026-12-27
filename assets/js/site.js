/* Chengyin Li — site interactions */
(function(){
  var root=document.documentElement;

  var tBtn=document.getElementById('themeToggle');
  if(tBtn){tBtn.addEventListener('click',function(){
    var next=root.getAttribute('data-theme')==='dark'?'light':'dark';
    root.setAttribute('data-theme',next);
    try{localStorage.setItem('theme',next);}catch(e){}
  });}

  var nav=document.getElementById('navlinks'), nBtn=document.getElementById('navToggle');
  if(nav&&nBtn){
    nBtn.addEventListener('click',function(){var open=nav.classList.toggle('open');nBtn.setAttribute('aria-expanded',open?'true':'false');});
    nav.querySelectorAll('a').forEach(function(a){a.addEventListener('click',function(){nav.classList.remove('open');nBtn.setAttribute('aria-expanded','false');});});
  }

  var mBtn=document.getElementById('metricsToggle'), mPanel=document.getElementById('metricsPanel');
  if(mBtn&&mPanel){
    mBtn.addEventListener('click',function(){
      var hidden=mPanel.hasAttribute('hidden');
      if(hidden){mPanel.removeAttribute('hidden');mBtn.setAttribute('aria-expanded','true');mBtn.classList.add('open');}
      else{mPanel.setAttribute('hidden','');mBtn.setAttribute('aria-expanded','false');mBtn.classList.remove('open');}
    });
  }

  document.querySelectorAll('.disclosure__h').forEach(function(btn){
    btn.addEventListener('click',function(){
      var body=document.getElementById(btn.getAttribute('data-target'));
      if(!body)return;
      if(body.hasAttribute('hidden')){body.removeAttribute('hidden');btn.setAttribute('aria-expanded','true');}
      else{body.setAttribute('hidden','');btn.setAttribute('aria-expanded','false');}
    });
  });

  document.querySelectorAll('[data-more]').forEach(function(btn){
    var all=btn.textContent;
    btn.addEventListener('click',function(){
      var body=document.getElementById(btn.getAttribute('data-more')), open=body.hidden;
      body.hidden=!open;btn.setAttribute('aria-expanded',open?'true':'false');
      btn.textContent=open?btn.getAttribute('data-less'):all;
    });
  });

  var zoom=document.getElementById('zoom');
  if(zoom&&zoom.showModal){
    var zImg=zoom.querySelector('img');
    document.querySelectorAll('[data-zoom]').forEach(function(btn){
      btn.addEventListener('click',function(){var i=btn.querySelector('img');zImg.src=i.currentSrc||i.src;zImg.alt=i.alt;zoom.showModal();});
    });
    zoom.addEventListener('click',function(e){if(e.target===zoom||e.target.closest('.zoom__close'))zoom.close();});
  }

  document.querySelectorAll('[data-bib]').forEach(function(btn){
    btn.addEventListener('click',function(){
      var body=document.getElementById(btn.getAttribute('data-bib')), open=body.hidden;
      body.hidden=!open;btn.setAttribute('aria-expanded',open?'true':'false');
    });
  });
  document.querySelectorAll('[data-copy]').forEach(function(btn){
    btn.addEventListener('click',function(){
      var pre=document.getElementById(btn.getAttribute('data-copy')).querySelector('pre');
      function say(t){btn.textContent=t;setTimeout(function(){btn.textContent='Copy BibTeX';},2500);}
      function pick(){var r=document.createRange();r.selectNodeContents(pre);var s=getSelection();s.removeAllRanges();s.addRange(r);say('Selected. Press copy.');}
      if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(pre.textContent.trim()).then(function(){say('Copied');},pick);}else{pick();}
    });
  });

  var bar=document.getElementById('pubFilters');
  if(bar){
    var pubs=[].slice.call(document.querySelectorAll('#fullList .pub')), status=document.getElementById('pubStatus');
    var hit=function(li,f){return f==='all'||li.getAttribute('data-topics').split(' ').indexOf(f)>-1;};
    var btns=[].slice.call(bar.querySelectorAll('[data-filter]'));
    btns.forEach(function(b){
      var f=b.getAttribute('data-filter');
      b.textContent+=' ('+pubs.filter(function(li){return hit(li,f);}).length+')';
      b.addEventListener('click',function(){
        btns.forEach(function(o){o.setAttribute('aria-pressed',o===b?'true':'false');});
        var n=0;
        pubs.forEach(function(li){var on=hit(li,f);li.hidden=!on;if(on)n++;});
        document.querySelectorAll('#fullList .pubgroup').forEach(function(g){g.hidden=!g.querySelector('.pub:not([hidden])');});
        status.textContent=f==='all'?'':'Showing '+n+' of '+pubs.length+' papers';
      });
    });
    bar.hidden=false;
  }

  try{
    var links={},secs=[];
    document.querySelectorAll('.nav__links a[href^="#"]').forEach(function(a){
      var id=a.getAttribute('href').slice(1);
      if(id){links[id]=a;var el=document.getElementById(id);if(el)secs.push(el);}
    });
    if('IntersectionObserver' in window && secs.length){
      var obs=new IntersectionObserver(function(entries){
        entries.forEach(function(en){if(en.isIntersecting){for(var k in links){links[k].classList.remove('active');}if(links[en.target.id])links[en.target.id].classList.add('active');}});
      },{rootMargin:'-45% 0px -50% 0px',threshold:0});
      secs.forEach(function(s){obs.observe(s);});
    }
  }catch(e){}

  try{
    var repo='ChengyinLee/chengyinlee.github.io';
    fetch('https://raw.githubusercontent.com/'+repo+'/google-scholar-stats/gs_data.json',{cache:'no-cache'})
      .then(function(r){return r.ok?r.json():null;})
      .then(function(d){if(d&&d.citedby!=null){var el=document.getElementById('total_cit');if(el)el.textContent=d.citedby;}})
      .catch(function(){});
  }catch(e){}
})();
