// "Find Odyssey of Music on" box: renders live entries from data/platforms.json (edit that file to add a platform).
(function(){
  var box=document.getElementById('platformsList'); if(!box) return;
  var esc=function(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})};
  fetch('data/platforms.json?v=20261219f').then(function(r){return r.ok?r.json():null}).then(function(d){
    if(!d||!Array.isArray(d.platforms)) return;
    var live=d.platforms.filter(function(p){return p.status==='live'&&p.url});
    var cats=[]; live.forEach(function(p){var c=p.category||'Other'; if(cats.indexOf(c)<0) cats.push(c)});
    box.innerHTML=cats.map(function(c){return '<div class="pf-group pf-'+esc(c.toLowerCase())+'"><h4>'+esc(c)+'</h4><ul>'+live.filter(function(p){return (p.category||'Other')===c}).map(function(p){return '<li><a class="pf-btn'+(c==='Radio'?' pf-radio':'')+'" href="'+esc(p.url)+'" target="_blank" rel="noopener"><span class="pf-name">'+esc(p.name)+'</span><span class="pf-go" aria-hidden="true">↗</span></a></li>'}).join('')+'</ul></div>'}).join('');
    var sec=document.getElementById('platforms'); if(sec&&live.length) sec.hidden=false;
  }).catch(function(){});
})();
