import * as T from "three";
import {crewFigure} from "./rescue-crew.js";

export function tigerCabin(boat){
  const hatchX=.40,hatchY=.558,hatchR=.191;
  const cockpitX=.80,cockpitY=.07;
  const windowEdge = `length((hullAt.xy-vec2(${cockpitX},${cockpitY}))/vec2(.17,.129))`;
  let hullSkin;
  const glass=new T.MeshPhysicalMaterial({color:0x257c85,transparent:true,opacity:.34,roughness:.12,metalness:.12,clearcoat:1,depthWrite:false});
  boat.traverse(m=>{
    if(!m.isMesh || m.name==="Propeller")return;
    const finish=m.material.color.getHex();
    m.material=m.material.clone();
    if(finish===0xed672e){hullSkin=m;m.material.color.setHex(0xeb591e);m.material.roughness=.32;m.material.side=T.DoubleSide;}
    if(finish===0x283c43)m.material.color.setHex(0x163e41);
    m.material.onBeforeCompile=s=>{
      s.vertexShader="varying vec3 hullAt;\n"+s.vertexShader.replace("#include <begin_vertex>","#include <begin_vertex>\n hullAt=position;");
      s.fragmentShader="varying vec3 hullAt;\n"+s.fragmentShader.replace("#include <clipping_planes_fragment>",`#include <clipping_planes_fragment>
        if(hullAt.y>0.13 && length(hullAt.xz-vec2(${hatchX},0.))<${hatchR})discard;
        if(hullAt.z>.10 && ${windowEdge}<1.)discard;`);
      if(m===hullSkin)s.fragmentShader=s.fragmentShader.replace("#include <color_fragment>","#include <color_fragment>\n if(!gl_FrontFacing)diffuseColor.rgb=vec3(.012,.033,.041);");
    };
  });
  // Reuse the hull triangles for the glazing and its painted edge. All three
  // meet on the same surface, including when seen edge-on from the bow.
  const paneMaterial=glass.clone();
  paneMaterial.onBeforeCompile=s=>{
    s.vertexShader="varying vec3 hullAt;\n"+s.vertexShader.replace("#include <begin_vertex>","#include <begin_vertex>\n hullAt=position;");
    s.fragmentShader="varying vec3 hullAt;\n"+s.fragmentShader.replace("#include <color_fragment>",`#include <color_fragment>
      float edge=${windowEdge};
      if(hullAt.z<=.10 || edge>=1.)discard;
      float seal=smoothstep(.89,.93,edge);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.006,.095,.105),seal);
      diffuseColor.a=mix(diffuseColor.a,1.,seal);`);
  };
  const pane=new T.Mesh(hullSkin.geometry,paneMaterial);
  pane.matrix.copy(hullSkin.matrix);pane.matrixAutoUpdate=false;hullSkin.parent.add(pane);
  const mat=(color,opts={})=>new T.MeshStandardMaterial({color,roughness:.43,metalness:.22,...opts});
  const rubber=mat(0x073d46), enamel=mat(0x116271,{roughness:.25}), pale=mat(0xb5ece5);
  function mesh(g,m,x,y,z,parent=boat){
    const o=new T.Mesh(g,m);o.position.set(x,y,z);parent.add(o);return o;
  }
  function rim(r,t,m,x,y,z,flat=false){
    const o=mesh(new T.TorusGeometry(r,t,10,64),m,x,y,z);if(flat)o.rotation.x=Math.PI/2;return o;
  }
  const liner=mat(0x164b54,{side:T.DoubleSide});
  const cabinFloor=mesh(new T.SphereGeometry(1,40,16),liner,.46,.149,0);cabinFloor.scale.set(.57,.035,.30);
  const dashboard=mesh(new T.SphereGeometry(1,24,12),rubber,.86,.22,0);dashboard.scale.set(.155,.064,.26);
  mesh(new T.CylinderGeometry(hatchR+.001,hatchR+.003,.055,48,1,true),liner,hatchX,hatchY-.025,0);
  const seat=mesh(new T.SphereGeometry(1,24,16),rubber,hatchX-.11,.195,-.08);seat.scale.set(.14,.095,.13);
  for(const z of [-.10,0,.10]){
    const lamp=mesh(new T.SphereGeometry(1,12,8),pale,.84,.28,z);
    lamp.scale.set(.032,.01,.026);
  }
  rim(hatchR+.006,.012,rubber,hatchX,hatchY,0,true);
  const hatch=new T.Group();boat.add(hatch);
  // Pivot the framed glass cover on two fixed hinge knuckles at the aft edge of the coaming.
  const lid=mesh(new T.SphereGeometry(1,48,16),glass,.211,0,0,hatch);lid.scale.set(.209,.034,.209);
  const lidRim=mesh(new T.TorusGeometry(.208,.012,12,64),enamel,.211,.004,0,hatch);lidRim.rotation.x=Math.PI/2;
  for(const z of [-.088,.088]){
    const hinge=mesh(new T.CylinderGeometry(.021,.021,.085,20),rubber,hatchX-.211,hatchY+.018,z);hinge.rotation.x=Math.PI/2;
  }
  const captain=crewFigure("captain",{seated:true});boat.add(captain.root);
  captain.root.scale.setScalar(.164);captain.root.rotation.y=1.38;
  captain.root.position.set(cockpitX-.014,cockpitY-.164,.252);
  
  const medic=crewFigure("medic");boat.add(medic.root);medic.root.scale.setScalar(.214);
  const helmet=mesh(new T.SphereGeometry(1,32,20),mat(0xa8e1e5,{transparent:true,opacity:.13,depthWrite:false}),0,1.14,.01,medic.root);
  helmet.scale.set(.53,.60,.49);
  hatch.position.set(hatchX-.211,hatchY+.017,0);
  return {captain,medic,open(amount){hatch.rotation.z=amount*1.46}};
}
