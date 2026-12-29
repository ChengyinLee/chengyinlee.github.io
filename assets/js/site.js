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
      btn.addEventListener('click',function(){var i=btn.querySelector('img');zImg.src=btn.getAttribute('data-zoom')||i.src;zImg.alt=i.alt;zoom.showModal();});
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
    var label=btn.textContent;
    btn.addEventListener('click',function(){
      var box=document.getElementById(btn.getAttribute('data-copy')), pre=box.querySelector('pre')||box;
      function say(t){btn.textContent=t;setTimeout(function(){btn.textContent=label;},2500);}
      function pick(){var r=document.createRange();r.selectNodeContents(pre);var s=getSelection();s.removeAllRanges();s.addRange(r);say('Selected. Press copy.');}
      if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(pre.textContent.replace(/\u00a0/g,' ').trim()).then(function(){say('Copied');},pick);}else{pick();}
    });
  });

  var bar=document.getElementById('pubFilters');
  if(bar){
    var pubs=[].slice.call(document.querySelectorAll('#fullList .pub')), status=document.getElementById('pubStatus');
    var years=document.getElementById('years'), dots=[];
    if(years){
      var by={},ys=pubs.map(function(li){return +li.getAttribute('data-year');}),y0=Math.min.apply(0,ys),y1=Math.max.apply(0,ys);
      pubs.forEach(function(li){var y=li.getAttribute('data-year');(by[y]=by[y]||[]).push(li);});
      var ord=['medical','foundation','trust','other'];
      for(var y=y0;y<=y1;y++){
        var col=document.createElement('div');
        (by[y]||[]).map(function(li){var t=ord.filter(function(k){return li.getAttribute('data-topics').split(' ').indexOf(k)>-1;})[0]||'other';return [ord.indexOf(t),t,li];}).sort(function(a,b){return b[0]-a[0];}).forEach(function(q){
          var a=document.createElement('a');a.href='#'+q[2].id;a.className='t-'+q[1];a.title=q[2].querySelector('h4').textContent.trim();a.setAttribute('aria-label',y+': '+a.title);a.tabIndex=-1;col.appendChild(a);dots.push([a,q[2]]);
        });
        var s=document.createElement('span');s.textContent=y;col.appendChild(s);years.appendChild(col);
      }
      years.hidden=false;var yn=document.getElementById('yearsNote');if(yn)yn.hidden=false;
    }
    var hit=function(li,f){return f==='all'||li.getAttribute('data-topics').split(' ').indexOf(f)>-1;};
    var btns=[].slice.call(bar.querySelectorAll('[data-filter]')), more=document.getElementById('pubAll'), open=false, now='all', FEW=6;
    var show=function(){ // the full list stays folded until someone asks for it
      var n=0;
      pubs.forEach(function(li){var on=hit(li,now);li.hidden=!on||(now==='all'&&!open&&n>=FEW);if(on)n++;});
      dots.forEach(function(d){d[0].classList.toggle('is-off',!hit(d[1],now));});
      document.querySelectorAll('#fullList .pubgroup').forEach(function(g){g.hidden=!g.querySelector('.pub:not([hidden])');});
      status.textContent=now==='all'?'':'Showing '+n+' of '+pubs.length+' publications';
      if(more){more.hidden=now!=='all'||open;more.setAttribute('aria-expanded',open?'true':'false');}
    };
    var unfold=function(){open=true;show();};
    btns.forEach(function(b){
      var f=b.getAttribute('data-filter');
      b.appendChild(document.createTextNode(' ('+pubs.filter(function(li){return hit(li,f);}).length+')'));
      b.addEventListener('click',function(){
        btns.forEach(function(o){o.setAttribute('aria-pressed',o===b?'true':'false');});
        now=f;show();
      });
    });
    dots.forEach(function(d){d[0].addEventListener('click',function(){if(d[1].hidden){now='all';btns.forEach(function(o,i){o.setAttribute('aria-pressed',i?'false':'true');});unfold();}});});
    if(more)more.addEventListener('click',unfold);
    addEventListener('beforeprint',unfold);
    if(/^#pub-/.test(location.hash)){unfold();var to=document.getElementById(location.hash.slice(1));if(to)to.scrollIntoView();}else show();
    bar.hidden=false;
  }

  // left rail: the red mark moves to the current section
  var line=document.getElementById('railMark'), marks=[];
  if(nav){
    nav.querySelectorAll('a[href^="#"]').forEach(function(a){var el=document.getElementById(a.getAttribute('href').slice(1));if(el)marks.push([a,el]);});
    var queued=false, place=function(){
      queued=false;
      var mid=scrollY+innerHeight*.35, end=document.documentElement.scrollHeight-innerHeight, tops=marks.map(function(m){return m[1].id==='top'?0:m[1].getBoundingClientRect().top+scrollY;}), i=0;
      while(i<marks.length-1&&tops[i+1]<=mid)i++;
      if(scrollY>=end-4)i=marks.length-1;
      marks.forEach(function(m,k){m[0].classList.toggle('active',k===i);if(k===i)m[0].setAttribute('aria-current','true');else m[0].removeAttribute('aria-current');});
      if(line&&line.offsetParent){var at=marks[i][0];line.style.transform='translateY('+(at.offsetTop+(at.offsetHeight-line.offsetHeight)/2)+'px)';}
    };
    var ask=function(){if(!queued){queued=true;requestAnimationFrame(place);}};
    addEventListener('scroll',ask,{passive:true});addEventListener('resize',ask);addEventListener('load',ask);place();
  }

  // citation count, only when it is switched on in _config.yml
  var cit=document.getElementById('total_cit'), from=cit&&cit.getAttribute('data-src');
  if(from)fetch(from).then(function(r){return r.ok?r.json():null;}).then(function(d){if(d&&d.citedby!=null)cit.textContent=d.citedby;}).catch(function(){});
})();
