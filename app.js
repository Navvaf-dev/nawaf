'use strict';
const $ = s => document.querySelector(s);
const all = s => Array.from(document.querySelectorAll(s));
// Motion is progressive. Content and selected values update before any effects.
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const running = new Set();
function animate(el, frames, duration=360, delay=0, easing='cubic-bezier(.22,.72,.22,1)') {
  if (!el?.animate || reduced.matches || document.hidden) return;
  const animation = el.animate(frames,{duration,delay,easing,fill:'backwards'});
  running.add(animation);
  animation.onfinish = animation.oncancel = () => running.delete(animation);
  return animation;
}
function settleMotion(){
  for(const animation of running) animation.cancel();
  running.clear();
  all('.thread').forEach(el=>el.remove());
}
reduced.addEventListener('change',settleMotion);
document.addEventListener('visibilitychange',()=>{if(document.hidden) settleMotion()});
function onceVisible(el, reveal) {
  if (!el || reduced.matches || !('IntersectionObserver' in window)) return;
  const observer = new IntersectionObserver(entries => {
    if (!entries.some(entry=>entry.isIntersecting && entry.intersectionRatio>=.18)) return;
    observer.disconnect();
    if (!reduced.matches) reveal();
  },{threshold:.18,rootMargin:'0px 0px -6% 0px'});
  observer.observe(el);
}
function present(nodes, rtl=false) {
  nodes.forEach((node,i) => animate(node,[
    {opacity:.32, transform:'translateX('+(rtl ? 10 : -10)+'px)'},
    {opacity:1, transform:'none'}
  ],330,50*i));
}

// Draw a temporary ink trail in the local coordinates of the two panels.
function connect(source,target) {
  const panel=source.closest('.glass');
  panel.querySelector('.thread')?.remove();
  if (reduced.matches || !source.animate) return;
  const parent=panel.getBoundingClientRect(), a=source.getBoundingClientRect(), b=target.getBoundingClientRect();
  const isScan=source.matches('strong'), stacked=innerWidth<=850;
  const x1=a.right-parent.left+(isScan?8:0), y1=a.top-parent.top+a.height/2;
  const x2=(stacked?b.right:b.left)-parent.left, y2=b.top-parent.top+b.height/2;
  let x=x1,y=y1;
  let path='M'+x+' '+y;
  // Route around the adjacent Arabic value, using the rule below both cells.
  if(isScan && source.matches('.values div:nth-child(2) strong')) {
    y=source.closest('.values').getBoundingClientRect().bottom-parent.top;
    x=source.closest('.paper').getBoundingClientRect().right-parent.left-12;
    path+=' q9 0 9 8 V'+(y-7)+' q0 7 7 7 H'+x;
  }
  const mid=stacked ? parent.width-8 : (x+x2)/2;
  path+=stacked ?
    ' H'+(mid-6)+' q6 0 6 6 V'+(y2-6)+' q0 6 -6 6 H'+x2 :
    ' C'+mid+' '+y+' '+mid+' '+y2+' '+x2+' '+y2;
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.classList.add('thread');
  svg.setAttribute('aria-hidden','true');
  svg.innerHTML='<path d="'+path+'" pathLength="1" fill="none" stroke="#4696ff" stroke-linecap="round" stroke-width="1.8" stroke-dasharray="1"/>';
  panel.append(svg);
  const ink=animate(svg.firstChild,[
    {strokeDashoffset:1,opacity:0},{strokeDashoffset:.93,opacity:1,offset:.1},
    {strokeDashoffset:0,opacity:1,offset:.6},{strokeDashoffset:-1,opacity:0}
  ],730,0,'ease-in-out');
  if (ink) ink.finished.then(()=>svg.remove(),()=>svg.remove()); else svg.remove();
  animate(target,[{boxShadow:'0 0 0 transparent'},{boxShadow:'0 0 21px #277bff55, inset 0 0 14px #408bff22'},{boxShadow:'0 0 0 transparent'}],460,210);
}
function scanPage() {
  const paper=$('.source .paper');
  if(!paper || reduced.matches) return;
  paper.querySelector('.scan-beam')?.remove();
  const beam=document.createElement('span');
  beam.className='scan-beam';
  beam.ariaHidden='true';
  paper.append(beam);
  const sweep=animate(beam,[
    {top:'1%',opacity:0},{top:'12%',opacity:1,offset:.12},
    {top:'84%',opacity:1,offset:.84},{top:'99%',opacity:0}
  ],760,0,'ease-in-out');
  if(sweep) sweep.finished.then(()=>beam.remove(),()=>beam.remove()); else beam.remove();
}

// The ridge equation matches the original point field in wave.webp.
// A moving crest passes from right to left and rests between interactions.
function attachWave(art) {
  const canvas=document.createElement('canvas');
  const ctx=canvas.getContext('2d');
  if(!ctx) return;
  art.append(canvas);
  const {sin,cos,exp}=Math;
  const ridge=(x,t)=>275+78*sin(x*.0106-2.25+1.9*t)+t*(92+62*sin(.012*x-1.4))+32*sin(5*t+x*.008)+10*cos(x*.015-t*4.5);
  const lines=Array.from({length:66},(_,i)=>{
    const t=i/33-1;
    const heights=Float32Array.from({length:301},(_,j)=>ridge(j*3,t));
    return {t,heights};
  });
  let frame=0,last=-Infinity;
  function stop(){
    cancelAnimationFrame(frame);
    frame=0;
    ctx.clearRect(0,0,900,560);
  }
  function pulse(origin=1020,local=false){
    if(reduced.matches || frame || document.hidden || performance.now()-last<1300) return;
    const rect=art.getBoundingClientRect();
    if(rect.bottom<=0 || rect.top>=innerHeight) return;
    last=performance.now();
    const scale=Math.min(2,Math.max(1,rect.width*devicePixelRatio/900));
    canvas.width=Math.round(900*scale); canvas.height=Math.round(560*scale);
    ctx.scale(scale,scale);
    const duration=local?1100:1680;
    function render(now){
      const progress=Math.max(0,(now-last)/duration);
      if(progress>=1 || reduced.matches){stop();return}
      const center=origin-progress*(local?480:1070);
      const envelope=Math.min(1,progress*7,(1-progress)*4);
      ctx.clearRect(0,0,900,560);
      ctx.globalCompositeOperation='lighter';
      lines.forEach(({t,heights},i)=>{
        const head=center+54*sin(5*t+progress*4);
        const from=Math.max(0,Math.floor((head-240)/3)),to=Math.min(301,Math.ceil((head+240)/3));
        const strength=(.7+.3*cos(7*t))*envelope;
        ctx.fillStyle=i%7===0?'#94d8ff':'#257aff';
        ctx.strokeStyle=i%7===0?'#80ceff':'#226eff';
        ctx.lineWidth=i%7===0?1:.5;
        ctx.beginPath();
        for(let j=from;j<to;j++){
          const x=j*3, d=(x-head)/92, weight=exp(-d*d)*envelope;
          const lift=weight*(29*cos(t*3.2+d*1.5)+11*sin(t*6+progress*6));
          const y=heights[j]+lift;
          ctx.lineTo(x,y);
          if(j%2===0 && weight>.025){
            const radius=weight*(i%7===0?2.5:1.7)+.45;
            ctx.globalAlpha=weight*.87;
            ctx.fillRect(x-radius/2,y-radius/2,radius,radius);
          }
        }
        ctx.globalAlpha=strength*(i%7===0?.36:.14);
        ctx.stroke();
      });
      frame=requestAnimationFrame(render);
    }
    frame=requestAnimationFrame(render);
  }
  onceVisible(art,()=>pulse());
  $('.hero').addEventListener('pointermove',e=>{
    if(e.pointerType!=='mouse' || frame || reduced.matches) return;
    const b=canvas.getBoundingClientRect(), x=(e.clientX-b.left)*900/b.width;
    if(x>300 && x<900 && e.clientY>b.top && e.clientY<b.bottom) pulse(x+65,true);
  });
  $('.hero').addEventListener('pointerdown',e=>{
    const r=art.getBoundingClientRect();
    if(e.clientX>r.left && e.clientY>r.top && e.clientY<r.bottom) pulse();
  });
  $('.hero .primary').addEventListener('focus',()=>pulse());
  reduced.addEventListener('change',stop);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()});
}
if($('.art')) attachWave($('.art'));

function choose(node, selected) {
  node.setAttribute('aria-pressed', String(selected));
}
function revealSource(source, control) {
  const box = source.getBoundingClientRect(), bottom = control.getBoundingClientRect().bottom;
  if (box.top < 12 && bottom - box.top < innerHeight - 32) {
    window.scrollBy({top:box.top - 22, behavior:matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'});
  }
}
function segment(id, onChange) {
  const buttons = all('#' + id + ' button');
  buttons.forEach((button, index) => button.onclick = () => {
    buttons.forEach(b => choose(b, b === button));
    onChange(index);
  });
}
if ($('.ocr')) {
  const data = {
    received: ['Requests received', 'received', 450, 'الطلبات الواردة'],
    completed: ['Requests completed', 'completed', 320, 'الطلبات المكتملة'],
    month: ['Month', 'month', 'مايو ٢٠٢٥', 'الشهر'],
    team: ['Team', 'team', 'الفريق الأول', 'الفريق'],
    hours: ['Hours worked', 'hours_worked', 1280, 'إجمالي ساعات العمل']
  };
  let selected = 'received', reverse = false, json = false;
  function from(key) {
    if (!reverse) return key;
    return ({received:'completed', completed:'received'})[key] || key;
  }
  const rows = all('.field');
  function render() {
    $('#fields').classList.toggle('json', !!json);
    rows.forEach((row, idx) => {
      const key = row.dataset.key;
      const [name, identifier] = data[key];
      const value = data[from(key)][2];
      choose(row, selected === key);
      row.classList.toggle('swapped', key !== from(key));
      const label = row.querySelector('span'), out = row.querySelector('bdi');
      label.textContent = json ? '"'+identifier+'": ' : name;
      out.lang = typeof value === 'string' ? 'ar' : 'en';
      out.textContent = json ? JSON.stringify(value)+(idx===rows.length-1?'':',') :
        value.toLocaleString('en-US');
      out.dir = json ? 'ltr' : 'auto';
    });
    all('.source strong').forEach(el => el.classList.toggle('lit', el.dataset.region === from(selected)));
    $('#explain').replaceChildren();
    const src=document.createElement('bdi');
    src.lang='ar'; src.dir='rtl'; src.textContent=data[from(selected)][3];
    $('#explain').append('Source for '+data[selected][0].toLowerCase()+' — ',src,reverse ?
      '. Reading the counts from the left swaps received and completed requests.' :
      '. Reading from the right pairs each count with its heading.');
  }
  function showSource(control) {
    const src=$('.source .lit'), dest=$('.field[aria-pressed=true]');
    revealSource(src,control);
    connect(src,dest);
  }
  rows.forEach(row => row.onclick = () => {
    $('.source .scan-beam')?.remove();
    selected=row.dataset.key;
    render();
    showSource(row);
  });
  segment('order',index=>{
    const change=reverse!==!!index;
    reverse=!!index;
    if (!['received','completed'].includes(selected)) selected='received';
    render();
    showSource($('#order'));
    if(change){
      const values=rows.slice(0,2).map(row=>row.querySelector('bdi'));
      values.forEach(el=>el.getAnimations().forEach(a=>a.cancel()));
      const positions=values.map(el=>el.getBoundingClientRect());
      values.forEach((el,i)=>{
        const dx=positions[1-i].left-positions[i].left, dy=positions[1-i].top-positions[i].top;
        animate(el,[
          {transform:'translate('+dx+'px,'+dy+'px)'},
          {transform:'translate('+(dx/2+(i?20:-20))+'px,'+dy/2+'px)',offset:.5},
          {transform:'none'}
        ],460,0,'ease-in-out');
      });
    }
  });
  segment('mode', index => {json = !!index;render();present(rows)});
  $('.zoom').onclick = () => {
    $('#large').replaceChildren($('.source .paper').cloneNode(true));
    $('#large .scan-beam')?.remove();
    $('dialog').showModal();
  };
  render();
  onceVisible($('.source .paper'),()=>{
    scanPage();
    present(rows);
    connect($('.source .lit'),$('.field[aria-pressed=true]'));
  });
}
if ($('#meeting')) {
  const copies = [
    [['Decision','Start the pilot with one team on 18 May.'],['Action · Omar · Due 12 May','Send the pilot checklist to Lina.'],['Action · Camille · Due 14 May','Confirm the participant list.']],
    [['القرار','بدء التجربة مع فريق واحد يوم ١٨ مايو.'],['مهمة · عمر · الموعد ١٢ مايو','إرسال قائمة التحقق الخاصة بالتجربة إلى لينا.'],['مهمة · كاميل · الموعد ١٤ مايو','تأكيد قائمة المشاركين.']],
    [['Décision','Lancer le pilote avec une seule équipe le 18 mai.'],['Action · Omar · Échéance le 12 mai','Envoyer la liste de contrôle du pilote à Lina.'],['Action · Camille · Échéance le 14 mai','Confirmer la liste des participants.']]
  ];
  const notes=all('#notes button'), quotes=all('.quote');
  function select(n) {
    notes.forEach((btn,i) => {choose(btn,i===n);quotes[i].classList.toggle('lit',i===n)});
  }
  function language(n) {
    $('#notes').lang=['en','ar','fr'][n]; $('#notes').dir=n===1?'rtl':'ltr';
    notes.forEach((btn,i) => {
      const [label,text] = copies[n][i];
      const head=document.createElement('span');
      head.textContent = label;
      btn.replaceChildren(head,text);
      btn.onclick=()=>{
        select(i);
        $('#spoken').textContent='Source in transcript, '+quotes[i].querySelector('span').textContent;
        revealSource(quotes[i],btn);
        connect(quotes[i],btn);
      };
    });
  }
  segment('language',n=>{language(n);present(notes,n===1)});
  onceVisible($('#notes'),()=>{
    present(notes);
    connect($('.quote.lit'),$('#notes button[aria-pressed=true]'));
  });
  language(0);select(1);
  $('#language button:nth-child(2)').lang='ar';
  $('#language button:last-child').lang='fr';
  function answer(index) {
    const cite=document.createElement('cite');
    cite.textContent=index ? 'Workspace B · Pilot brief §5' : 'Workspace A · Pilot brief §2';
    $('#answer').replaceChildren(index ? '“Schedule six weeks for the pilot.”' : '“The pilot runs for four weeks.”',cite);
  }
  let count=3, people=8;
  function draft(){
    const trace=document.createElement('cite');
    trace.textContent='Source calculation · '+count+' teams × '+people+' people per team';
    if ($('#draft').hasChildNodes()) present([$('#draft')]);
    $('#draft').replaceChildren('“The pilot will include '+(count*people)+' participants.”',trace);
  }
  segment('workspace',i=>{answer(i);present([$('#answer')])});
  segment('teams',i=>{count=i?5:3;draft()});
  segment('people',i=>{people=i?10:8;draft()});
  answer(0);draft();
}
if ($('#forecast')) {
  // Synthetic curves only. No reported model results.
  const series=[
    [46,43,40,38,39,43,51,65,73,76,75,73,70,68,68,71,76,84,96,89,81,69,59,50],
    [43,43,43,44,46,49,54,60,65,69,72,73,74,74,75,76,77,78,79,77,72,66,58,51],
    [49,43,38,39,42,47,55,60,69,79,77,76,75,72,66,69,78,88,89,91,78,65,56,53]
  ];
  const colors=['#f0f4ff','#528dff','#41dac4'], names=['Demand','Regression','Random forest'];
  const active=[true,true,true], slider=$('#hour'), svg=$('#graph svg');
  function draw() {
    const w=Math.max(200,$('#graph').clientWidth),h=275,x=i=>32+(w-49)*i/23,y=v=>12+2.75*(100-v);
    const current=Number(slider.value);
    svg.setAttribute('viewBox','0 0 '+w+' '+h);
    let markup='';
    for (let n=20;n<=100;n+=20) markup+='<path d="M32 '+y(n)+'H'+(w-16)+'" stroke="#ffffff20"/><text x="0" y="'+(y(n)+4)+'">'+n+'</text>';
    for (const j of [0,6,12,18,23]) markup+='<text x="'+x(j)+'" y="261" text-anchor="middle">'+String(j).padStart(2,'0')+'h</text>';
    markup+='<path d="M'+x(current)+' 10V235" stroke="#ffffff80" stroke-dasharray="3 4"/>';
    const time=String(current).padStart(2,'0')+':00';
    $('#clock').textContent=time;slider.setAttribute('aria-valuetext',time);
    const values=[];
    series.forEach((arr,k) => {
      if(!active[k])return;
      markup+='<polyline fill="none" stroke="'+colors[k]+'" stroke-width="2.7" stroke-linejoin="round" stroke-dasharray="'+['none','9 4','3 3'][k]+'" points="'+arr.map((v,i)=>x(i)+','+y(v)).join(' ')+'"/>';
      markup+='<circle cx="'+x(current)+'" cy="'+y(arr[current])+'" r="5" fill="'+colors[k]+'" stroke="#111827" stroke-width="2"/>';
      values.push(names[k]+' '+arr[current]);
    });
    svg.innerHTML=markup;
    $('#readout').textContent=values.join('   ·   ');
  }
  function plotIn(lines) {
    lines.forEach((line,i)=>{
      animate(line,[{clipPath:'inset(0 100% 0 0)'},{clipPath:'inset(0 0% 0 0)'}],650,80*i);
      animate(line.nextElementSibling,[{opacity:0},{opacity:1}],160,80*i+310);
    });
  }
  onceVisible(svg,()=>plotIn(all('#graph polyline')));
  all('.legend button').forEach((b,i)=> b.onclick=()=>{
    active[i+1]=!active[i+1];
    choose(b,active[i+1]);draw();
    if(active[i+1])plotIn([$('#graph polyline[stroke="'+colors[i+1]+'"]')]);
  });
  svg.onclick=e=>{slider.value=Math.round((e.clientX-svg.getBoundingClientRect().left-32)*23/(svg.clientWidth-49));draw()};
  slider.oninput=draw;
  new ResizeObserver(draw).observe($('#graph'));draw();
}
if ($('#stock')) {
  const rows = all('.stock-line');
  const capacity = [8,10,6];
  rows.forEach((row,i) => {
    for (let unit=0;unit<capacity[i];unit++) row.querySelector('div').append(document.createElement('span'));
  });
  let previous=0;
  function transfer(from,to,delay) {
    const start=rows[from].querySelectorAll('div span'), end=rows[to].querySelectorAll('div span');
    for(let n=0;n<6;n++){
      const target=end[end.length-6+n];
      const a=start[start.length-6+n].getBoundingClientRect(), b=target.getBoundingClientRect();
      const dx=a.left-b.left,dy=a.top-b.top;
      animate(target,[
        {transform:'translate('+dx+'px,'+dy+'px)',backgroundColor:from===2?'#4fd7c6':'#3579fe'},
        {transform:'translate('+dx*.5+'px,'+(dy*.5-10)+'px) scale(.86)',offset:.5},
        {transform:'none'}
      ],350,delay+n*32,'cubic-bezier(.35,0,.22,1)');
    }
  }
  function allocate(choice) {
    if(previous===choice && rows[0].querySelector('.filled'))return;
    rows.forEach(row=>row.getAnimations({subtree:true}).forEach(a=>a.cancel()));
    const balances = [choice===1 ? 2 : 8, choice===2 ? 4 : 10, choice ? 6 : 0];
    rows.forEach((row,i) => {
      row.querySelector('output').value=String(balances[i]);
      row.querySelectorAll('div span').forEach((unit,j)=>unit.classList.toggle('filled',j<balances[i]));
    });
    if(!reduced.matches && previous!==choice) {
      if(previous) transfer(2,previous-1,0);
      if(choice) transfer(choice-1,2,previous?145:0);
    }
    previous=choice;
    $('#stock-result').textContent = choice ?
      'Six units from '+(choice===1?'A':'B')+' are set aside. The other 12 are available.' :
      'All 18 units are available. Choose a source to set six aside.';
  }
  segment('source-choice',allocate);
  allocate(0);
}
