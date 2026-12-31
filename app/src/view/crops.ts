import * as T from "three";

// One indexed mesh per species and growth stage, shared across plots.
export function cropModel(type: number, age: number) {
  const xyz: number[] = [], rgb: number[] = [], indices: number[] = [];
  const {sin, cos, PI} = Math;
  function point(x:number,y:number,z:number,color:number,light=1) {
    xyz.push(x,y,z);
    new T.Color(color).multiplyScalar(light).toArray(rgb,rgb.length);
  }
  function strip(start:number, stride:number, count:number) {
    for(let i=start;i<start+count;i++)
      indices.push(i,i+stride,i+1,i+1,i+stride,i+stride+1);
  }
  // Tapered fruit, kernels and stems. The two ends can have different widths.
  function oval(x:number,y:number,z:number,r:number,h:number,c:number,taper=0,lean=0) {
    const rings=r<.05?3:5, sides=r<.05?5:7;
    for(let j=0;j<=rings;j++) {
      const v=-cos(j*PI/rings), w=r*sin(j*PI/5)*(1+taper*v), start=xyz.length/3;
      for(let i=0;i<=sides;i++) {
        const a=i*2*PI/sides;
        point(x+w*cos(a)+lean*v,y+h*v,z+w*sin(a),c,.89+.14*v);
      }
      if(j) strip(start-sides-1,sides+1,sides);
    }
  }
  // Fold along the midrib, then arch the tip down under its own weight.
  function blade(a:number,y:number,length:number,rise:number,width:number,c:number,
                 x=0,z=0,serrated=false) {
    const n=serrated?10:5;
    for(let i=0;i<=n;i++) {
      const t=i/n, d=length*t, start=xyz.length/3;
      const w=width*Math.pow(sin(PI*t),serrated?.48:.8)*(serrated && i%2===0?.76:1);
      for(const side of [-1,0,1])
        point(x+d*cos(a)-side*w*sin(a),y+rise*t+length*t*(1-t)-Math.abs(side)*w*.36,
          z+d*sin(a)+side*w*cos(a),c,side?.68+t*.29:1.2);
      if(i) strip(start-3,3,2);
    }
  }
  const green=0x559c30, lime=0x93c63d;
  if(type===0) {
    const gold=age===1;
    for(let j=-1;j<=1;j++) {
      const x=j*.12, h=.79-.09*Math.abs(j), c=gold?0xe8af39:lime;
      oval(x,h*.5,0,.023,h*.55,c);
      for(let i=0;i<3;i++) blade(i*2.4+j,.14+i*.15,.17,.16,.035,gold?0xc99432:green,x);
      if(age>.4) for(let i=0;i<8;i++) {
        const sign=i%2?1:-1;
        oval(x+sign*.033,h+i*.035,0,.041,.067,i%2?0xffdc64:c,0,sign*.023);
        if(i>=6) blade(sign>0?0:PI,h+i*.035,.072,.17,.009,0xffdf80,x);
      }
    }
  } else if(type===1) {
    const root=.07+.065*age;
    oval(0,-.05,0,root,.21,0xff7622,.48);
    for(let j=0;j<7;j++) {
      const a=j*2.4, l=.11+.036*j, h=.59-.045*j;
      blade(a,.06,l,h,.018,green);
      for(let i=1;i<=4;i++) {
        const t=i*.2;
        for(const side of [-1,1])
          blade(a+side*1.15,.06+h*t+l*t*(1-t),.107-i*.012,.082,.035,
            j%2?green:lime,l*t*cos(a),l*t*sin(a));
      }
    }
  } else if(type===2) {
    oval(0,.53,0,.055,.59,green);
    for(let i=0;i<7;i++) blade(i*2.85,.11+i*.115,.37-i*.018,.09+i*.031,.083,i%2?green:lime);
    if(age>.5) {
      oval(.107,.69,0,.099,.232,age===1?0xffca32:0xcddd65,-.16,.055);
      for(let i=-1;i<=1;i++) blade(i*.6,.46,.19,.29,.068,green);
      for(let i=-2;i<=2;i++) blade(i*1.3,1.03,.092,.16,.018,0xe5b649);
    }
  } else if(type === 4 || type === 5) {
    const tomato = type === 4;
    oval(0,.4,0,.034,.42,green);
    for(let j=0;j<8;j++)
      blade(j*2.4,.14+j*.085,.34-j*.014,.07,tomato?.085:.13,j%2?green:lime,0,0,tomato);
    if(age>=.5) for(let j=0;j<(tomato?5:3);j++) {
      const a=j*2.4, x=.22*cos(a), z=.22*sin(a), y=.46+j*.07;
      blade(a,y-.05,.22,.05,.025,green);
      if(age===.5) {
        for(let k=0;k<5;k++) blade(k*1.257,y,.09,.04,.037,tomato?0xffdb38:0xbb83ed,x,z);
      } else {
        const color=age<1?0xb4cd49:tomato?0xef3822:0x702788;
        oval(x,y-(tomato?.10:.18),z,.127,tomato?.11:.21,color,tomato?0:-.32);
        for(let k=0;k<5;k++) blade(k*1.257,y,.098,-.04,.036,green,x,z);
      }
    }
  } else if(type === 6 || type === 7) {
    const broccoli=type===6;
    for(let j=0;j<8;j++) blade(j*2.4,0,.37,broccoli?.31:.1,.145,j%2?0x347f40:green);
    if(broccoli) {
      oval(0,.19,0,.094,.22,0x8cc353);
      if(age>=.5) for(let j=0;j<10;j++) {
        const a=j*2.4, d=.068*Math.sqrt(j);
        oval(d*cos(a),.49-.013*j,d*sin(a),.125,.12,j%2?0x247640:0x419337);
      }
    } else if(age>=.5) {
      for(let j=0;j<9;j++) {
        const a=j*2*PI/9;
        oval(.15*cos(a),.20,.15*sin(a),.16,.21,age<1?lime:j%2?0xff7816:0xff951e);
      }
      oval(0,.418,0,.056,.082,0x58712b,0,.023);
    }
  } else {
    for(let i=0;i<9;i++) blade(i*2.4,.015,.32-i*.018,.12+i*.034,.105,
      [0x287640,0x409737,0x78b535][i%3],0,0,true);
    if(age>=.5) for(let j=0;j<3;j++) {
      const a=j*2.094, x=.215*cos(a), z=.215*sin(a);
      blade(a,0,.215,.255,.014,green);
      if(age===.5) {
        for(let k=0;k<5;k++) blade(k*1.257,.253,.087,.015,.042,0xfffbea,x,z);
        oval(x,.27,z,.031,.024,0xffc335);
      } else {
        oval(x,.158,z,.096,.124,age===1?0xf32739:0xffab79,.34);
        for(let k=0;k<5;k++) {
          blade(k*1.257,.275,.086,-.045,.027,green,x,z);
          const b=k*1.257, y=k%2?.18:.213;
          oval(x+.1*cos(b),y,z+.1*sin(b),.009,.016,0xffdc86);
        }
      }
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute("position",new T.Float32BufferAttribute(xyz,3));
  g.setAttribute("color",new T.Float32BufferAttribute(rgb,3));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}

export function cropWind(clock:{value:number}, breeze:{value:number}) {
  const surface=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.86});
  const shadow=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,side:T.DoubleSide});
  for(const mat of [surface,shadow]) mat.onBeforeCompile=shader=>{
    shader.uniforms.windTime=clock;
    shader.uniforms.breeze=breeze;
    shader.vertexShader="uniform float windTime, breeze;\n"+shader.vertexShader.replace(
      "#include <begin_vertex>",`
      #include <begin_vertex>
      vec3 base=instanceMatrix[3].xyz;
      float phase=dot(base.xz,vec2(1.23,.76));
      float wave=sin(1.85*windTime-phase)+.32*sin(3.3*windTime+phase*1.71);
      float bend=max(position.y-.15,0.);
      vec2 wind=vec2(wave,.36*sin(1.53*windTime-phase))*.088*breeze*bend*(.72+.34*bend);
      // Convert the shared wind direction into each plant's local axes.
      transformed.xz+=vec2(dot(wind,normalize(instanceMatrix[0].xz)),
                           dot(wind,normalize(instanceMatrix[2].xz)));
      `);
  };
  return {surface,shadow};
}
