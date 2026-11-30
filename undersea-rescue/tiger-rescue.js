import * as T from "three";
import {careWingRest} from "./manta-swim.js";
import {tigerCabin} from "./tiger-cabin.js";
const v=(x,y,z)=>new T.Vector3(x,y,z);
const smooth=(n,a,b)=>T.MathUtils.smoothstep(n,a,b);
export function tigerRescue(boat){
  const {captain,medic,open}=tigerCabin(boat);
  const route=new T.CatmullRomCurve3([v(.40,.16,0),v(.40,.77,0),v(.47,1.09,.06),
    v(.8,1.12,1.4),v(1.15,.8,4),v(4.5,.34,5)]);
  const beside=route.points.at(-1);
  const patient=v(0,0,0),stop=v(0,0,0),aim=v(0,0,0),eye=v(0,0,0),tangent=v(0,0,0);
  const approach=new T.CatmullRomCurve3([beside.clone(),v(7,.5,5),v(11,.6,5),v(13,.6,3),v(0,0,0),v(0,0,0),v(0,0,0),stop]);
  const bounds=new T.Box3(),toBoat=new T.Matrix4();
  let previousStep,heading=0,lastPose=0;

  function plotRoute(cage) {
    // Plan in the docked boat's frame. Include the tilt and thickness of the actual rails.
    cage.updateWorldMatrix(true,false);
    if(!cage.geometry.boundingBox)cage.geometry.computeBoundingBox();
    toBoat.copy(boat.matrixWorld).invert().multiply(cage.matrixWorld);
    bounds.copy(cage.geometry.boundingBox).applyMatrix4(toBoat);
    const side=bounds.max.z+3.0,near=bounds.min.x-1.25,far=bounds.max.x+2.0;
    route.points[3].set(near,1.12,side*.32);
    route.points[4].set(near,.8,side);
    beside.set(bounds.getCenter(tangent).x,.34,side);
    approach.points[0].copy(beside);
    approach.points[1].set(far-.85,.52,side+.12);
    approach.points[2].set(far+.6,.63,side-.45);
    route.updateArcLengths();
  }

  function update(s,site,cage,nursing){
    const out=s.step==="crewOut",back=s.step==="crewBack",care=s.step==="care",sec=s.crewTime||0;
    const work=["arm","escape","lower"].includes(s.step);
    if((out||care) && previousStep!==s.step && cage)plotRoute(cage);
    previousStep=s.step;
    if(site && care){
      boat.worldToLocal(patient.copy(site));
      stop.copy(patient);stop.z-=.29;stop.x+=.19;stop.y+=.17;
      approach.points[3].set(Math.max(bounds.max.x+1.9,stop.x-1.15),
        T.MathUtils.lerp(.63,stop.y,.7),T.MathUtils.lerp(approach.points[2].z,stop.z,.72));
      boat.localToWorld(tangent.copy(approach.points[3]));
      boat.worldToLocal(nursing.outsideTip(approach.points[4],tangent));
      boat.worldToLocal(nursing.outsideTip(approach.points[5]));
      approach.points[6].lerpVectors(stop,approach.points[5],.16);
      approach.points[6].y=Math.max(stop.y+.64,approach.points[6].y);
      if(s.careStage==="approach" || s.careStage==="done")approach.updateArcLengths();
    }
    // Retain forward motion at the join between the outer leg and the hatch leg.
    const depart=T.MathUtils.clamp(sec/8.2,0,1),dock=T.MathUtils.clamp((14.5-sec)/6.3,0,1);
    const alongDock=out?smooth(sec,3,12):back?dock*dock*(2-dock):work||care?1:0;
    const alongPatient=care?(s.careStage==="approach"?smooth(s.careTime,0,5.6):1):1-depart*depart*(2-depart);
    const outside=care || (back && sec<8.2);
    const path=outside?approach:route,u=outside?alongPatient:alongDock;
    path.getPointAt(u,medic.root.position);
    if(care || back){
      boat.localToWorld(medic.root.position);
      nursing.stayAbove(medic.root.position,.28,1-careWingRest(s));
      boat.worldToLocal(medic.root.position);
    }
    path.getTangentAt(u,tangent);
    if(back)tangent.negate();
    const swimming=(care&&u<.995)||(back&&sec<14)||(out&&u>.02&&u<.99);
    let desired=Math.atan2(tangent.x,tangent.z);
    if(care && u>.98)desired=Math.atan2(patient.x-stop.x,patient.z-stop.z);
    if(!out&&!back&&!work&&!care)desired=0;
    const delta=Math.atan2(Math.sin(desired-heading),Math.cos(desired-heading));
    const dt=Math.max(0,Math.min(.1,(s.time||0)-lastPose));
    heading+=delta*(1-Math.exp(-dt*7));lastPose=s.time||0;
    const opening=out?smooth(sec,1.25,2.85)*(1-smooth(sec,7,8.7)):back?smooth(sec,9.3,11.1)*(1-smooth(sec,14.6,16.0)):0;
    open(opening);captain.pose(s.time);
    const stroke=swimming?(back?smooth(alongDock,.12,.32):1):0;
    medic.root.rotation.set(.92*stroke,heading,0,"YXZ");
    medic.head.rotation.x=care && !swimming?.30:-.57*stroke;
    medic.pose(s.time,stroke*.73,care?.46:0);
  }
  function shot(s,camera,reef){
    const back=s.step==="crewBack";
    if(!back && s.step!=="crewOut")return;
    const sec=s.crewTime||0;
    if(back){
      // Follow the swimmer's torso as he banks, then ease out to include the closing hatch.
      medic.root.localToWorld(aim.set(0,.92,0));
      boat.worldToLocal(aim);
      const dock=smooth(sec,11.9,16.1);
      aim.y+=.04*dock;
      eye.copy(aim);
      eye.x+=.62+.18*dock;
      eye.y+=.43+.54*dock+1.1*(1-smooth(sec,1.3,3.7));
      eye.z+=.92+1.33*dock;
    }else{
      const wide=smooth(sec,5.2,10.7);
      aim.copy(medic.root.position);aim.y+=.20;
      eye.copy(aim);eye.x+=.80+.62*wide;eye.y+=.97+.77*wide;eye.z+=2.25+1.23*wide;
    }
    boat.localToWorld(aim);boat.localToWorld(eye);reef.cameraArm(aim,eye,.15);
    camera.position.copy(eye);camera.lookAt(aim);
  }
  return {update,shot,hand(target){return medic.rightFlipper.localToWorld(target.set(.04,-.29,.02))}};
}
