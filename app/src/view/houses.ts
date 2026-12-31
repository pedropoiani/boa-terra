import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { merge } from "./merge";

const cream=0xffe4ae, red=0xc63424, pine=0x205354, gold=0xffae21,
  oak=0xb4662d, dark=0x532d22, tile=0xd94820, honey=0xe79842;

// Dimensões locais em unidades da fazenda. A fachada aponta para +Z.
export function house(barn:boolean, glass:T.Material) {
  const group=new T.Group(), parts:T.Mesh[]=[];
  group.name=barn?"Celeiro":"Galinheiro";
  const block=new T.BoxGeometry(), soft=new RoundedBoxGeometry(1,1,1,1,.1),
    round=new T.SphereGeometry(.5,10,7);
  const colors=new Map<number,T.MeshBasicMaterial>();
  function piece(c:number,x:number,y:number,z:number,w:number,h:number,d:number,
                 angle=0, shape:T.BufferGeometry=block) {
    if(!colors.has(c)) colors.set(c,new T.MeshBasicMaterial({color:c}));
    const m=new T.Mesh(shape,colors.get(c));
    m.position.set(x,y,z);
    m.scale.set(w,h,d);
    m.rotation.z=angle;
    parts.push(m);
    return m;
  }
  function oval(c:number,x:number,y:number,z:number,w:number,h:number,d:number,a=0){
    return piece(c,x,y,z,w,h,d,a,round);
  }
  function beam(c:number,x:number,y:number,u:number,v:number,z:number,t:number,d:number){
    piece(c,(x+u)/2,(y+v)/2,z,Math.hypot(u-x,v-y)+.015,t,d,Math.atan2(v-y,u-x),soft);
  }
  function pane(x:number,y:number,z:number,w:number,h:number,side=false){
    const m=new T.Mesh(block,glass);
    m.position.set(x,y,z);
    m.scale.set(side ? 0.035:w,h,side?w:.035);
    group.add(m);
    for(const i of [-1,0,1]){
      const t=i ? 0.055:.027;
      piece(cream,x+(side?0:i*w/2),y,z+(side?i*w/2:0),side ? 0.065:t,h+.04,side?t:.065);
      piece(cream,x,y+i*h/2,z,side ? 0.066:w,t,side?w:.066);
    }
  }
  // O perfil das paredes acompanha as águas do telhado.
  const outline=barn?[[0,3.19],[1.1,2.69],[1.68,1.66]]:[[0,1.89],[.73,1.18]];
  const depth=barn?2.28:.93, center=barn?-.19:-.21, front=center+depth/2;
  const section=new T.Shape();
  const [edge,eave]=outline.at(-1)!;
  section.moveTo(-edge,barn?0:.39);
  for(const [x,y] of outline.slice(1).reverse()) section.lineTo(-x,y);
  for(const [x,y] of outline) section.lineTo(x,y);
  section.lineTo(edge,barn?0:.39);
  if(!barn){
    section.lineTo(.28,.39);
    section.lineTo(.28,1.13);
    section.lineTo(-.28,1.13);
    section.lineTo(-.28,.39);
    piece(oak,0,.8,center-depth/2,1.42,.85,.05);
  }
  const wall=new T.ExtrudeGeometry(section,{depth,bevelEnabled:false});
  piece(barn?red:honey,0,0,center-depth/2,1,1,1,0,wall);
  for(const s of [-1,1]){
    for(let j=1;j<outline.length;j++){
      const [a,b]=outline[j-1], [u,v]=outline[j];
      const end=u+(j===outline.length-1?(barn ? 0.09:.075):0);
      const low=b+(v-b)*(end-a)/(u-a);
      const rows=barn?2:4, cols=barn?6:5, pitch=(depth+.18)/cols;
      for(let i=0;i<rows;i++) for(let k=0;k<cols;k++){
        const x=a+(end-a)*i/rows,y=b+(low-b)*i/rows;
        beam((barn?pine:tile)+((k+i)%3)*0x040302,s*x,y+.06,s*(x+(end-a)/rows),
          y+.06+(low-b)/rows,center+(k-(cols-1)/2)*pitch,barn ? 0.16:.105,pitch-.004);
      }
      beam(barn?cream:oak,s*a,b+.025,s*end,low+.025,front+.105,barn ? 0.14:.115,.09);
    }
    for(const z of [front,center-depth/2])
      piece(barn?cream:oak,s*(edge-.05),eave/2,z,.12,eave,.12,0,soft);
    if(barn){
      for(let i=0;i<10;i++) piece(0xa5201b,s*1.681,.81,center-1+i*.22,.01,1.62,.014);
      for(const z of [-.72,.32]) pane(s*1.69,.91,z,.5,.59,true);
      pane(s*1.25,1,front+.025,.44,.52);
      for(let i=0;i<8;i++){
        const x=.1+i*.2;
        const h=x<1.1?3.19-x*.455:2.69-(x-1.1)*1.776;
        piece(0xa9231b,s*x,h/2,front,.016,h,.012);
      }
      const x=s*.41;
      piece(0xad2017,x,.76,1,.81,1.52,.09);
      for(const t of [-1,1]){
        piece(cream,x+t*.37,.76,1.06,.075,1.52,.065);
        piece(cream,x,.76+t*.72,1.06,.76,.08,.065);
        beam(cream,x-.34,.76-t*.66,x+.34,.76+t*.66,1.06,.075,.06);
        piece(dark,s*.72,.76+t*.45,1.11,.18,.07,.04);
        beam(cream,s*.735-.14,2.27-t*.29,s*.735+.14,2.27+t*.29,1.07,.045,.045);
      }
      oval(dark,s*.115,.77,1.14,.09,.12,.08);
      piece(red,s*.735,2.27,1.01,.35,.67,.08);
      for(const t of [-1,1]) piece(cream,s*.735+t*.16,2.27,1.06,.045,.68,.05);
    } else {
      for(let i=0;i<5;i++) piece(oak,s*.5,.44+i*.16,front,.42,.012,.018);
      piece(oak,s*.29,.77,.31,.075,.8,.095,0,soft);
      for(const z of [-.55,.48]) piece(oak,s*.926,.23,z,.09,.46,.09,0,soft);
      for(const y of [.14,.33]) piece(honey,s*.926,y,-.035,.06,.07,1.06);
    }
  }
  if(barn){
    piece(cream,0,1.59,1.06,1.84,.12,.15,0,soft);
    piece(dark,0,2.26,.98,1.08,.69,.05);
    for(const y of [1.91,2.61]) piece(cream,0,y,1.05,1.15,.085,.12);
    for(let i=-3;i<=3;i++) oval(gold,i*.13,2.02,1.04,.23,.29-Math.abs(i)*.035,.3,i*.19);
    for(const [x,y] of [[-1.63,.18],[-1,.18],[-1.32,.53]]){
      piece(gold,x,y,1.33,.61,.35,.49,0,soft);
      for(const a of [-.17,.17]) piece(0xc77919,x+a,y,1.33,.035,.365,.5);
    }
    piece(red,0,3.32,center,.55,.62,.55);
    for(const x of [-.25,.25]) piece(cream,x,3.32,center+.27,.06,.61,.055);
    for(let i=0;i<4;i++) piece(dark,0,3.34+i*.065,center+.28,.28,.038,.03);
    const cap=new T.ConeGeometry(.54,.33,4);
    cap.rotateY(Math.PI/4);
    piece(pine,0,3.78,center,1,1,1,0,cap);
    piece(gold,0,4,center,.038,.37,.038);
    piece(gold,0,4.05,center,.84,.03,.035);
    oval(gold,.38,4.05,center,.16,.095,.065);
    oval(gold,0,4.22,center,.34,.23,.13,.28);
    oval(gold,.13,4.34,center,.15,.2,.12);
    oval(gold,.215,4.36,center,.1,.047,.06);
    for(let i=0;i<3;i++) oval(gold,-.17-i*.041,4.32-i*.038,center,.085,.26,.06,.45+i*.27);
  } else {
    piece(oak,0,.39,center,1.53,.1,1.04,0,soft);
    pane(0,1.47,.28,.29,.28);
    piece(oak,0,1.14,.31,.65,.09,.095,0,soft);
    piece(honey,0,.216,.55,.48,.06,.59).rotation.x=.715;
    for(let i=-2;i<=2;i++) piece(oak,0,.25-i*.068,.572+i*.078,.46,.038,.042);
    piece(oak,.54,.59,.39,.54,.12,.26,0,soft);
    piece(tile,.54,.96,.39,.55,.08,.33,0,soft).rotation.x=.29;
    for(let i=0;i<3;i++) oval(0xfff1c5,.395+i*.14,.7,.42,.135,.19,.14,i*.12);
    piece(gold,.54,.63,.51,.54,.055,.04);
  }
  group.add(merge(parts));
  return group;
}
