// Mix the end over the beginning after decoding. This avoids a click or
// silent gap at the MP3 boundary, even when a decoder retains codec padding.
export function crossfadeLoop(buffer, seconds = 1.08) {
  const n = Math.min(
    Math.round(seconds * buffer.sampleRate),
    Math.floor(buffer.length / 3),
  );
  if (n < 2) return buffer.duration;
  const end = buffer.length - n;
  for (let ch = 0; ch < buffer.numberOfChannels; ch++) {
    const samples = buffer.getChannelData(ch);
    for (let i = 0; i < n; i++) {
      const phase = ((i / (n - 1)) * Math.PI) / 2;
      samples[i] =
        samples[end + i] * Math.cos(phase) + samples[i] * Math.sin(phase);
    }
  }
  return end / buffer.sampleRate;
}

export function crowdLevel(screen, hidden) {
  if (hidden || screen === "paused") return 0;
  if (screen === "play" || screen === "settings" || screen === "studio")
    return 1;
  return 0.4;
}

// Keep one continuously running stereo source. Event gain and scene gain
// stay independent of the player's Crowd slider and the music bus.
export function stadium(ac, output) {
  const ambience = ac.createGain(),
    swells = ac.createGain();
  ambience.gain.value = 0;
  swells.connect(ambience).connect(output);
  let level = 0,
    source;
  function scene(screen, hidden) {
    const target = crowdLevel(screen, hidden);
    if (target === level) return;
    level = target;
    const now = ac.currentTime;
    ambience.gain.setTargetAtTime(level, now, level === 0 ? 0.035 : 0.13);
    if (level < 1) {
      swells.gain.cancelScheduledValues(now);
      swells.gain.setTargetAtTime(1, now, 0.09);
    }
  }
  function start(buffer, recorded = true) {
    if (source) return;
    source = ac.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    source.loopEnd = crossfadeLoop(buffer);
    if (recorded) {
      const filter = ac.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = 6700;
      filter.Q.value = -3;
      source.connect(filter).connect(swells);
    } else source.connect(swells);
    source.start();
  }
  function cheer(type) {
    const peak = { four: 1.37, six: 1.56, wicket: 1.48, win: 1.68 }[type];
    if (!peak) return;
    const now = ac.currentTime,
      param = swells.gain;
    const current = param.value;
    param.cancelScheduledValues(now);
    param.setValueAtTime(current, now);
    param.linearRampToValueAtTime(peak, now + 0.23);
    param.setTargetAtTime(1, now + 0.86, 0.73);
  }
  return { scene, start, cheer };
}
