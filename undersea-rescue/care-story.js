// The player opens the kit, picks a gel, then controls how far the swab and adhesive travel.
export function careStory(s,{page,button,message,say,returnToBoat,panel}){
  function scene(stage,line,voice){
    s.careStage=stage;s.careTime=0;s.careHeld=false;
    page("","皮医生",line);panel.hidden=false;panel.classList.add("dialogue");
    if(voice)say(voice);
  }
  function hold(label,completed,finish){
    const b=button(label,()=>{},true);
    b.style.touchAction="none";b.setAttribute("aria-pressed","false");
    function press(value){s.careHeld=value;b.setAttribute("aria-pressed",String(value))}
    b.onpointerdown=e=>{e.preventDefault();b.setPointerCapture(e.pointerId);press(true)};
    function release(){
      const wasHeld=s.careHeld;press(false);
      if(!wasHeld || !completed())return;
      // Keep this target under the finger until its compatibility click has been delivered.
      const stage=s.careStage;
      b.disabled=true;
      setTimeout(()=>{if(b.isConnected && s.step==="care" && s.careStage===stage)finish()},420);
    }
    b.onpointerup=e=>{e.preventDefault();release()};
    b.onlostpointercapture=b.onpointercancel=b.onblur=()=>press(false);
    b.onkeydown=e=>{if(["Enter","Space"].includes(e.code)){e.preventDefault();press(true)}};
    b.onkeyup=e=>{if(["Enter","Space"].includes(e.code)){e.preventDefault();release()}};
  }
  function tools(){
    scene("tools","小翼点点头了。能帮我找根棉签吗？","tools");
    button("OK绷",()=>message("先把擦痕看清、涂好，再来贴。"));
    button("取棉签",gel,true);
    button("凝胶",()=>message("先拿棉签，才好蘸一点。"));
  }
  function gel(){
    scene("gel","你想给棉签蘸哪种凝胶？","gel");
    for(const [type,label] of [["clear","透明保护凝胶"],["amber","琥珀护理凝胶"]]){
      button(label,()=>{s.gelType=type;scene("dose","蘸一点在棉头上。");},type==="clear");
    }
  }
  function wipe(){
    scene("wipe","轻轻的，顺着擦痕抹过去。","wipe");hold("按住棉签涂抹",()=>s.careGel===1,tape);
  }
  function tape(){
    scene("tape","涂好了。再帮我找个小小的创可贴吧。","tape");
    button("收起棉签",()=>message("棉签收好了。选一张 OK 绷吧。"));
    button("取 OK 绷创可贴",()=>{scene("align","让软垫盖住擦痕，两端顺着翼面贴。");button("对齐软垫",()=>{scene("press","中间对好了。把两头轻轻按平。","press");hold("按平创可贴",()=>s.careWrap===1,done)},true)},true);
  }
  function done(){
    scene("done","贴好啦。小翼，试着扇扇翅膀！","thanks");
    button("游回虎鲨艇",()=>returnToBoat(true),true);
  }
  return {
    start(){s.step="care";s.careGel=0;s.careWrap=0;s.gelType=null;scene("approach","我追上去看看它。");},
    tick(dt){
      s.careTime+=dt;
      switch(s.careStage){
        case "approach":
          if(s.careTime>=5.6){scene("inspect","让我看看翅膀边。嗯，这里蹭破了一小块。","inspect");button("检查翼缘",tools,true)}
          break;
        case "dose":if(s.careTime>2.1)wipe();break;
        case "wipe":
          if(s.careHeld){s.careGel=Math.min(1,s.careGel+dt/3.4);if(s.careGel===1)message("涂好了 · 松手收起棉签")}
          break;
        case "press":
          if(s.careHeld){s.careWrap=Math.min(1,s.careWrap+dt/2.5);if(s.careWrap===1)message("两端贴好了 · 松手")}
          break;
      }
    }
  };
}
