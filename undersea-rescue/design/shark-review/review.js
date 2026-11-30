import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { tigerCabin } from "../../tiger-cabin.js";

const canvas=document.querySelector("canvas"), line=document.querySelector("#line"), actions=document.querySelector("#actions");
const renderer=new T.WebGLRenderer({canvas,antialias:true});
renderer.setPixelRatio(Math.min(devicePixelRatio,2));
const scene=new T.Scene();scene.background=new T.Color(0xcfe4e1);
const studio=new RoomEnvironment();
const pmrem=new T.PMREMGenerator(renderer);
scene.environment=pmrem.fromScene(studio,.04).texture;scene.environmentIntensity=.28;
studio.dispose();pmrem.dispose();
const camera=new T.PerspectiveCamera(36,1,.05,60);
const controls=new OrbitControls(camera,canvas);controls.enablePan=false;controls.minDistance=1.4;controls.maxDistance=12;
controls.target.set(0,.17,0);camera.position.set(2.0,1.8,5.3);controls.update();controls.saveState();
scene.add(new T.HemisphereLight(0xfffbf0,0x75939a,1.55));
for(const [x,y,z,power] of [[4,5,4,1.65],[-4,3,-3,.9]]){
  const light=new T.DirectionalLight(0xfffbef,power);light.position.set(x,y,z);scene.add(light);
}
function size(){
  renderer.setSize(canvas.clientWidth,canvas.clientHeight,false);
  camera.aspect=canvas.clientWidth/canvas.clientHeight;camera.updateProjectionMatrix();
}
new ResizeObserver(size).observe(canvas);size();
const load=new GLTFLoader();
const boat=await load.loadAsync("./tiger-release.glb").catch(e=>{line.textContent="模型载入失败，请刷新重试";throw e});
scene.add(boat.scene);
const {captain,medic,open}=tigerCabin(boat.scene);
const hatchX=.40;
let phase,elapsed,t=0,autoFrame=false;
const smooth=(a,b,v)=>T.MathUtils.smoothstep(v,a,b);
const route=new T.CatmullRomCurve3([[hatchX,.16,0],[hatchX,.69,0],[hatchX+.04,1.0,.04],[.76,1.07,.43],[1.25,.77,1.12],[1.62,.70,1.35]].map(p=>new T.Vector3(...p)));
const focus=new T.Vector3(),eye=new T.Vector3(),travel=new T.Vector3();
function stage(id,text,buttons=[]){
  phase=id;elapsed=0;line.textContent=text;actions.replaceChildren();
  for(const [label,action] of buttons){const b=document.createElement("button");b.textContent=label;b.onclick=action;actions.append(b)}
}
function home(){
  controls.reset();autoFrame=false;
  stage("review","拖动旋转，看艇顶、背鳍和两侧翼。",[["看顶舱出入",()=>{autoFrame=true;stage("open","舱内注水，皮医生准备从顶舱出发。")}],["驾驶虎鲨艇救小翼",()=>{location.href="../../play.html?chapter=approach&vessel=swift#rescue"}]]);
}
document.querySelector("#reset").onclick=home;
controls.addEventListener("start",()=>{autoFrame=false});home();
let prev=performance.now();
renderer.setAnimationLoop(now=>{
  const dt=Math.min(.08,(now-prev)/1000);prev=now;elapsed+=dt;t+=dt;
  const leave=phase==="open",back=phase==="back";
  const u=leave?.43*smooth(1.4,3.2,elapsed):back?.43*(1-smooth(.3,4.8,elapsed)):phase==="outside"?.43:0;
  const aperture=leave?smooth(.12,1.3,elapsed):back?1-smooth(4.9,6.0,elapsed):phase==="outside"?1:0;
  open(aperture);
  route.getPointAt(u,travel);medic.root.position.copy(travel);medic.root.visible=true;
  medic.root.rotation.set(.54*Math.sin(Math.PI*u),T.MathUtils.lerp(.15,1.83,u)+(back?Math.PI*smooth(0,1,elapsed):0),0,"YXZ");
  medic.pose(t,leave||back?.5:0);captain.pose(t);
  if(leave&&elapsed>3.25)stage("outside","皮医生已通过顶舱。拖动可从后方检查舱口间隙。",[["看皮医生回艇",()=>{autoFrame=true;stage("back","皮医生游回舱内，舱盖复位。")}]]);
  if(back&&elapsed>6.3)home();
  if(autoFrame){
    focus.set(.25,.50,.02);eye.set(1.76,2.29,3.75);
    const k=1-Math.exp(-2.4*dt);controls.target.lerp(focus,k);camera.position.lerp(eye,k);
  }
  controls.update();renderer.render(scene,camera);
});
