(()=>{
const {sin,cos,min,max,PI,exp,abs}=Math,rad=PI/180
const stage=$('.stage'),hero=$('.hero'),position=$('.position'),routes=$('#routes'),g=routes.getContext('2d'),control=$('#motion')
let earth=$('#earth'),gl=earth.getContext('webgl',{alpha:true,antialias:false,premultipliedAlpha:false,preserveDrawingBuffer:true})
const map=new Image();map.src='map.png'
let drawEarth,w,h,scale,mobile,headingBottom,delta,summaryEnd,progress=0,clock=0,last=0,paused=reduced,region=0,target=0,dirty=true
const smooth=t=>{t=max(0,min(1,t));return t*t*(3-2*t)}
const lerp=(a,b,t)=>a+(b-a)*t
function shader(){
 const program=gl.createProgram()
 function add(type,src){
  const sh=gl.createShader(type);gl.shaderSource(sh,src);gl.compileShader(sh)
  if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh))
  gl.attachShader(program,sh)
 }
 add(gl.VERTEX_SHADER,'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}')
 add(gl.FRAGMENT_SHADER,`
 precision highp float;
 uniform vec2 center;
 uniform float radius,longitude,tilt;
 uniform sampler2D tex;
 const float pi=3.14159265;
 void main(){
 vec2 p=(gl_FragCoord.xy-center)/radius;
 float d=length(p);
 if(d>1.0){
  float edge=d-1.;
  float power=0.65*exp(-edge*60.)+0.16*exp(-edge*12.);
  gl_FragColor=vec4(mix(vec3(.29,.58,1.),vec3(.96,.99,1.),exp(-edge*95.)),power);
  return;
 }
 float z=sqrt(max(0.,1.-dot(p,p)));
 vec3 n=vec3(p,z);
 float lat=asin(clamp(p.y*cos(tilt)+z*sin(tilt),-1.,1.));
 float lon=atan(p.x,z*cos(tilt)-p.y*sin(tilt))+longitude;
 vec2 uv=vec2(.5+lon/(2.*pi),.5-lat/pi);
 vec3 m=texture2D(tex,uv).rgb;
 float light=clamp(.43+.58*dot(n,normalize(vec3(-.65,.74,.25))),0.,1.);
 vec3 ocean=mix(vec3(.018,.105,.39),vec3(.32,.61,1.),light);
 ocean+=vec3(.16,.18,.17)*pow(light,5.);
 float shine=pow(max(0.,dot(n,normalize(vec3(-.45,.67,.66)))),12.);
 ocean+=shine*vec3(.28,.23,.12);
 vec2 line=abs(fract(vec2(lon,lat)*12./pi+.5)-.5);
 float grid=1.-smoothstep(.0,.004,min(line.x,line.y)*radius/1100.);
 ocean+=grid*vec3(.11,.12,.09);
 vec3 land=mix(vec3(.25,.46,.81),vec3(.965,.985,1.),smoothstep(.06,.92,light));
 land+=vec3(.04,.05,.03)*shine;
 land-=vec3(.18,.14,.06)*(m.b-m.r);
 float shadow=texture2D(tex,uv-vec2(.00075,.0016)).g;
 ocean*=1.-shadow*.48;
 vec3 col=mix(ocean,land,m.b);
 col+=vec3(.15,.12,.05)*(m.b-m.g);
 float rim=pow(1.-z,3.6);
 col=mix(col,vec3(.89,.97,1.),rim*.98);
 col+=.028*(fract(sin(dot(floor(gl_FragCoord.xy),vec2(12.9898,78.233)))*43758.5453)-.5);
 gl_FragColor=vec4(col,1.);
 }`)
 gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error('shader link')
 gl.useProgram(program)
 gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW)
 const a=gl.getAttribLocation(program,'p');gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,2,gl.FLOAT,false,0,0)
 gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,map)
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE)
 gl.generateMipmap(gl.TEXTURE_2D)
 const [center,radius,longitude,tilt]=['center','radius','longitude','tilt'].map(n=>gl.getUniformLocation(program,n))
 return (x,y,r,lon,lat)=>{
 gl.viewport(0,0,earth.width,earth.height)
 gl.uniform2f(center,x*scale,(h-y)*scale);gl.uniform1f(radius,r*scale);gl.uniform1f(longitude,lon);gl.uniform1f(tilt,lat)
 gl.drawArrays(gl.TRIANGLES,0,3)
 }
}
function software(){
 const ctx=earth.getContext('2d'),src=document.createElement('canvas');src.width=4096;src.height=2048
 const t=src.getContext('2d');t.drawImage(map,0,0);const pixels=t.getImageData(0,0,4096,2048).data
 const surface=document.createElement('canvas'),c=surface.getContext('2d')
 let key='',idx,shade,im,previousShift=-1
 return (x,y,r,lon,lat)=>{
 const res=abs(min(scrollY/delta,1)-progress)>.005?min(.94,630/w):min(1.65,1480/w),left=max(0,Math.floor(x-r)),top=max(0,Math.floor(y-r)),W=Math.ceil((min(w,x+r)-left)*res),H=Math.ceil((min(h,y+r)-top)*res)
 if(W<=0||H<=0)return
 const id=[x,y,r,lat,w,h,res].join('/')
 if(id!==key){
 previousShift=-1;key=id;surface.width=W;surface.height=H;im=c.createImageData(W,H);idx=new Int32Array(W*H);shade=new Float32Array(W*H)
 for(let j=0,k=0;j<H;j++)for(let i=0;i<W;i++,k++){
 const a=(left+i/res-x)/r,b=(y-top-j/res)/r,z2=1-a*a-b*b
 if(z2<0){idx[k]=-1;continue}
 const z=Math.sqrt(z2),u=Math.atan2(a,z*cos(lat)-b*sin(lat)),v=Math.asin(b*cos(lat)+z*sin(lat))
 idx[k]=(min(2047,Math.floor((.5-v/PI)*2048))<<12)+(Math.floor((.5+u/PI/2)*4096)&4095)
 shade[k]=min(1,max(0,.42-.4*a+.47*b+.1*z))+.6*(1-z)**5
 }}
 let shift=Math.round(lon*4096/PI/2);if(shift===previousShift)return;previousShift=shift
 for(let k=0;k<idx.length;k++){let q=idx[k];if(q<0)continue
 const raw=((q&~4095)+((q+shift)&4095))*4,L=shade[k],m=(pixels[raw]+pixels[raw+2])/510,j=k*4
 im.data[j]=3+87*L+m*(77+91*L);im.data[j+1]=33+124*L+m*(78+27*L);im.data[j+2]=112+145*L+m*45;im.data[j+3]=255}
 c.putImageData(im,0,0);ctx.setTransform(scale,0,0,scale,0,0);ctx.clearRect(0,0,w,h);const halo=ctx.createRadialGradient(x,y,r*.94,x,y,r*1.14)
 halo.addColorStop(0,'#ffffff00');halo.addColorStop(.37,'#5592fb50');halo.addColorStop(1,'#5592fb00');ctx.fillStyle=halo;ctx.fillRect(0,0,w,h)
 ctx.drawImage(surface,left,top,W/res,H/res)
 const edge=ctx.createRadialGradient(x,y,r*.94,x,y,r*1.005)
 edge.addColorStop(0,'#ffffff00');edge.addColorStop(.78,'#ffffff27');edge.addColorStop(.93,'#ffffffca');edge.addColorStop(1,'#ffffff00');ctx.fillStyle=edge;ctx.fillRect(0,0,w,h)
 }
}
function resize(){
 w=stage.clientWidth;h=stage.clientHeight;mobile=w<=850;scale=min(devicePixelRatio,2,2200/w)
 for(const cv of [earth,routes]){cv.width=Math.round(w*scale);cv.height=Math.round(h*scale)}
 g.setTransform(scale,0,0,scale,0,0)
 headingBottom=hero.offsetTop+hero.offsetHeight;summaryEnd=$('.summary').offsetTop+$('.summary').offsetHeight
 delta=$('#home').offsetHeight-h;dirty=true
}
new ResizeObserver(resize).observe(stage)
document.fonts.ready.then(resize)
resize()
function toggle(){
 control.setAttribute('aria-label',paused?'Resume globe rotation':'Pause globe rotation')
 $('#motion path').setAttribute('d',paused?'M5 2L15 9 5 16Z':'M5 3h2.8v12H5zM10.2 3H13v12h-2.8z')
}
toggle();control.onclick=()=>{paused=!paused;toggle();dirty=true}
const balances=[['$24,640,000','16 accounts · 5 banks',-80],['€18,420,000','12 accounts · 3 banks',12],['S$9,805,000','8 accounts · 4 banks',108]]
all('.selector button').forEach((b,i)=>b.onclick=()=>{
 all('.selector button').forEach(n=>n.setAttribute('aria-pressed',n===b))
 $('#amount').textContent=balances[i][0];$('#accounts').textContent=balances[i][1]
 target=balances[i][2]+80;while(target-region>180)target-=360;while(target-region< -180)target+=360
 dirty=true
})
const cities=[[-.1,51.5],[55.3,25.2],[72.8,19],[104,1.3],[-74,40.7],[139,35],[2.35,48.9],[8.6,50.1],[-46,-23],[-122,38],[151,-34],[28,-26],[116.4,39.9],[-3.7,40.4],[37.6,55.7],[103,31],[121,25],[-87,42],[18,59],[-99,19]].map(([x,y])=>[sin(x*rad)*cos(y*rad),sin(y*rad),cos(x*rad)*cos(y*rad)])
const paths=[[0,1,.123],[0,4,.18],[1,3,.14],[7,2,.19],[1,11,.12],[3,5,.1],[4,8,.13],[9,4,.13],[8,13,.15],[6,13,.045],[12,3,.09],[5,10,.16],[12,14,.14],[0,18,.09],[2,15,.13],[17,19,.1],[16,10,.1],[4,13,.11],[13,1,.08]].map(([i,j,ht])=>Array.from({length:81},(_,k)=>{
 let t=k/80,v=cities[i].map((a,n)=>lerp(a,cities[j][n],t)),s=(1+4*t*(1-t)*ht)/Math.hypot(...v)
 return v.map(n=>n*s)
}))
function overlay(x,y,r,lon,lat,p){
 const a=sin(lon),b=cos(lon),c=sin(lat),d=cos(lat)
 function project([u,v,z]){let q=u*a+z*b;return [x+(u*b-z*a)*r,y+(q*c-v*d)*r,q*d+v*c]}
 function dot(X,Y,s,color){g.fillStyle=color;g.beginPath();g.arc(X,Y,s,0,PI*2);g.fill()}
 g.clearRect(0,0,w,h)
 paths.forEach((path,i)=>{
 let started=false,orb=null
 g.beginPath()
 for(let j=0;j<path.length;j++){
 const [X,Y,Z]=project(path[j])
 if(Z<0&&(X-x)**2+(Y-y)**2<r*r){started=false;continue}
 if(started)g.lineTo(X,Y);else g.moveTo(X,Y)
 started=true
 if(j===Math.floor((clock*.16+i*.276)%1*80))orb=[X,Y]
 }
 g.lineWidth=mobile?1:1.35;g.strokeStyle='rgba(255,255,255,.93)';g.shadowColor='#2463d5';g.shadowBlur=4;g.stroke();g.shadowBlur=0
 if(orb){dot(...orb,5,'#ffffff44');dot(...orb,2.4,'white')}
 })
 cities.forEach((city,i)=>{
 let [X,Y,Z]=project(city);if(Z<.08||Y>h+20||X<-20||X>w+20)return
 let s=(mobile?3:4)*(i===0||i===1||i===4||i===3?1.35:.85)
 dot(X,Y,s*2.5,'#155bdf25');dot(X,Y,s+1.7,'white');dot(X,Y,s,'#1256e6')
 })
}
function render(now){
 requestAnimationFrame(render)
 let dt=min(.08,(now-last)/1000);last=now
 if(document.hidden||scrollY>delta+h)return
 const raw=min(1,max(0,scrollY/delta)),auto=!paused&&scrollY<delta+h*.8
 if(!dirty&&abs(raw-progress)<.0001&&abs(region-target)<.01&&!auto)return
 const follow=1-exp(-dt*12)
 progress=abs(raw-progress)<.0001||reduced?raw:lerp(progress,raw,follow)
 region=abs(region-target)<.01||reduced?target:lerp(region,target,1-exp(-dt*6))
 if(!paused)clock+=dt
 dirty=false
 const p=smooth(progress/.92),out=smooth(progress/.3),enter=smooth((progress-.43)/.42)
 hero.style.opacity=1-out;hero.style.transform='translate3d(0,'+(reduced?0:-out*62)+'px,0)';hero.inert=out>.94
 position.style.opacity=enter;position.style.transform='translate3d(0,'+(reduced?0:(1-enter)*55)+'px,0)';position.style.pointerEvents=enter>.6?'auto':'none';position.inert=enter<.6
 $('#sky').style.opacity=1-p*.88
 const startR=mobile?max(w*.91,h*.53):max(w*.677,h*.85)
 const endR=mobile?min(w*.405,(h-summaryEnd)*.405):min(w*.215,h*.33)
 const r=lerp(startR,endR,p)
 const x=lerp(w*.5,mobile?w*.5:w*.735,p)
 const top=lerp(headingBottom+max(58,(h-headingBottom)*.19),mobile?summaryEnd+(h-summaryEnd)*.49-endR:h*.53-endR,p)
 const y=top+r
 const lon=(lerp(31+sin(clock*.073)*10,-80+region,reduced?(p<.5?0:1):p))*rad,lat=lerp(-11,26,p)*rad
 if(drawEarth){
  if(reduced){
   const fade=1-smooth((progress-.16)/.18)+smooth((progress-.34)/.23)
   earth.style.opacity=routes.style.opacity=fade
   if(progress<.34){drawEarth(w*.5,headingBottom+max(58,(h-headingBottom)*.19)+startR,startR,31*rad,-11*rad);overlay(w*.5,headingBottom+max(58,(h-headingBottom)*.19)+startR,startR,31*rad,-11*rad,0)}
   else{const ex=mobile?w*.5:w*.735,ey=mobile?summaryEnd+(h-summaryEnd)*.49:h*.53;drawEarth(ex,ey,endR,(-80+region)*rad,26*rad);overlay(ex,ey,endR,(-80+region)*rad,26*rad,1)}
  }else{drawEarth(x,y,r,lon,lat);overlay(x,y,r,lon,lat,p)}
 }
}
map.decode().then(()=>{
 try{if(gl)drawEarth=shader()}catch(err){console.warn(err)}
 if(!drawEarth){if(gl){let replacement=earth.cloneNode();earth.replaceWith(replacement);earth=replacement}drawEarth=software()}
 dirty=true
})
requestAnimationFrame(render)
})()
