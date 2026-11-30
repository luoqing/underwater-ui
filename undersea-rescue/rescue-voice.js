import inspect from "./assets/voices/care-inspect.m4a";
import tools from "./assets/voices/care-tools.m4a";
import gel from "./assets/voices/care-gel.m4a";
import wipe from "./assets/voices/care-wipe.m4a";
import tape from "./assets/voices/care-tape.m4a";
import press from "./assets/voices/care-press.m4a";
import thanks from "./assets/voices/care-thanks.m4a";
import depart from "./assets/voices/medic-depart.m4a";
import ready from "./assets/voices/medic-ready.m4a";
import safe from "./assets/voices/medic-safe.m4a";
import home from "./assets/voices/medic-home.m4a";
import lost from "./assets/voices/lost.m4a";
import rhythm from "./assets/voices/rhythm.m4a";
import trust from "./assets/voices/trust.m4a";
import mother from "./assets/voices/reunion.m4a";
import knock from "./assets/voices/heard-knocking.m4a";
import cage from "./assets/voices/cage.m4a";
import space from "./assets/voices/space.m4a";
import clear from "./assets/voices/clear.m4a";
const urls = { inspect, tools, gel, wipe, tape, press, thanks, depart, ready, safe, home, lost, rhythm, trust, mother, knock, cage, space, clear };
const buffers = new Map();
let active,
  revision = 0;
export function stopVoice() {
  revision++;
  if (active) {
    active.stop();
    active = null;
  }
}
export async function playVoice(context, id, onStart, onFinish) {
  stopVoice();
  if (!context || context.state !== "running") { onFinish(false); return; }
  const ticket = revision;
  try {
    if (!buffers.has(id))
      buffers.set(
        id,
        fetch(urls[id])
          .then((r) => r.arrayBuffer())
          .then((bytes) => context.decodeAudioData(bytes)),
      );
    const buffer = await buffers.get(id);
    if (ticket !== revision) return;
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.connect(context.destination);
    active = source;
    source.onended = () => {
      source.disconnect();
      if (active === source) { active = null; onFinish(true); }
    };
    onStart(context.currentTime);
    source.start();
  } catch {
    buffers.delete(id);
    if (ticket === revision) onFinish(false);
  }
}
