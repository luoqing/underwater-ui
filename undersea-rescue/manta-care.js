import * as T from "three";

// Paint in the animal's rest coordinates. The same vertices carry skin, gel and fabric through each wing stroke.
const pigment = `
varying vec3 careCoord;
uniform vec4 careLayer;
float grit(vec2 p){
  vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  vec4 n=fract(sin(vec4(dot(i,vec2(17.1,93.7)))+vec4(0.,17.1,93.7,110.8))*4375.15);
  return mix(mix(n.x,n.y,f.x),mix(n.z,n.w,f.x),f.y);
}
`;
const detail = `
vec2 q=careCoord.xz;
float grain=grit(q*530.), mottling=grit(q*127.);
float across=q.y-.16*q.x-.006*sin(q.x*53.)-.004*(mottling-.5);
float fade=1.-smoothstep(.066,.122,abs(q.x)+.019*(mottling-.5));
float line=fade*(.48+.52*mottling)*(1.-smoothstep(.001,.009,abs(across)+.004*(grain-.5)));
float scuff=fade*(1.-smoothstep(.004,.032,abs(across)))*(.20+.54*mottling);
float skin=careLayer.x*step(-.065,careCoord.y);
diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*.85+vec3(.052,.029,.025),scuff*skin);
diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.19,.104,.086)*(.55+.5*grain),line*skin*.65);
float streak=max(0.,1.-pow(abs(q.x)/.148,3.)-pow(abs(across)/.035,2.)+.11*(mottling-.5));
float wet=skin*smoothstep(.0,.20,streak)*(1.-smoothstep(careLayer.y-.018,careLayer.y,q.x+.16));
diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*.96+mix(vec3(.003,.004,.003),vec3(.014,.007,.001),careLayer.w),wet);
float glint=wet*smoothstep(.34,.68,mottling)*(1.-smoothstep(.0015,.005,abs(across-.018+.002*sin(q.x*87.))))*(.4+.6*mottling);
diffuseColor.rgb+=vec3(.031,.032,.030)*glint;
vec2 tape=mat2(.97,-.24,.24,.97)*q;
vec2 corner=abs(tape)-vec2(.128,.035);
float edge=length(max(corner,0.))+min(max(corner.x,corner.y),0.)-.022;
float adhesive=skin*(1.-smoothstep(-.001,.0015,edge))*(1.-smoothstep(careLayer.z-.006,careLayer.z,abs(tape.x)));
float hole=length(mod(tape+vec2(.006),vec2(.021,.019))-vec2(.0105,.0095));
float perforation=(1.-smoothstep(.0018,.0038,hole))*smoothstep(.037,.049,abs(tape.x));
float weave=.85+.06*sin(570.*tape.x)+.055*cos(720.*tape.y)+.075*grain;
vec3 fabric=mix(vec3(.43,.294,.20),vec3(.61,.46,.34),1.-smoothstep(.030,.041,abs(tape.x)))*weave;
diffuseColor.rgb=mix(diffuseColor.rgb,fabric,adhesive*(1.-.82*perforation));
`;
export function mantaCare(ray){
  const anchor=new T.Vector3(-.10,0,.60),down=new T.Vector3(0,-1,0);
  ray.updateMatrixWorld(true);
  const cast=new T.Raycaster(), target=ray.children[0];
  function height(x,z){
    cast.set(new T.Vector3(x,3,z),down);
    const hit=cast.intersectObject(target,true)[0];
    return hit?.point.y;
  }
  // Keep an upper surface for each strip across the wings. Include whole triangles
  // in every strip they cross so the safety check also covers thin wing edges.
  const strips=new Map(),cell=.16,verts=[new T.Vector3(),new T.Vector3(),new T.Vector3()];
  const footprint=new T.Box3();
  target.traverse(mesh=>{
    if(!mesh.isMesh)return;
    const {index,attributes:{position}}=mesh.geometry;
    const n=index?index.count:position.count;
    for(let i=0;i<n;i+=3){
      verts.forEach((v,k)=>v.fromBufferAttribute(position,index?index.getX(i+k):i+k).applyMatrix4(mesh.matrixWorld));
      const [a,b,c]=verts;
      const lo=Math.min(a.z,b.z,c.z),hi=Math.max(a.z,b.z,c.z);
      footprint.expandByPoint(a).expandByPoint(b).expandByPoint(c);
      for(let j=Math.floor(lo/cell);j<=Math.floor(hi/cell);j++){
        let box=strips.get(j);
        if(!box){box=new T.Box3();strips.set(j,box);}
        box.expandByPoint(a).expandByPoint(b).expandByPoint(c);
      }
    }
  });
  const local=new T.Vector3();
  function stayAbove(worldPoint,radius,wake){
    ray.worldToLocal(local.copy(worldPoint));
    for(const [j,box] of strips){
      const span=Math.max(Math.abs(box.min.z),Math.abs(box.max.z));
      const pad=radius+wake*(.06+.20*span);
      if(local.z<(j*cell-pad)||local.z>((j+1)*cell+pad)||
         local.x<box.min.x-radius||local.x>box.max.x+radius)continue;
      local.y=Math.max(local.y,box.max.y+.075+wake*(.08+.56*span));
    }
    return ray.localToWorld(worldPoint.copy(local));
  }
  function outsideTip(out,toward){
    let x=anchor.x;
    if(toward){
      ray.worldToLocal(local.copy(toward));
      x=local.x>anchor.x?footprint.max.x+.75:footprint.min.x-.75;
    }
    return ray.localToWorld(out.set(x,anchor.y+.65,footprint.max.z+.65));
  }
  // Choose the middle of the actual wing chord on both mobile and full-detail meshes.
  const chord=[];
  for(let x=-1.5;x<1.5;x+=.025){
    if(Number.isFinite(height(x,anchor.z)))chord.push(x);
  }
  if(chord.length)anchor.x=(chord[0]+chord[chord.length-1])*.5;
  anchor.y=height(anchor.x,anchor.z)??0;
  const layer={value:new T.Vector4(0,0,0,0)}, scratch=new T.Vector3();
  target.traverse(node=>{
    if(!node.isMesh)return;
    const geom=node.geometry.clone(), attr=geom.attributes.position,coords=new Float32Array(attr.count*3);
    for(let i=0;i<attr.count;i++)scratch.fromBufferAttribute(attr,i).applyMatrix4(node.matrixWorld).sub(anchor).toArray(coords,i*3);
    geom.setAttribute("careLocal",new T.BufferAttribute(coords,3));node.geometry=geom;
    const material=node.material,original=material.onBeforeCompile.bind(material),key=material.customProgramCacheKey();
    material.onBeforeCompile=shader=>{
      original(shader);shader.uniforms.careLayer=layer;
      shader.vertexShader="attribute vec3 careLocal;varying vec3 careCoord;\n"+shader.vertexShader.replace("#include <project_vertex>","careCoord=careLocal;\n#include <project_vertex>");
      shader.fragmentShader=pigment+shader.fragmentShader.replace("#include <roughnessmap_fragment>",detail+"\n#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.35,.52*wet);roughnessFactor=mix(roughnessFactor,.92,adhesive);");
    };material.customProgramCacheKey=()=>key+"-wing-care";
  });
  const samples=Array.from({length:15},(_,i)=>{const x=anchor.x-.15+.3*i/14;return new T.Vector3(x,height(x,anchor.z+(x-anchor.x)*.16)??anchor.y,anchor.z+(x-anchor.x)*.16)});
  const path=new T.CatmullRomCurve3(samples);
  const swab=new T.Group(),tube=new T.Group();ray.add(swab,tube);
  const mat=(color,roughness)=>new T.MeshStandardMaterial({color,roughness});
  const stick=mat(0xd6b78e,.84),cotton=mat(0xeceade,.97), label=mat(0x387f84,.46),cap=mat(0xdae4df,.5);
  function part(parent,g,m,x,y,z){const n=new T.Mesh(g,m);n.position.set(x,y,z);parent.add(n);return n}
  part(swab,new T.CylinderGeometry(.004,.005,.22,10),stick,0,.129,0);
  for(const y of [.024,.243]){
    const bud=part(swab,new T.SphereGeometry(1,22,16),cotton,0,y,0);bud.scale.set(.014,.026,.013);
    for(let i=0;i<11;i++){
      const a=i*2.4,ring=part(swab,new T.TorusGeometry(.0112,.0008,4,18),cotton,0,y+(i-5)*.0028,0);
      ring.rotation.set(Math.PI/2+.15*Math.sin(a),.10*Math.cos(a),0);
    }
  }
  const body=part(tube,new T.CylinderGeometry(.036,.050,.15,28),cap,0,.12,0);body.scale.z=.67;
  const stripe=part(tube,new T.CylinderGeometry(.046,.048,.045,28),label,0,.094,0);stripe.scale.z=.69;
  part(tube,new T.CylinderGeometry(.028,.006,.042,16),cap,0,.025,0);
  const bead=part(tube,new T.SphereGeometry(1,18,14),new T.MeshPhysicalMaterial({color:0xc8e6dd,transparent:true,opacity:.61,roughness:.10,clearcoat:1}),0,-.003,0);
  bead.scale.set(.008,.014,.008);swab.rotation.z=-.92;tube.rotation.z=.53;
  const hand=new T.Vector3(),up=new T.Vector3(0,1,0),cameraOffset=new T.Vector3();
  return {
    stayAbove,outsideTip,
    holdSwab(s,grip){
      if(!swab.visible)return;
      ray.worldToLocal(grip(hand));hand.sub(swab.position);
      const span=hand.length();
      swab.quaternion.setFromUnitVectors(up,hand.normalize());
      swab.scale.y=T.MathUtils.clamp(span/.215,.75,2.3);
    },
    update(s){
      const active=s.boat && s.route && s.vessel?.name==="虎鲨艇" && s.foundCage;
      const progress=s.careGel||0,wrap=s.careWrap||0;
      layer.value.set(active?1:0,progress*.34,(s.careStage==="press"||wrap>0 ? .021+wrap*.141:0),s.gelType==="amber"?1:0);
      const treating=active && s.step==="care";
      swab.visible=treating && ["gel","dose","wipe"].includes(s.careStage);
      tube.visible=treating && s.careStage==="dose";
      path.getPoint(T.MathUtils.clamp(progress,0,1),swab.position);
      swab.position.y+=s.careStage==="wipe"?.004:.070;
      swab.position.z+=.004*Math.sin(progress*Math.PI*8);
      tube.position.copy(swab.position);tube.position.y+=.026;tube.position.x+=.005;
      bead.scale.y=.010+.010*T.MathUtils.smoothstep(s.careTime||0,.3,1.35);
      return ray.localToWorld(scratch.copy(anchor));
    },
    frame(camera,point,medium){
      // Use a position on the same side of the wing independent of the ray's world heading.
      const offset=cameraOffset.set(medium?.9:.12,medium?1.48:.53,medium?2.2:.60).applyQuaternion(ray.quaternion);
      camera.position.copy(point).add(offset);camera.lookAt(point);
    }
  };
}
