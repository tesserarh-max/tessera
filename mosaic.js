/* Living mosaic behind the hero. Colours follow the legend: green hidden, terracotta exposed, gold protected.
   A scan wave crosses the wall and turns exposed tiles gold. Tiles answer the pointer, taps and scan results. */
window.Mosaic=function(box){
 const IDLE=[42,38,34],DIM=[53,47,41],COL={green:[47,174,134],red:[217,119,75],gold:[226,178,90]};
 const still=matchMedia('(prefers-reduced-motion:reduce)');
 const hero=box.parentElement,cv=document.createElement('canvas'),g=cv.getContext('2d');
 box.style.display='block';cv.style.cssText='display:block;width:100%;height:100%';box.append(cv);
 let W=0,H=0,S=44,cols=0,rows=0,T=[],waves=[],runs=[],ptr=null,raf=0,seen=true,last=0,nextTw=0,nextWave=1200,nextRun=600;
 const rnd=n=>Math.floor(Math.random()*n),mix=(a,b,k)=>a+(b-a)*k;
 const pick=()=>{const r=Math.random();return r<.42?COL.green:r<.74?COL.red:COL.gold};
 const tile=()=>{const lit=Math.random()<.17;return{b:Math.random()<.45?DIM:IDLE,c:pick(),a:lit?.95:0,to:lit?.95:0,v:.9+Math.random()*1.4,h:0,p:Math.random()*6.28}};
 function size(){const w=box.clientWidth,h=box.clientHeight;if(!w||(w===W&&h===H))return;
  const oc=cols,or=rows,old=T,d=Math.min(devicePixelRatio||1,2);W=w;H=h;cols=Math.max(9,Math.round(w/46));S=w/cols;rows=Math.ceil(h/S);
  T=Array.from({length:cols*rows},(_,i)=>{const x=i%cols,y=(i-x)/cols;return x<oc&&y<or?old[y*oc+x]:tile()});
  runs=[];cv.width=Math.round(w*d);cv.height=Math.round(h*d);g.setTransform(d,0,0,d,0,0);draw(0)}
 function draw(t){g.clearRect(0,0,W,H);
  for(let i=0;i<T.length;i++){const q=T[i],x=i%cols,y=(i-x)/cols;
   const breathe=still.matches?1:.86+.14*Math.sin(t/900+q.p),a=q.a*breathe,l=Math.min(1,q.h);
   // a lifted tile that is not lit warms up a little instead of flashing
   const r=mix(mix(q.b[0],q.c[0],a),255,l*(.06+a*.22)),gr=mix(mix(q.b[1],q.c[1],a),222,l*(.06+a*.22)),b=mix(mix(q.b[2],q.c[2],a),180,l*(.05+a*.2));
   const s=S-4+l*3,o=(S-s)/2,px=x*S+o,py=y*S+o-l*2;
   if(l>.05){g.fillStyle='rgba(0,0,0,'+l*.45+')';g.fillRect(px+1,py+3+l*2,s,s)}
   g.fillStyle='rgb('+(r|0)+','+(gr|0)+','+(b|0)+')';g.beginPath();g.roundRect?g.roundRect(px,py,s,s,2.5):g.rect(px,py,s,s);g.fill();
   if(a>.08){g.fillStyle='rgba(255,255,255,'+a*.16+')';g.fillRect(px+2,py+1,s-4,1.5)}}}
 function step(t,dt){
  // tiles light up and fade, about one in six lit
  if(t>nextTw){nextTw=t+90;const n=Math.max(1,Math.round(T.length/420));for(let k=0;k<n;k++){const q=T[rnd(T.length)];if(q.to>.1)q.to=0;else if(Math.random()<.23){q.c=pick();q.to=.75+Math.random()*.25}}}
  if(t>nextWave){nextWave=t+6500;waves.push({x:-2,y:rnd(rows),r:0,v:cols/3.4,max:cols+rows,scan:true})}
  if(t>nextRun){nextRun=t+1500+Math.random()*1400;if(runs.length<4){const d=Math.random()<.5?1:-1;runs.push({x:d>0?0:cols-1,y:rnd(rows),dx:d,dy:0,n:0,c:pick()})}}
  for(const w of waves){const r0=w.r;w.r+=w.v*dt;
   for(let i=0;i<T.length;i++){const x=i%cols,y=(i-x)/cols,d=w.scan?x-w.x+Math.abs(y-w.y)*.35:Math.hypot(x-w.x,y-w.y);
    if(d>=r0&&d<w.r){const q=T[i];q.h=Math.max(q.h,w.scan?.6:.95);
     if(w.scan){if(q.c===COL.red&&q.to>.1)q.c=COL.gold}
     else if(w.c){if(Math.random()<w.share){q.c=w.c;q.to=.95}else q.to=0}
     else if(q.to<.1&&Math.random()<.3){q.c=pick();q.to=.85}}}}
  waves=waves.filter(w=>w.r<w.max);
  for(const r of runs){r.n-=dt;if(r.n>0)continue;r.n=.085;const q=T[r.y*cols+r.x];if(q){q.c=r.c;q.a=Math.max(q.a,.9);q.to=0;q.h=Math.max(q.h,.5)}
   if(r.dy){r.dy=0;r.x+=r.dx}else if(Math.random()<.22){r.dy=Math.random()<.5?1:-1;if(r.y+r.dy<0||r.y+r.dy>=rows)r.dy*=-1;r.y+=r.dy}else r.x+=r.dx}
  runs=runs.filter(r=>r.x>=0&&r.x<cols);
  for(let i=0;i<T.length;i++){const q=T[i];q.a+=(q.to-q.a)*Math.min(1,dt*q.v*1.6);q.h*=Math.exp(-dt*2.6);
   if(ptr){const x=i%cols,y=(i-x)/cols,d=Math.hypot((x+.5)*S-ptr.x,(y+.5)*S-ptr.y)/S;if(d<2.6){const k=1-d/2.6;q.h=Math.max(q.h,k);if(q.to<.1&&Math.random()<k*dt*2.2){q.c=pick();q.to=.9}}}}}
 function loop(t){raf=requestAnimationFrame(loop);if(t-last<30)return;const dt=Math.min(.1,(t-last)/1000);last=t;step(t,dt);draw(t)}
 function run(){const on=seen&&!document.hidden&&!still.matches;if(on&&!raf){last=performance.now();raf=requestAnimationFrame(loop)}else if(!on&&raf){cancelAnimationFrame(raf);raf=0}}
 const at=e=>{const r=box.getBoundingClientRect();return{x:e.clientX-r.left,y:e.clientY-r.top}};
 hero.addEventListener('pointermove',e=>{if(e.pointerType==='mouse')ptr=at(e)},{passive:true});
 hero.addEventListener('pointerleave',()=>ptr=null);
 hero.addEventListener('pointerdown',e=>{if(still.matches||e.target.closest('a,button,input'))return;const p=at(e);if(waves.length<6)waves.push({x:p.x/S-.5,y:p.y/S-.5,r:0,v:15,max:7})},{passive:true});
 new ResizeObserver(size).observe(box);new IntersectionObserver(e=>{seen=e[e.length-1].isIntersecting;run()}).observe(hero);
 document.addEventListener('visibilitychange',run);still.addEventListener('change',()=>{run();draw(0)});
 size();run();
 /* a scan result spreads from the middle in its own colour */
 return{paint(name,share){const c=COL[name];
  if(still.matches){for(const q of T){const on=Math.random()<share;if(on)q.c=c;q.a=q.to=on?.95:0}draw(0);return}
  waves.push({x:cols/2,y:rows/2,r:0,v:cols/1.6,max:cols+rows,c,share})}};
};
