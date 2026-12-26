import { clips } from "./voices.js";
import crowdRecording from "./crowd.mp3";
import { stadium } from "./crowd.js";
import recording from "./celebration.mp3";
import { celebrationMs } from "./celebrations.js";
let anthem, playing;
export function stopMusic() {
  playing?.stop();
  playing = null;
  active?.pause();
}
function playAnthem() {
  stopMusic();
  const source = ac.createBufferSource(),
    gain = ac.createGain();
  source.buffer = anthem;
  const now = ac.currentTime,
    duration = Math.min(anthem.duration, (celebrationMs - 100) / 1000);
  gain.gain.setValueAtTime(5, now);
  gain.gain.setValueAtTime(5, now + duration - 0.36);
  gain.gain.linearRampToValueAtTime(0, now + duration);
  source.connect(gain).connect(music);
  source.start(now, 0, duration);
  playing = source;
  source.onended = () => {
    if (playing === source) playing = null;
    source.disconnect();
    gain.disconnect();
  };
}
let ac, noise, bed, music, fx, crowd, active;
let currentScene = "home";
export function audioScene(id) {
  currentScene = id;
  if (id !== "play" || document.hidden) stopVoice();
  crowd?.scene(id, document.hidden);
}
document.addEventListener("visibilitychange", () => audioScene(currentScene));
function decode(url) {
  const data = Uint8Array.from(atob(url.split(",")[1]), (c) => c.charCodeAt(0));
  return ac.decodeAudioData(data.buffer);
}
export function volumes(v) {
  if (!ac) return;
  if (v.mute || v.voice === false) stopVoice();
  bed.gain.setTargetAtTime(
    v.mute ? 0 : v.crowd * 0.00155,
    ac.currentTime,
    0.015,
  );
  music.gain.value = v.mute
    ? 0
    : v.music * 0.002 * (speaking?.source?.buffer ? 0.3 : 1);
  fx.gain.value = v.mute ? 0 : v.fx * 0.0025;
  if (active) active.volume = music.gain.value * 4;
}
export function enable(v) {
  if (ac) {
    ac.resume();
    return;
  }
  const Context = window.AudioContext || window.webkitAudioContext;
  if (!Context) return;
  try {
    ac = new Context();
  } catch {
    return;
  }
  decode(recording)
    .then((b) => (anthem = b))
    .catch(() => console.warn("Using synthesized celebration audio"));
  noise = ac.createBuffer(1, ac.sampleRate * 3, ac.sampleRate);
  let buf = noise.getChannelData(0),
    last = 0;
  for (let i = 0; i < buf.length; i++) {
    last = (last + 0.05 * (Math.random() * 2 - 1)) / 1.035;
    buf[i] = last * 3;
  }
  bed = ac.createGain();
  music = ac.createGain();
  fx = ac.createGain();
  for (let g of [bed, music, fx]) g.connect(ac.destination);
  bed.gain.value = 0;
  volumes(v);
  crowd = stadium(ac, bed);
  audioScene(currentScene);
  decode(crowdRecording).then(
    (buffer) => crowd.start(buffer),
    () => {
      console.warn("Crowd recording unavailable, using background noise");
      crowd.start(noise, false);
    },
  );
}
export function sound(type, file) {
  if (!ac) return;
  const tone = (hz, length, vol, delay = 0, bus = fx, buzz = false) => {
    let o = hz ? ac.createOscillator() : ac.createBufferSource(),
      g = ac.createGain(),
      t = ac.currentTime + delay;
    if (hz) {
      o.type = buzz ? "triangle" : "sine";
      o.frequency.value = hz;
      if (bus === fx)
        o.frequency.exponentialRampToValueAtTime(hz * 0.24, t + length);
    } else o.buffer = noise;
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + length);
    o.connect(g);
    g.connect(bus);
    o.start(t);
    o.stop(t + length);
  };
  if (type === "bounce") return tone(182, 0.1, 0.9);
  if (type === "stumps") {
    tone(780, 0.18, 0.9);
    tone(530, 0.14, 0.8, 0.04);
    return tone(0, 0.1, 1);
  }
  if (type === "call") return tone(925, 0.24, 0.31);
  if (type === "hit") {
    tone(440, 0.14, 1);
    tone(0, 0.08, 2);
  } else if (type === "step") tone(105, 0.12, 0.7);
  else if (type === "click") tone(730, 0.07, 0.38);
  else {
    crowd.cheer(type);
    if (!file && anthem && ["four", "six", "wicket"].includes(type))
      return playAnthem();
    const tune = () =>
      (type === "wicket"
        ? [392, 370, 311, 196]
        : type === "win"
          ? [330, 440, 554, 659, 880, 988, 1318]
          : [294, 440, 587, 740, 880]
      ).forEach((hz, i) => {
        tone(hz, 0.49, 0.63, 0.13 * i, music, true);
        tone(hz / 2, 0.6, 0.4, 0.13 * i, music);
      });
    if (file) {
      active?.pause();
      active = new Audio(file);
      active.volume = music.gain.value * 4;
      active.play().catch(tune);
    } else tune();
  }
}

// Decode a small rotating set on demand. Short speech clips share the
// existing audio context, and briefly lower the celebration track.

const cache = new Map();
let speaking;
export function stopVoice() {
  const old = speaking;
  speaking = null;
  if (!old) return;
  if (old.source?.buffer) old.source.stop();
  music.gain.setTargetAtTime(
    old.prefs.mute ? 0 : old.prefs.music * 0.002,
    ac.currentTime,
    0.06,
  );
}
export async function speak(call, prefs) {
  stopVoice();
  if (
    !ac ||
    prefs.mute ||
    prefs.voice === false ||
    document.hidden ||
    call?.id == null
  )
    return;
  const key = call.lang + call.id;
  const entry = (speaking = { prefs });
  try {
    if (!cache.has(key)) {
      if (cache.size >= 9) cache.delete(cache.keys().next().value);
      cache.set(key, decode(clips[key]));
    }
    const buffer = await cache.get(key);
    if (speaking !== entry || document.hidden || currentScene !== "play")
      return;

    const source = (entry.source = ac.createBufferSource());
    source.buffer = buffer;
    const gain = ac.createGain();
    gain.gain.value = 0.73;
    source.connect(gain).connect(ac.destination);
    music.gain.setTargetAtTime(prefs.music * 0.0006, ac.currentTime, 0.045);
    source.onended = () => {
      if (speaking === entry) {
        speaking = null;
        music.gain.setTargetAtTime(
          prefs.mute ? 0 : prefs.music * 0.002,
          ac.currentTime,
          0.08,
        );
      }
      gain.disconnect();
      source.disconnect();
    };
    source.start();
  } catch {
    cache.delete(key);
    if (speaking === entry) stopVoice();
  }
}
