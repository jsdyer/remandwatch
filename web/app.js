"use strict";
(()=>{
const $=id=>document.getElementById(id);
const txt=(id,value)=>$(id).textContent=value;
const num=n=>n==null?'—':n.toLocaleString('en-CA',{maximumFractionDigits:1});
const pct=n=>n==null?'—':n.toFixed(1)+'%';
const diff=n=>n>0?'+'+num(n):num(n);
const date=s=>new Date(s+'T12:00:00Z').toLocaleDateString('en-CA',{year:'numeric',month:'short',day:'numeric',timeZone:'UTC'});
const month=s=>s.length===4?s:new Date(s+'-01T12:00:00Z').toLocaleDateString('en-CA',{month:'short',year:'numeric',timeZone:'UTC'});
const control=id=>$(id).value;
function node(tag,text,cls){
  const n=document.createElement(tag);
  if(text!=null)n.textContent=text;
  if(cls)n.className=cls;
  return n;
}
function options(id,values,selected,format=v=>v){
  const elem=$(id);
  elem.replaceChildren(...values.map(v=>new Option(format(v),v)));
  if(values.includes(selected))elem.value=selected;
}
function link(url,label){
  const a=node('a',label);
  if(url.startsWith('https://'))a.href=url;
  return a;
}
function chartBar(label,number,share,colour){
  const row=node('div'),line=node('div',null,'line'),track=node('div',null,'track'),bar=node('span',null,'fill');
  line.append(node('span',label),node('strong',number));
  bar.style.width=Math.min(100,Math.max(0,share||0))+'%';
  if(colour)bar.style.background=colour;
  track.setAttribute('aria-hidden','true');
  track.append(bar);
  row.append(line);
  if(share!=null)row.append(track);
  return row;
}
function table(id,labels,rows,selected=-1){
  const t=node('table'),head=t.createTHead().insertRow(),body=t.createTBody();
  for(const x of labels){const h=node('th',x);h.scope='col';head.append(h)}
  rows.forEach((values,i)=>{
    const row=body.insertRow();
    if(i===selected)row.className='selected';
    values.forEach((x,j)=>{
      const td=node(j?'td':'th');
      if(!j)td.scope='row';
      if(x instanceof Node)td.append(x);else td.textContent=x;
      row.append(td);
    });
  });
  $(id).replaceChildren(t);
}
const initial=new URLSearchParams(location.hash.slice(1));
function pick(id,fallback){
  const v=initial.get(id);
  $(id).value=[...$(id).options].some(o=>o.value===v)?v:fallback;
}
$('share').addEventListener('click',async()=>{
  const state=new URLSearchParams();
  document.querySelectorAll('main select[id]').forEach(e=>state.set(e.id,e.value));
  const url=new URL(location.href);url.hash=state;
  try{await navigator.clipboard.writeText(url.href);txt('copied','Link copied.')}
  catch{const a=link(url.href,'Open this view to copy its address');$('copied').replaceChildren(a)}
});
document.addEventListener('change',()=>txt('copied',''));
const combined='Provinces and territories';
const areas=()=>Object.keys(DATA[control('freq')]).sort((a,b)=>a===combined?-1:b===combined?1:a.localeCompare(b));
const series=()=>DATA[control('freq')][control('area')];
const periods=()=>Object.keys(DATA[control('freq')][combined]).sort();
const formatPeriod=s=>s.includes('/')?s.slice(0,5)+s.slice(7):month(s);
const share=row=>row?.[1]!=null && row[0]>0 ?100*row[1]/row[0]:null;
const measure=row=>control('metric')==='share'?share(row):row?.[control('metric')==='count'?1:0];
const displayMetric=v=>control('metric')==='share'?pct(v):num(v);
const label=id=>$(id).selectedOptions[0].textContent;
function setList(remember=true){
  const orig=control('area');
  options('area',areas(),orig);
  if(!remember)pick('area',combined);
  const list=periods();
  const latest=list.findLast(p=>share(series()[p])!=null)||list.at(-1);
  options('period',[...list].reverse(),latest,formatPeriod);
  const i=list.indexOf(latest),step=control('freq')==='fiscal_year'?10:12;
  options('baseline',[...list].reverse(),list[Math.max(0,i-step)],formatPeriod);
  if(!remember){pick('period',latest);pick('baseline',control('baseline'))}
  $('slide').max=list.length-1;
}
function render(){
  const p=control('period'),a=control('area'),freq=control('freq'),yr=freq==='fiscal_year';
  const values=series(),row=values[p],ratio=share(row),result=$('result');
  const labelText=formatPeriod(p)+' · '+a;
  result.replaceChildren(node('span',labelText,'kicker'),node('strong',pct(ratio),'big'));
  result.append(node('p',ratio==null?'No share is available for this period. Choose another date or place.':
      'An average of '+num(row[1])+' adults were on remand out of '+num(row[0])+' in custody.','fact'));
  $('dots').replaceChildren(...Array.from({length:100},(_,i)=>node('i',null,ratio==null?'':i<Math.round(ratio)?'on':'off')));
  txt('dotkey',ratio==null?'No estimate available.':Math.round(ratio)+' on remand in gold · '+(100-Math.round(ratio))+' in other custody in blue. Rounded to 100.');
  let note=a===combined?'Reporting provinces and territories only. Coverage varies. Federal prisons are excluded.':'Averages measure custody on a typical day. One person can be counted on many days.';
  if((a===combined || ['Ontario','Prince Edward Island','Alberta','Nova Scotia'].includes(a)) && (p==='2023/2024'||(!yr && p>='2023-04' && p<='2024-03')))note+=' Some reporting methods changed in 2023/24.';
  if(a.startsWith('Northwest')||a==='Nunavut')note+=' The 1999 creation of Nunavut changed the reporting area.';
  if(a==='Saskatchewan')note+=' Saskatchewan changed how it counted people with two legal statuses in several years.';
  txt('warning',note);
  $('statlink').href='https://www150.statcan.gc.ca/t1/tbl1/en/tv.action?pid='+(yr?'3510015401':'3510017501');
  txt('statlink','Statistics Canada · '+(yr?'annual':'monthly')+' table');
  txt('asof','Series through '+formatPeriod(periods().at(-1))+' · Checked '+date(DATA.checked));
  const list=periods(),i=list.indexOf(p);
  const baseline=control('baseline'),before=measure(values[baseline]),now=measure(row);
  const points=control('metric')==='share';
  let comparison='';
  if(now==null||before==null)comparison='The two dates do not both have figures for this measure.';
  else if(p===baseline)comparison='Choose a different comparison period to see a change.';
  else {
    const change=Math.round((now-before)*10)/10;
    comparison=label('period')+' vs '+label('baseline')+' · '+(change===0?'No change at this precision.':diff(change)+(points?' percentage points':' people on average')+'.');
  }
  txt('delta',comparison);
  txt('chart-label',a+' · '+label('metric')+' · '+label('period')+' · '+displayMetric(now));
  const max=points?100:Math.max(1,...list.map(key=>measure(values[key])||0));
  txt('scale','Scale 0 to '+displayMetric(max));
  $('slide').value=i;
  $('slide').setAttribute('aria-valuetext',label('period')+' · '+displayMetric(now));
  $('columns').replaceChildren(...list.map(key=>{
    const v=measure(values[key]),b=node('i',null,(p===key?'here ':'')+(v==null?'gap':''));
    b.style.height=(v==null?0:100*v/max)+'%';
    b.title=formatPeriod(key)+' · '+displayMetric(v);
    return b;
  }));
  $('bounds').replaceChildren(...[list[0],list.at(-1)].map(d=>node('span',formatPeriod(d))));
  table('trendTable',[yr?'Fiscal year':'Month','Remand','Total in custody','Remand share'],list.map(k=>[formatPeriod(k),num(values[k]?.[1]),num(values[k]?.[0]),pct(share(values[k]))]),i);
  txt('period-note',label('period')+' · Adult averages for the same period');
  const regions=areas().filter(g=>g===combined || DATA[freq][g][p]);
  const tr=regions.map(g=>{
    const v=DATA[freq][g][p],s=share(v);
    const choose=node('button',g===combined?'All reporting':g,'linklike');
    choose.type='button';
    choose.addEventListener('click',()=>{
      $('area').value=g;render();
      $('area').focus({preventScroll:true});$('main-question').scrollIntoView();
    });
    const cell=node('div',null,'cell'),track=node('span',null,'track'),fill=node('span',null,'fill');
    fill.style.width=(s||0)+'%';track.append(fill);cell.append(track,node('span',pct(s),'value'));
    return [choose,num(v?.[1]),num(v?.[0]),cell];
  });
  table('regionTable',['Place','Remand','In custody','Share on remand'],tr,regions.indexOf(a));
}
function renderLocal(){
  const group=control('group'),season=control('season'),freq=season==='annual'?'annual':'quarterly';
  const source=DATA.local[group],rows=source[freq];
  const keys=Object.keys(rows).filter(k=>season==='all'||season==='annual'||k.endsWith(season)).sort();
  const selected=keys.at(-1),[avg,s]=rows[selected];
  const format=k=>formatPeriod(k.split(' ')[0])+(k.includes(' ')?' '+k.split(' ')[1]:'');
  txt('mbresult','Manitoba · '+format(selected)+' · An average of '+num(avg)+' '+(group==='adult'?'adults':'young people')+' were on remand, accounting for '+s+'% of '+group+' custody.');
  table('mbdata',['Fiscal period','On remand','Share'],keys.map(k=>[format(k),num(rows[k][0]),rows[k][1]+'%']),keys.length-1);
  $('mbsource').href='https://www.gov.mb.ca/justice/cjsm/pubs/'+group+'_remand-'+freq+'.pdf';
  txt('mbchecked','Checked '+date(source.checked)+' · Separately reported by Manitoba');
}
pick('freq','fiscal_year');pick('metric','share');pick('group','adult');pick('season','Q1');
setList(false);render();renderLocal();
$('csv').href='https://raw.githubusercontent.com/jsdyer/remandwatch/main/editions/'+DATA.edition+'/counts.csv';
$('freq').onchange=()=>{setList();render()};
['area','period','metric','baseline'].forEach(id=>$(id).onchange=render);
['group','season'].forEach(id=>$(id).onchange=renderLocal);
$('slide').oninput=()=>{$('period').value=periods()[Number($('slide').value)];render()};
})();
