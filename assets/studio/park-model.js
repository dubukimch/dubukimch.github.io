/* Four destinations share the city's street grid, raised railway and pavement. */
(() => {
  "use strict";
  const {Mesh}=window.ParkArt, TAU=Math.PI*2;
  const cream="#fff0ce", pine="#296957", iron="#345562", gold="#efac48", tile="#df654c", blue="#6291a5", dark="#283c48", mint="#93c798";
  const bearing=.44;
  function layout(narrow) {
    const blocks=narrow?[[-9.4,-10.25],[1.1,-5.3],[1.1,6.6],[11.15,12.75]]:[[-11.6,0],[0,-9.2],[11.6,0],[0,9.2]];
    return blocks.map(([x,z])=>[x,0,z]);
  }
  const glow=(color,channel)=>({color,glow:channel});
  const asphalt={color:"#555760",finish:1},stone=color=>({color,finish:2});
  const cladding=color=>({color,finish:3}),foliage=color=>({color,finish:4});
  const litGlass=glow("#729495",1),bulb=glow("#fff0c1",2),redLamp=glow("#d86450",3),tramGlass=glow("#648c94",5);
  function roundRect(x,z,w,d,r){
    const points=[];for(const [cx,cz,a] of [[w/2-r,-d/2+r,-90],[w/2-r,d/2-r,0],[-w/2+r,d/2-r,90],[-w/2+r,-d/2+r,180]]){
      for(let j=0;j<=5;j++){const theta=(a+j*18)*Math.PI/180;points.push([x+cx+r*Math.cos(theta),z+cz+r*Math.sin(theta)])}}
    return points;
  }
  function make(narrow) {
    const positions=layout(narrow), mesh=new Mesh(),moving=[],ground=.66;
    const solid=(...args)=>mesh.box(...args);
    const pipe=(from,to,r,color,sides=10)=>mesh.tube(from,to,r,color,sides);
    const bush=(x,z,size=1)=>{mesh.tube([x,ground,z],[x,ground+1.25*size,z],.105*size,"#806c50",7);mesh.ball(x,ground+1.15*size,z,.67*size,.9*size,.62*size,foliage("#75aa6f"),10,6);mesh.ball(x-.18*size,ground+1.58*size,z-.06*size,.45*size,.56*size,.46*size,foliage("#91b776"),9,5)};
    const fir=(x,z,s=1)=>{mesh.tube([x,.63,z],[x,1.4*s,z],.11*s,"#7e6855",8);for(let i=0;i<3;i++)mesh.tube([x,.8+i*.44*s,z],[x,1.83*s+i*.38*s,z],(.62-i*.105)*s,foliage(["#4e8879","#5b9780","#78a487"][i]),9,.02)};
    function bench(x,z){
      for(const a of [-.43,.43])solid(x+a,.65,z,.12,.26,.34,iron);
      for(const d of [-.13,.1])solid(x,.91,z+d,1.08,.09,.17,"#ae7852");
      solid(x,1.13,z-.18,1.05,.13,.11,"#c08b63");
    }
    function lamp(x,z){pipe([x,.65,z],[x,1.66,z],.045,iron);mesh.ball(x,1.74,z,.14,.16,.14,bulb,8,4);mesh.lightPool(x,.713,z,.75,.6)}
    function fence(x,z,len){
      const y=ground;for(let i=0;i<=Math.round(len/.6);i++)solid(x-len/2+i*len/Math.round(len/.6),y,z,.065,.55,.07,cream);
      for(const h of [.19,.41])solid(x,y+h,z,len,.055,.065,cream);
    }
    function parcel(i,w,d,paving){
      const [x,,z]=positions[i];mesh.place(x,0,z);
      mesh.slab(roundRect(0,0,w,d,.28),.56,ground,"#a6a49b","#c1bfb0");
      mesh.slab(roundRect(0,0,w-.47,d-.47,.22),ground,ground+.035,stone(paving));
    }
    function windows(x,z,w,y,cols){
      for(let i=0;i<cols;i++){const xx=x-w/2+(i+.5)*w/cols;solid(xx,y,z,w/cols-.14,.74,.055,i===1?"#52767b":litGlass);solid(xx,y+.33,z+.035,w/cols-.14,.06,.035,cream);solid(xx,y,z+.035,.055,.74,.035,cream);}
    }
    function awning(x,y,z,w,color){
      solid(x,y-.12,z,w,.14,.86,cream);for(let i=0;i<10;i++)solid(x-w/2+(i+.5)*w/10,y,z,w/10+.006,.09,.88,i%2?cream:color);
    }
    function roof(x,y,z,w,d,rise,color){
      const p=(a,b,c)=>mesh.point(a,b,c);
      const ax=x-w/2,bx=x+w/2,az=z-d/2,bz=z+d/2;
      mesh.quad(p(ax,y,bz),p(bx,y,bz),p(bx,y+rise,z),p(ax,y+rise,z),color);
      mesh.quad(p(ax,y+rise,z),p(bx,y+rise,z),p(bx,y,az),p(ax,y,az),color);
      mesh.tri(p(bx,y,bz),p(bx,y,az),p(bx,y+rise,z),cream);mesh.tri(p(ax,y,az),p(ax,y,bz),p(ax,y+rise,z),cream);
    }
    // The process hall has clerestories, an overhead crane and a pair of banded chimneys.
    parcel(0,8.9,6.85,"#cdb9a1");
    solid(-.65,.7,-.05,4.65,2.15,2.75,cladding("#cf9d74"));
    for(let i=0;i<3;i++){const off=-1+i*1.02;roof(-.65,2.84,off,4.9,1.12,.55,cladding(blue));solid(-.65,2.82,off+.47,4.62,.17,.1,"#accbd1")}
    solid(-.64,1.12,1.33,4.69,.1,.07,cream);windows(-.65,1.35,4.5,1.65,5);
    solid(.89,.72,1.40,.86,.88,.075,iron);awning(.9,1.70,1.60,1.20,gold);
    for(let i=0;i<2;i++){const xx=-2.25+i*1.38,zz=-1.98,ht=i?4.55:5.5;
      mesh.tube([xx,.7,zz],[xx,ht,zz],.49,"#b8795e",16,.32);
      for(const f of [.65,.81,.95])mesh.tube([xx,ht*f,zz],[xx,ht*f+.21,zz],.4-.06*f,cream,16);
      mesh.tube([xx,ht,zz],[xx,ht+.12,zz],.4,iron,18);mesh.tube([xx,ht+.12,zz],[xx,ht+.13,zz],.28,dark,18);
    }
    for(const z of [-1.55,-.3]){mesh.tube([2.15,.73,z],[2.15,2.02,z],.6,"#95b4af",16);mesh.ball(2.15,2,z,.61,.22,.61,"#d4d9bf",16,5);pipe([2.15,1.33,z],[3.05,1.33,z],.11,blue);pipe([3.05,.72,z],[3.05,1.33,z],.11,blue);}
    for(const xx of [1.48,3.12]){solid(xx,.7,1.68,.16,2.1,.20,gold);pipe([xx,.87,1.69],[xx+(xx<2?.42:-.42),2.54,1.69],.065,iron);}
    solid(2.3,2.70,1.68,2.12,.24,.28,gold);pipe([2.28,2.58,1.68],[2.28,1.68,1.68],.036,iron);solid(2.29,1.48,1.68,.32,.24,.26,tile);
    for(let i=0;i<3;i++){solid(-2.4+i*.75,.70,2.13,.62,.4,.53,i===1?gold:blue);solid(-2.4+i*.75,.89,2.13,.66,.06,.56,cream)}
    bush(-3.5,1.75,.85);fir(3.5,-1.78,.95);lamp(3.2,2.2);fence(-.85,2.84,3.3);
    // Collaborative studio: a glass growing house paired with a rounded sound pavilion.
    parcel(1,7.9,6.35,"#dfc6ab");
    solid(.85,.7,-.1,3.6,1.52,2.75,"#74b8a6");roof(.85,2.22,-.1,3.84,2.91,1.15,"#a7d8ca");
    for(let i=0;i<6;i++)solid(-.71+i*.62,.79,1.28,.52,1.36,.02,i%3===1?"#74b69f":glow("#8bc3aa",1));
    for(const xx of [-1.02,-.4,.22,.84,1.46,2.08,2.72]){
      solid(xx,.72,1.28,.07,1.51,.075,cream);solid(xx,.72,-1.51,.07,1.52,.08,cream);
      pipe([xx,2.23,-1.52],[xx,3.41,-.1],.048,cream);pipe([xx,3.41,-.1],[xx,2.23,1.32],.048,cream);}
    solid(.85,1.40,1.29,3.78,.08,.08,cream);solid(.85,2.22,1.29,3.83,.11,.12,cream);solid(.87,3.38,-.1,3.89,.09,.12,cream);
    mesh.tube([-2.08,.70,.07],[-2.08,2.06,.07],1.0,"#dc987c",20);mesh.tube([-2.08,2.05,.07],[-2.08,2.18,.07],1.19,cream,24);
    mesh.ball(-2.08,2.13,.07,1.12,.67,1.12,"#dc8673",20,8);mesh.ball(-2.08,2.83,.07,.1,.17,.1,gold,8,5);
    for(let i=0;i<5;i++){const hh=[.2,.4,.64,.37,.25][i];solid(-2.08+(i-2)*.15,1.3-.5*hh,1.05,.082,hh,.07,bulb)}
    for(let j=0;j<2;j++){solid(-.55+j*1.75,.72,2.08,1.53,.12,.53,"#9e7658");for(let k=0;k<6;k++)mesh.ball(-1.12+j*1.75+k*.23,.90,2.08,.16,.21,.14,pine,7,4)}
    bush(-2.84,-1.71,.94);fir(3.13,.76,1.05);bench(-1.95,2.18);lamp(2.83,1.85);
    // Arcade midway: articulated observation wheel, striped roundabout and roller-coaster track.
    parcel(2,8.5,7.0,"#dfc3ab");
    const wheelAt=[-.72,3.65,-.58],radius=2.40;
    for(const zz of [-1.05,-.17])for(const sign of [-1,1])pipe([-.72+sign*1.36,.70,zz],[wheelAt[0],wheelAt[1],zz],.12,"#739792");
    solid(-.72,.70,-.57,3.35,.23,1.78,"#d59c7b");
    const wheel=new Mesh(),seat=new Mesh();
    for(let k=0;k<14;k++){
      const a=TAU*k/14,b=TAU*(k+1)/14,coords=(t,z,r)=>[Math.cos(t)*r,Math.sin(t)*r,z];
      for(const z of [-.32,.32]){wheel.tube(coords(a,z,radius),coords(b,z,radius),.083,tile,8);wheel.tube([0,0,z],coords(a,z,radius),.045,cream,7);}
      wheel.tube(coords(a,-.32,radius),coords(a,.32,radius),.055,gold,7);
      wheel.ball(...coords(a,.36,radius),.09,.09,.09,bulb,6,3);
    }
    wheel.tube([0,0,-.54],[0,0,.53],.26,gold,12);
    seat.box(0,-.43,0,.52,.28,.56,"#c65548");seat.box(0,-.16,.02,.56,.07,.58,cream);
    for(const x of [-.22,.22])seat.tube([x,-.16,0],[0,.06,0],.027,iron,6);
    const center=mesh.point(...wheelAt);moving.push({kind:"wheel",mesh:wheel,center},{kind:"seats",mesh:seat,center,radius});
    const cx=1.7,cz=1.36;mesh.tube([cx,.7,cz],[cx,.94,cz],1.04,"#be775e",24);pipe([cx,.93,cz],[cx,2.3,cz],.13,gold);
    for(let i=0;i<12;i++){
      const a=i*TAU/12,b=(i+1)*TAU/12,color=i%2?cream:tile;
      mesh.tri(mesh.point(cx,2.68,cz),mesh.point(cx+1.32*Math.cos(b),2.12,cz+1.32*Math.sin(b)),mesh.point(cx+1.32*Math.cos(a),2.12,cz+1.32*Math.sin(a)),color);
      if(i%2===0){const xx=cx+.78*Math.cos(a),zz=cz+.78*Math.sin(a);pipe([xx,.94,zz],[xx,2.13,zz],.045,gold);mesh.ball(xx,1.32,zz,.25,.14,.14,i%4?pine:tile,7,4);}
    }
    mesh.ball(cx,2.72,cz,.1,.17,.1,bulb);bench(-1.85,2.14);bush(-3.2,1.72,.86);lamp(.06,2.56);
    for(let i=0;i<32;i++){
      const track=t=>[3.03+.53*Math.cos(t),1.34+.41*Math.cos(t*2),-1.18+1.27*Math.sin(t)];
      const a=track(TAU*i/32),b=track(TAU*(i+1)/32);pipe(a,b,.067,tile,7);if(i%4===0)pipe([a[0],.69,a[2]],a,.07,blue,7);}
    // The neighbourhood cinema keeps its outdoor screen and ticket kiosk.
    parcel(3,7.45,6.1,"#dbc5ad");
    for(const x of [-2.05,2.05]){solid(x,.68,-1.05,.2,3.25,.22,iron);pipe([x,.72,-1.97],[x,3.12,-1.07],.07,iron)}
    solid(0,1.37,-1.07,4.74,2.60,.24,iron);solid(0,1.52,-.928,4.43,2.3,.06,"#405577");
    const p=(x,y)=>mesh.point(x,y,-.885);mesh.tri(p(-2.14,1.57),p(.83,1.57),p(-.67,3.18),glow("#96bdba",5));mesh.tri(p(-.69,1.57),p(2.15,1.57),p(.91,2.85),"#638e8a");mesh.tube([1.25,3.2,-.91],[1.25,3.2,-.85],.31,bulb,24);
    for(let row=0;row<3;row++)for(let col=0;col<4;col++){
      const x=-1.69+1.06*col,z=-.02+row*.63;solid(x,.73,z,.78,.24,.4,"#a36b50");solid(x,.89,z+.18,.81,.4,.10,row%2?"#d09168":"#bc7359");
    }
    solid(2.38,.7,1.44,1.03,1.07,.98,"#c37561");awning(2.38,1.82,1.51,1.28,tile);
    bush(-2.76,-1.23,1.11);fir(2.88,-1.61,.94);lamp(-2.78,1.4);
    mesh.place(0,0,0);
    const streetX=narrow?[-27,-15.0,-4.15,6.35,16.4,27]:[-29,-17.4,-5.8,5.8,17.4,29];
    const streetZ=narrow?[-28,-16.4,.0,18.1,29]:[-23,-13.8,-4.6,4.6,13.8,23];
    const railwayZ=narrow?0:-4.6;
    const roadY=.45,walkY=.58,lane=narrow?.48:.64, halfStreet=narrow?.9:1.12;
    const curb=stone("#b9b3a9"),pavement=stone("#d0c7b9"),paint="#e7d9b4";
    solid(0,-.35,0,170,.79,170,"#999497",asphalt);

    function pane(x,y,z,w,h,material,east=false){
      const a=east?[x,y,z-w/2]:[x-w/2,y,z],b=east?[x,y+h,z-w/2]:[x+w/2,y,z];
      const c=east?[x,y+h,z+w/2]:[x+w/2,y+h,z],d=east?[x,y,z+w/2]:[x-w/2,y+h,z];
      mesh.quad(a,b,c,d,material);
    }
    function boundedRandom(n){
      const v=Math.sin(n*57.113+17.1)*42516.923;return v-Math.floor(v);
    }
    const streetscape=["#bd9b83","#97a9a3","#aeb5ab","#c49a88","#a7a5a2","#d3bda0"];
    const sills=["#9b8171","#6b817e","#949487","#977767"];
    const protectedLots=positions.map(([x,,z],i)=>({x,z,w:[8.9,7.9,8.5,7.45][i]+.30,d:[6.85,6.35,7,6.1][i]+.32}));
    const exitX=narrow?-9.35:.30,exitZ=narrow?-4.0:.15;
    protectedLots.push({x:exitX,z:exitZ,w:3.25,d:2.65});
    function overlaps(x,z,w,d){return protectedLots.some(l=>Math.abs(x-l.x)<(w+l.w)/2&&Math.abs(z-l.z)<(d+l.d)/2)}
    function building(x,z,w,d,stories,seed){
      const tone=streetscape[seed%streetscape.length],trim=sills[seed%sills.length],h=.86+stories*.79,top=walkY+h;
      const style=seed%4,office=stories>2&&style===2;
      solid(x,walkY,z,w,h,d,cladding(office?"#667e86":tone));solid(x,top-.10,z,w+.13,.16,d+.13,"#c9c6af");solid(x,top+.06,z,w-.24,.09,d-.24,cladding(trim));
      if(style===0){
        const xx=x-.18*w,zz=z-.13*d;
        for(const k of [-.21,.21])solid(xx+k,top+.12,zz,.07,.32,.45,iron);
        mesh.tube([xx,top+.43,zz],[xx,top+1.07,zz],.39,"#a38365",12);
        for(const yy of [.50,.93])mesh.tube([xx,top+yy,zz],[xx,top+yy+.042,zz],.402,iron,12);
        mesh.tube([xx,top+1.08,zz],[xx,top+1.32,zz],.47,"#667977",12,.035);
      }else if(style===1){
        solid(x-.12,top+.15,z,w*.73,.69,d*.71,cladding(tone));solid(x-.12,top+.84,z,w*.77,.09,d*.76,cream);
        for(let j=0;j<3;j++)pane(x-.12+(j-1)*w*.19,top+.38,z+d*.355+.012,w*.12,.31,j===0?litGlass:"#688185");
      }else if(style===3&&stories<4){
        roof(x,top+.14,z,w+.12,d+.09,Math.min(.76,w*.23),cladding("#987c69"));
        solid(x+w*.24,top+.30,z-.17,.29,.64,.25,"#987057");
      }else{
        solid(x-w*.16,top+.15,z-.18,w*.38,.31,d*.36,"#acb2a8");solid(x-w*.16,top+.46,z-.18,w*.4,.07,d*.38,"#d3cdb8");
      }
      const cols=Math.max(2,Math.round(w/.69)),ends=Math.max(2,Math.round(d/.68));
      for(let f=0;f<stories;f++){
        const y=walkY+1.04+f*.79;
        const glazing=j=>{
          const variation=boundedRandom(seed*53+f*7+j);
          return variation>.45?{color:office?"#799ba6":"#729495",glow:office?5:1,strength:.40+variation*.55}:"#526b78";
        };
        for(let j=0;j<cols;j++)pane(x-w/2+(j+.5)*w/cols,y,z+d*.5+.008,w/cols*(office?.93:.60),office?.66:.39,glazing(j));
        for(let j=0;j<ends;j++)pane(x+w*.5+.008,y,z-d/2+(j+.5)*d/ends,d/ends*(office?.92:.57),office?.63:.39,glazing(j+cols),true);
        if(f%2===0)solid(x,y-.10,z+d*.5,w+.05,.065,.12,trim);
      }
      const sign=["#a65741","#457c76","#426a85","#b88643"][seed%4];
      for(let j=0;j<cols;j++)pane(x-w/2+(j+.5)*w/cols,walkY+.11,z+d*.5+.013,w/cols*.8,.56,j%2===0?litGlass:"#567a82");
      solid(x,walkY+.8,z+d*.5+.10,w+.08,.21,.31,sign);
      for(let j=0;j<3;j++)solid(x-.43+j*.31,walkY+.87,z+d*.5+.265,.23-j*.025,.045,.014,bulb);
      if(style===3)for(let j=0;j<8;j++)solid(x-w/2+(j+.5)*w/8,walkY+.70,z+d*.50+.24,w/8+.007,.085,.51,j%2?cream:sign);
      if(seed%6===0){solid(x+w*.32,walkY+1.0,z+d*.5+.18,.36,1.04,.25,sign);for(let j=0;j<3;j++)solid(x+w*.32,walkY+1.18+j*.26,z+d*.5+.312,.21,.092,.018,bulb)}
      if(stories>4&&seed%3===0){pipe([x,top+.15,z],[x,top+1.55,z],.032,iron,6);mesh.ball(x,top+1.55,z,.06,.06,.06,redLamp,6,3)}
    }
    // The entrance's glazed barrel roof, railing and metro roundel face the plaza.
    const ex=exitX,ez=exitZ;
    solid(ex,walkY+.002,ez,2.48,.042,1.97,"#676b6a");
    for(let i=0;i<7;i++)solid(ex,walkY+.045,ez+.86-i*.21,1.81,.015,.13,["#b2afa3","#aca99e","#938f86","#817e75","#72726c","#666c64","#575d5c"][i]);
    for(const sign of [-1,1]){
      solid(ex+sign*1.09,.60,ez,.21,.56,1.95,"#a1a49a");
      for(const z of [-.89,.28,.88])pipe([ex+sign*1.09,1.12,ez+z],[ex+sign*1.09,1.40,ez+z],.041,iron,7);
      pipe([ex+sign*1.09,1.4,ez-.93],[ex+sign*1.09,1.4,ez+.96],.047,iron,8);
    }
    const arch=(i,z)=>[ex+1.26*Math.cos(i*Math.PI/8),1.23+.93*Math.sin(i*Math.PI/8),ez+z];
    for(let i=0;i<8;i++){
      mesh.quad(arch(i,-1.0),arch(i,.29),arch(i+1,.29),arch(i+1,-1.0),i<4?"#7eafa9":"#b1cbc0");
      for(const z of [-1.02,-.38,.31])pipe(arch(i,z),arch(i+1,z),.045,"#45827b",7);
    }
    for(const z of [-1.02,.31])for(const s of [-1,1])pipe([ex+s*1.26,.6,ez+z],[ex+s*1.26,1.23,ez+z],.061,iron,7);
    const mx=ex+1.52,mz=ez+.72;
    pipe([mx,.59,mz],[mx,2.49,mz],.065,iron);
    mesh.tube([mx,2.20,mz-.08],[mx,2.20,mz+.06],.34,"#366d71",18);
    const glyph=[[mx-.19,2.06,mz+.08],[mx-.19,2.35,mz+.08],[mx,2.17,mz+.08],[mx+.19,2.35,mz+.08],[mx+.19,2.06,mz+.08]];
    for(let j=1;j<glyph.length;j++)pipe(glyph[j-1],glyph[j],.033,bulb,6);
    for(let j=0;j<3;j++)solid(ex+.57+j*.105,walkY+.009,ez+1.17,.055,.018,.47,gold);

    // Distinct kerbs around blocks leave level asphalt at every junction.
    for(let i=0;i<streetX.length-1;i++)for(let j=0;j<streetZ.length-1;j++){
      const left=streetX[i]+halfStreet,right=streetX[i+1]-halfStreet,back=streetZ[j]+halfStreet,front=streetZ[j+1]-halfStreet;
      const x=(left+right)/2,z=(back+front)/2,w=right-left,d=front-back;
      mesh.slab(roundRect(x,z,w,d,.36),.44,walkY,curb,pavement);
      const rows=Math.max(2,Math.round(d/4.4));
      for(let a=0;a<2;a++)for(let b=0;b<rows;b++){
        const seed=37+i*91+j*29+a*7+b*19,bw=Math.min(3.30,w*.5-1.02)*(0.82+.18*boundedRandom(seed)),bd=Math.min(3.1,d/rows-.91);
        const xx=left+(a+.5)*w/2,zz=back+(b+.5)*d/rows,depth=xx*Math.sin(bearing)+zz*Math.cos(bearing),across=xx*Math.cos(bearing)-zz*Math.sin(bearing);
        if(overlaps(xx,zz,bw+.25,bd+.28)||Math.abs(across)>(narrow?16:26)||Math.abs(depth)>(narrow?29:22))continue;
        if(!narrow&&Math.abs(xx)<3.2&&Math.abs(zz)<3.1){if(a!==b){bush(xx,zz,.85);bench(xx,zz+.86)}continue;}
        let stories=depth<-6?3+seed%5:depth>7?1:2+seed%2;
        // Short façades at the front preserve sightlines into the four destinations.
        const occluding=positions.some(([px,,pz])=>{const destDepth=px*Math.sin(bearing)+pz*Math.cos(bearing);return depth>destDepth&&depth-destDepth<10&&Math.abs(across-px*Math.cos(bearing)+pz*Math.sin(bearing))<4.4});
        if(occluding)stories=1;
        building(xx,zz,bw,bd,stories,seed);
      }
    }
    const near=(value,axis,min)=>axis.some(p=>Math.abs(value-p)<min);
    for(const z of streetZ){
      for(let x=-39;x<40;x+=2.05){if(!near(x,streetX,1.75))solid(x,roadY,z+.02,1.02,.015,.045,paint)}
      for(const x of streetX){
        for(const side of [-1,1])for(let k=-3;k<=3;k++){
          solid(x+side*(halfStreet+.58),roadY,z+k*.205,.65,.017,.109,"#e3ddd1");
          solid(x+k*.205,roadY,z+side*(halfStreet+.58),.109,.017,.65,"#e3ddd1");
        }
      }
    }
    for(const x of streetX)for(let z=-37;z<=38;z+=1.95){if(!near(z,streetZ,1.7))solid(x,roadY,z,.045,.015,.88,paint)}
    function streetLight(x,z,sign){
      solid(x,walkY,z,.13,.13,.15,iron);pipe([x,.69,z],[x,2.35,z],.044,iron,7);
      pipe([x,2.34,z],[x+sign*.48,2.45,z],.04,iron,7);solid(x+sign*.51,2.38,z,.3,.09,.13,iron);
      solid(x+sign*.51,2.37,z,.25,.045,.14,bulb);mesh.lightPool(x+sign*.88,roadY+.035,z,1.18,1.56);
    }
    for(let i=1;i<streetX.length-1;i++)for(let j=1;j<streetZ.length-1;j++){
      const x=streetX[i],z=streetZ[j];
      streetLight(x+halfStreet+.19,z+2.4,-1);streetLight(x-halfStreet-.18,z-2.65,1);
      pipe([x+halfStreet+.12,walkY,z-halfStreet-.28],[x+halfStreet+.12,2.03,z-halfStreet-.28],.045,iron,7);
      solid(x+halfStreet+.12,1.67,z-halfStreet-.28,.18,.45,.16,iron);
      mesh.ball(x+halfStreet+.12,1.94,z-halfStreet-.175,.052,.052,.03,redLamp,6,3);
    }
    // A single-track urban line crosses the main avenue on piers in the median.
    const ry=2.52,rz=railwayZ;
    solid(0,ry-.27,rz,80,.25,1.22,"#9c9d96","#aba9a0");
    for(const side of [-1,1]){
      solid(0,ry-.21,rz+side*.59,80,.14,.08,"#608484");
      solid(0,ry+.075,rz+side*.307,80,.055,.059,"#5c676c","#b4b8b6");
    }
    for(let x=-38.2;x<39;x+=.55)solid(x,ry-.015,rz,.088,.09,.84,"#797b76");
    for(let x=-37.3;x<38;x+=3.85)if(!near(x,streetX,1.48)){
      solid(x,.45,rz,.28,ry-.72,.31,"#a0a49c");solid(x,ry-.60,rz,.46,.34,.91,"#babbb0");
    }
    // Platform, station clock, tooth-edged canopy, stairs and metro roundel.
    const sx=narrow?-1.15:-8.75,platformZ=rz-1.07;
    solid(sx,ry-.20,platformZ,4.8,.34,.99,"#88978f",cream);solid(sx,ry+.14,platformZ+.40,4.64,.035,.12,gold);
    for(const dx of [-1.81,1.81]){pipe([sx+dx,ry+.15,platformZ-.31],[sx+dx,ry+1.48,platformZ-.31],.066,iron,7);solid(sx+dx,ry+1.43,platformZ-.05,.10,.08,.94,iron);}
    solid(sx,ry+1.5,platformZ,4.79,.13,1.23,"#357775","#79a69b");solid(sx,ry+1.46,platformZ+.59,4.66,.08,.09,bulb);
    solid(sx,ry+.46,platformZ-.38,1.2,.47,.07,"#477971");
    for(const dx of [-.4,-.17,.06,.29])solid(sx+dx,ry+.66,platformZ-.334,.15,.04,.018,cream);
    for(let i=0;i<10;i++){const h=.20*(i+1);solid(sx-2.30+i*.22,.58,platformZ-.95,.24,h,.64,"#aeafa5")}
    mesh.tube([sx+1.45,ry+1.05,platformZ-.27],[sx+1.45,ry+1.05,platformZ-.17],.24,iron,16);
    mesh.tube([sx+1.45,ry+1.05,platformZ-.16],[sx+1.45,ry+1.05,platformZ-.14],.20,bulb,16);
    solid(sx+1.45,ry+1.05,platformZ-.124,.024,.13,.024,iron);solid(sx+1.49,ry+1.05,platformZ-.124,.095,.02,.024,iron);

    function vehicle(color,bus=false){
      const m=new Mesh(),len=bus?2.67:1.42,w=bus?.75:.64;const wheelColor="#343c42";
      m.slab(roundRect(0,0,w,len,.12),.105,bus?.73:.36,color);
      if(bus){
        m.box(0,.73,0,w-.03,.09,len-.10,"#e0dfcc");m.box(0,.41,.01,w+.01,.24,len-.2,"#5d8188");
        for(let k=-2;k<=2;k++){for(const s of [-1,1])m.box(s*w*.505,.43,k*.41,.015,.23,.28,tramGlass);}
        m.box(0,.75,-.21,.44,.14,.63,"#a2aba5");
      }else{
        m.slab(roundRect(0,-.06,.54,.90,.12),.36,.605,"#4d717b");m.slab(roundRect(0,-.08,.48,.63,.10),.60,.652,color);
        for(const s of [-1,1]){m.box(s*.278,.37,.08,.025,.21,.04,color);m.box(s*.353,.33,.22,.11,.07,.11,color);}
      }
      for(const end of [-1,1])for(const s of [-1,1]){
        const z=end*(len*.31);m.tube([s*(w*.5-.10),.17,z],[s*(w*.5+.013),.17,z],.128,wheelColor,10);
        m.tube([s*(w*.5+.013),.17,z],[s*(w*.5+.028),.17,z],.066,"#b9b7ab",8);
        m.box(s*w*.31,.25,end*(len*.5-.018),w*.21,.076,.064,end>0?bulb:redLamp);
      }
      for(const side of [-1,1])m.lightPool(side*.25,.030,len*.5+.54,.25,.75);
      return m;
    }
    function train(){
      const m=new Mesh();
      for(let i=-1;i<=1;i++){
        const z=i*2.31;
        m.slab(roundRect(0,z,.90,2.25,.13),.20,.95,"#cbd7ce");
        m.slab(roundRect(0,z,.925,2.24,.12),.30,.51,"#168278");
        m.slab(roundRect(0,z,.93,2.24,.12),.48,.53,"#ecae47");
        m.slab(roundRect(0,z,.84,2.16,.14),.95,1.05,"#8d9c97");m.box(0,1.05,z,.46,.10,.67,"#a6b3aa");
        for(const side of [-1,1]){
          for(let k=-2;k<=2;k++)m.box(side*.455,.56,z+k*.365,.019,.283,.26,tramGlass);
          for(const k of [-.59,.59]){
            m.box(side*.465,.23,z+k,.018,.64,.030,iron);
            m.box(side*.472,.28,z+k+.052,.024,.13,.041,bulb);
          }
        }
        for(const end of [-1,1]){
          for(const side of [-1,1])m.box(side*.31,.40,z+end*1.109,.12,.13,.049,end>0?bulb:redLamp);
          m.box(0,.59,z+end*1.119,.65,.27,.03,tramGlass);
          if(i===end){m.box(0,.847,z+end*1.132,.34,.08,.025,dark);m.box(0,.86,z+end*1.15,.19,.045,.018,bulb)}
        }
        m.box(0,.07,z,.62,.15,1.76,"#495257");
        if(i<1)m.box(0,.38,z+1.15,.68,.46,.18,"#607277");
      }return m;
    }
    function pedestrian(coat,hair){
      const m=new Mesh();
      m.tube([-.08,.03,.08],[-.066,.29,0],.043,"#36434a",6);
      m.tube([.08,.03,-.075],[.066,.29,0],.043,"#36434a",6);
      m.tube([0,.26,0],[0,.53,0],.12,coat,8,.099);
      m.tube([-.12,.32,-.04],[-.092,.50,0],.035,coat,6);m.tube([.13,.322,.07],[.094,.49,0],.035,coat,6);
      m.ball(0,.64,0,.096,.116,.095,"#b88161",8,5);m.ball(0,.70,-.012,.102,.068,.101,hair,8,4);
      return m;
    }
    // Cars enter and leave beyond the camera. Opposing lanes and rail azimuth use
    // the same world-space axes as the painted road and the elevated track above.
    const carTypes=["#d7973d","#a3c1b3","#ce6c50","#e5dfca","#577c94"].map(c=>vehicle(c));
    const bus=vehicle("#6d9b84",true);
    function route(kind,model,minActivity,axis,across,sign,speed,initial,level){
      const extent=kind==="train"?40:42;const yaw=axis==="x"?sign*Math.PI/2:sign>0?0:Math.PI;
      moving.push({kind,mesh:model,minActivity,sample(t){
        const distance=((initial+sign*t*speed+extent)%(extent*2)+extent*2)%(extent*2)-extent;
        return {move:axis==="x"?[distance,level,across]:[across,level,distance],yaw};
      }});
    }
    const mainX=streetX[3],sideX=streetX[2],mainZ=narrow?0:4.6,sideZ=narrow?18.1:-4.6;
    const routes=[
      ["x",mainZ,1,-3.2,.0],["z",mainX,-1,2.8,.10],["x",sideZ,-1,3.8,.24],
      ["z",sideX,1,-6.5,.31],["x",mainZ,-1,5.3,.39],["z",mainX,1,-8.9,.46],
      ["x",sideZ,1,-9.2,.52],["x",mainZ,1,-12.1,.63],["z",sideX,-1,5.3,.67],
      ["z",sideX,1,3.9,.74],["x",sideZ,-1,13.2,.83],["x",mainZ,-1,-8.75,.90]
    ];
    routes.forEach(([axis,street,sign,start,min],i)=>{
      const laneOffset=sign*lane*(axis==="x"?1:-1),model=i===4||i===11?bus:carTypes[i%carTypes.length];
      route("car",model,min,axis,street+laneOffset,sign,1.25+(i%4)*.16,start,roadY);
    });
    route("train",train(),0,"x",rz,1,2.25,narrow?-2.35:-4.55,ry+.13);
    const people=[pedestrian(tile,dark),pedestrian(pine,"#6d4f3c"),pedestrian(gold,dark),pedestrian(blue,"#6b5446"),pedestrian("#aa7d8a",dark)];
    // Each walk stays between two crossings on a real sidewalk; night keeps a few commuters.
    for(let i=0;i<26;i++){
      const axis=i%3===0?"z":"x",sign=i%2===0?1:-1;
      const street=axis==="x"?(i%4===0?sideZ:mainZ):(i%2?sideX:mainX);
      const across=street+sign*(halfStreet+.39+(i%3)*.085);
      const center=axis==="x"?(narrow?(i%2?1.1:-9.4):[-11.6,0,11.6][i%3]):(narrow?(i%2?-5.0:7.4):[0,-8.9,8.9][i%3]);
      const span=(axis==="x"?3.0:2.7)+.2*(i%3),period=span*2/(.38+.09*(i%3));
      moving.push({kind:"walker",mesh:people[i%people.length],minActivity:i<2?0:.16+.80*(i-2)/24,sample(t){
        const phase=(t/period+i*.371)%1,forward=phase<.5,u=forward?phase*2:2-phase*2,distance=center-span/2+span*u;
        const y=walkY+.023*Math.abs(Math.sin((t+i)*5.3)),yaw=axis==="x"?(forward?Math.PI/2:-Math.PI/2):(forward?0:Math.PI);
        return {move:axis==="x"?[distance,y,across]:[across,y,distance],yaw};
      }});
    }
    return {mesh,moving,positions};
  }
  window.ParkModel={make,layout,bearing};
})();
