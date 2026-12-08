import React, {useEffect, useRef, useState} from 'react';
import DemoFrame, {Slider} from '../DemoFrame';

/**
 * Soundboard. A standalone copy of the two building blocks in GameAudio (utils/helper.tsx): `blip` (one
 * oscillator with an exponential decay and an optional pitch glide) and `noiseBurst` (white noise through a
 * low-pass filter whose cutoff sweeps). The preset buttons rebuild real game sounds from the same calls
 * and numbers. The AudioContext is only created on a click, because browsers block audio until the reader
 * interacts with the page.
 */
interface Beat {
  ctx: AudioContext;
  out: GainNode;
  now: number;
}
type Blip = {freq: number; freqTo?: number; dur: number; type?: OscillatorType; gain?: number};
type Noise = {dur: number; gain?: number; from?: number; to?: number};

/** GameAudio.blip */
function blip(b: Beat, at: number, o: Blip) {
  const {ctx, out} = b;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = o.type ?? 'square';
  osc.frequency.setValueAtTime(Math.max(1, o.freq), at);
  // Exponential ramps cannot target zero or below.
  if (o.freqTo !== undefined) osc.frequency.exponentialRampToValueAtTime(Math.max(1, o.freqTo), at + o.dur);
  g.gain.setValueAtTime(Math.max(0.0001, o.gain ?? 0.15), at);
  g.gain.exponentialRampToValueAtTime(0.0001, at + o.dur);
  osc.connect(g);
  g.connect(out);
  osc.start(at);
  osc.stop(at + o.dur + 0.02);
}

/** GameAudio.noiseBurst */
function noiseBurst(b: Beat, at: number, o: Noise) {
  const {ctx, out} = b;
  const len = Math.max(1, Math.floor(ctx.sampleRate * o.dur));
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(Math.max(1, o.from ?? 1000), at);
  filter.frequency.exponentialRampToValueAtTime(Math.max(1, o.to ?? 80), at + o.dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(Math.max(0.0001, o.gain ?? 0.18), at);
  g.gain.exponentialRampToValueAtTime(0.0001, at + o.dur);
  src.connect(filter);
  filter.connect(g);
  g.connect(out);
  src.start(at);
  src.stop(at + o.dur);
}

/** GameAudio.vary: a small random pitch multiplier so repeats don't sound robotic. */
const vary = (amount = 0.05) => 1 + (Math.random() * 2 - 1) * amount;

/** Real sounds from GameAudio, rebuilt from the same calls and numbers. */
const PRESETS: {label: string; use: string; play: (b: Beat) => void}[] = [
  {
    label: 'Sword clash',
    use: 'the default weapon sound',
    play: (b) => {
      const v = vary();
      blip(b, b.now, {type: 'sine', freq: 2800 * v, dur: 0.25, gain: 0.05});
      blip(b, b.now, {type: 'sine', freq: 3420 * v, dur: 0.2, gain: 0.04});
      blip(b, b.now, {type: 'sine', freq: 4150 * v, dur: 0.15, gain: 0.03});
      blip(b, b.now, {type: 'sine', freq: 4980 * v, dur: 0.1, gain: 0.02});
      noiseBurst(b, b.now, {dur: 0.08, gain: 0.08, from: 3000, to: 800});
    },
  },
  {
    label: 'Melee punch',
    use: "the Monk's knuckles",
    play: (b) => {
      const v = vary();
      blip(b, b.now, {type: 'triangle', freq: 140 * v, freqTo: 30 * v, dur: 0.15, gain: 0.18});
      noiseBurst(b, b.now, {dur: 0.08, gain: 0.1, from: 600, to: 80});
    },
  },
  {
    label: 'Gunshot',
    use: 'hand cannon, war horn, comet staff',
    play: (b) => {
      const v = vary();
      blip(b, b.now, {type: 'sine', freq: 120 * v, freqTo: 40 * v, dur: 0.15, gain: 0.2});
      noiseBurst(b, b.now, {dur: 0.08, gain: 0.15, from: 4000 * v, to: 1000 * v});
    },
  },
  {
    label: 'Shield block',
    use: 'shields, bells',
    play: (b) => {
      const v = vary();
      blip(b, b.now, {type: 'sine', freq: 100 * v, freqTo: 30 * v, dur: 0.2, gain: 0.2});
      noiseBurst(b, b.now, {dur: 0.15, gain: 0.12, from: 500, to: 100});
    },
  },
  {
    label: 'Coin pickup',
    use: 'gold and gift pickups',
    play: (b) => {
      const v = vary();
      blip(b, b.now, {type: 'square', freq: 987.77 * v, dur: 0.1, gain: 0.08});
      blip(b, b.now + 0.08, {type: 'square', freq: 1318.51 * v, dur: 0.2, gain: 0.08});
    },
  },
  {
    label: 'Power-up chime',
    use: 'shop buys, gifts, stage survived',
    play: (b) => {
      const v = vary();
      [523.25, 659.25, 783.99, 1046.5, 1318.51].forEach((freq, i) => blip(b, b.now + i * 0.06, {type: 'sine', freq: freq * v, dur: 0.15, gain: 0.06}));
    },
  },
  {
    label: 'Explosion',
    use: 'blasts, champion moves, enrage',
    play: (b) => {
      const v = vary();
      noiseBurst(b, b.now, {dur: 0.4, gain: 0.2, from: 1000, to: 100});
      blip(b, b.now, {type: 'triangle', freq: 160 * v, freqTo: 30 * v, dur: 0.35, gain: 0.25});
    },
  },
];

const WAVES: OscillatorType[] = ['sine', 'triangle', 'square', 'sawtooth'];

export default function Soundboard() {
  const audio = useRef<{ctx: AudioContext; master: GainNode} | null>(null);
  const [started, setStarted] = useState(false);
  const [unsupported, setUnsupported] = useState(false);
  const [volume, setVolume] = useState(0.6);
  const [muted, setMuted] = useState(false);
  const [wave, setWave] = useState<OscillatorType>('triangle');
  const [freq, setFreq] = useState(440);
  const [glide, setGlide] = useState(0.5);
  const [dur, setDur] = useState(0.2);
  const [noise, setNoise] = useState(0.5);
  const [sweepFrom, setSweepFrom] = useState(3000);
  const [sweepTo, setSweepTo] = useState(200);

  // Apply volume and mute to the master gain whenever they change.
  useEffect(() => {
    const a = audio.current;
    if (a) a.master.gain.setValueAtTime(muted ? 0 : volume, a.ctx.currentTime);
  }, [volume, muted, started]);
  useEffect(() => () => void audio.current?.ctx.close().catch(() => {}), []);

  /** Creates the AudioContext on the first click (never before), then returns a Beat for "now". */
  const beat = (): Beat | null => {
    if (!audio.current) {
      const Ctor = window.AudioContext ?? (window as unknown as {webkitAudioContext?: typeof AudioContext}).webkitAudioContext;
      if (!Ctor) {
        setUnsupported(true);
        return null;
      }
      const ctx = new Ctor();
      const master = ctx.createGain();
      master.gain.value = muted ? 0 : volume;
      master.connect(ctx.destination);
      audio.current = {ctx, master};
      setStarted(true);
    }
    const {ctx, master} = audio.current;
    if (ctx.state === 'suspended') void ctx.resume().catch(() => {});
    return {ctx, out: master, now: ctx.currentTime + 0.01};
  };

  const play = (fn: (b: Beat) => void) => {
    const b = beat();
    if (b) fn(b);
  };
  const playCustom = () =>
    play((b) => {
      blip(b, b.now, {type: wave, freq, freqTo: glide === 1 ? undefined : freq * glide, dur, gain: 0.15});
      if (noise > 0) noiseBurst(b, b.now, {dur, gain: 0.18 * noise, from: sweepFrom, to: sweepTo});
    });

  return (
    <DemoFrame
      title="Soundboard: blips and noise bursts"
      badge="standalone"
      height={150}
      controls={
        <>
          <Slider label="volume" value={volume} min={0} max={1} step={0.05} onChange={setVolume} format={(v) => `${Math.round(v * 100)}%`} />
          <button className="ew-btn" type="button" aria-pressed={muted} onClick={() => setMuted((m) => !m)}>
            {muted ? 'Muted (tap to unmute)' : 'Mute'}
          </button>
          <span style={{flexBasis: '100%', fontWeight: 600}}>Your own blip</span>
          <span style={{display: 'flex', gap: '0.35rem', flexWrap: 'wrap', flexBasis: '100%'}} role="group" aria-label="Oscillator wave">
            {WAVES.map((w) => (
              <button key={w} className="ew-btn" type="button" aria-pressed={wave === w} onClick={() => setWave(w)}>
                {w}
              </button>
            ))}
          </span>
          <Slider label="frequency (Hz)" value={freq} min={40} max={5000} step={10} onChange={setFreq} />
          <Slider label="glide to (× start)" value={glide} min={0.1} max={1} step={0.05} onChange={setGlide} format={(v) => (v === 1 ? 'no glide' : `${v.toFixed(2)} → ${Math.round(freq * v)} Hz`)} />
          <Slider label="duration (s)" value={dur} min={0.02} max={1} step={0.01} onChange={setDur} format={(v) => v.toFixed(2)} />
          <Slider label="noise burst level" value={noise} min={0} max={1} step={0.05} onChange={setNoise} format={(v) => (v === 0 ? 'off' : v.toFixed(2))} />
          <Slider label="filter sweep from (Hz)" value={sweepFrom} min={80} max={8000} step={10} onChange={setSweepFrom} />
          <Slider label="filter sweep to (Hz)" value={sweepTo} min={40} max={8000} step={10} onChange={setSweepTo} />
        </>
      }
      note={
        unsupported
          ? 'This browser has no Web Audio, so the soundboard is silent.'
          : started
            ? 'Each preset uses the exact frequencies, gains and durations from GameAudio, with the same ±5% pitch wobble.'
            : 'Nothing plays until you press a button: browsers only allow audio after you interact with the page. Start quietly; the volume slider is above.'
      }
    >
      {() => (
        <div style={{display: 'flex', flexWrap: 'wrap', gap: '0.45rem', padding: '0.8rem', alignContent: 'flex-start', height: '100%', overflowY: 'auto', touchAction: 'manipulation'}}>
          <button className="ew-btn ew-primary" type="button" onClick={playCustom}>
            ▶ Play my blip
          </button>
          {PRESETS.map((p) => (
            <button key={p.label} className="ew-btn" type="button" onClick={() => play(p.play)} title={`Used for ${p.use}`}>
              {p.label} <small style={{opacity: 0.7}}>· {p.use}</small>
            </button>
          ))}
        </div>
      )}
    </DemoFrame>
  );
}
