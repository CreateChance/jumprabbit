function createMusic(context) {
  const adventure = [
    ['C', 'E-GA-GE.'], ['G', 'D-GB-A-G'], ['Am', 'E-A-c-BA'], ['F', 'G-FE-D-.'],
    ['C', 'E-GA-GEc'], ['Em', 'B-GE-D-E'], ['F', 'F-AC-DFA'], ['G', 'G---.GAB'],
    ['Am', 'c--BA-E.'], ['Em', 'B--AG-ED'], ['F', 'F-A-c-A.'], ['C', 'G-ED-C-.'],
    ['Dm', 'D-FA-d-c'], ['Am', 'B-AE-G-A'], ['F', 'c-AF-GFE'], ['G', 'D--.G-DB']
  ];
  const battle = [
    ['Am', 'A.A.E-AC'], ['F', 'F.F.c-BA'], ['Dm', 'D.F.A-dc'], ['E', 'B-#E-B-.'],
    ['Am', 'A.E.A-Bc'], ['G', 'd.B.G-ED'], ['F', 'F-A-c-AF'], ['E', 'E.#.B-#B']
  ];
  const pitches = {C:0, D:2, E:4, F:5, G:7, '#':8, A:9, B:11, c:12, d:14};
  const arrangements = [
    {bpm:126, key:0, voice:'square', rhythm:'K.hSK.hh'},
    {bpm:136, key:-3, voice:'triangle', rhythm:'K.hSKhSh'},
    {bpm:108, key:2, voice:'sine', rhythm:'K.h.S..h'},
    {bpm:118, key:-5, voice:'square', rhythm:'K.hSK.hS'},
    {bpm:158, key:-2, voice:'sawtooth', rhythm:'KhShKKSh'}
  ];
  const bus = context.createGain();
  bus.gain.value = 0;
  const filter = context.createBiquadFilter();
  filter.frequency.value = 3200;
  bus.connect(filter).connect(context.destination);
  const noise = context.createBuffer(1, Math.ceil(context.sampleRate * .12), context.sampleRate);
  const samples = noise.getChannelData(0);
  for (let index = 1; index < samples.length; index++) samples[index] = Math.random() - Math.random();

  function play(source, start, length, volume) {
    const envelope = context.createGain();
    envelope.gain.setValueAtTime(0, start);
    envelope.gain.linearRampToValueAtTime(volume, start + .006);
    envelope.gain.exponentialRampToValueAtTime(volume * .46, start + length * .67);
    envelope.gain.linearRampToValueAtTime(0, start + length);
    source.connect(envelope).connect(bus);
    source.start(start);
    source.stop(start + length);
  }

  function note(pitch, start, length, voice, volume) {
    const oscillator = context.createOscillator();
    oscillator.type = voice;
    oscillator.frequency.value = 440 * 2 ** ((pitch - 69) / 12);
    play(oscillator, start, length, volume);
  }

  function drum(hit, start) {
    if (hit === 'K') {
      const kick = context.createOscillator();
      kick.frequency.setValueAtTime(150, start);
      kick.frequency.exponentialRampToValueAtTime(46, start + .1);
      play(kick, start, .14, .055);
    } else if (hit === 'h' || hit === 'S') {
      const hiss = context.createBufferSource();
      hiss.buffer = noise;
      play(hiss, start, hit === 'S' ? .105 : .037, hit === 'S' ? .046 : .021);
    }
  }

  let track = -1, step = 0, next = 0, playing = false;
  function update(index) {
    const now = context.currentTime;
    if (index !== track) {
      track = index;
      step = 0;
      next = now + .035;
    }
    if (!playing) {
      playing = true;
      bus.gain.setTargetAtTime(1, now, .045);
      next = now + .035;
    }
    const combat = track === 4;
    const score = combat ? battle : adventure;
    const {bpm, key, voice, rhythm} = arrangements[track];
    const duration = 30 / bpm;
    if (next < now) next = now + .01;
    while (next < now + .15) {
      const beat = step % 8;
      const [chord, phrase] = score[Math.floor(step / 8)];
      const root = 36 + key + pitches[chord[0]];
      const third = chord.endsWith('m') ? 3 : 4;
      const melody = pitches[phrase[beat]];
      if (melody !== undefined) {
        let span = 1;
        while (phrase[beat + span] === '-') span++;
        const pitch = 72 + key + melody;
        note(pitch, next, duration * (span - .12), voice, voice === 'square' ? .022 : .038);
        if (track === 2) note(pitch + 12, next, duration * .76, 'sine', .012);
      }
      if (combat || beat % 2 === 0) {
        note(root + (beat === 6 ? 7 : beat % 4 ? 12 : 0), next, duration * (combat ? .74 : 1.45), 'triangle', .052);
      }
      if (beat % 2 || track === 2) {
        const arpeggio = [0, third, 7, 12, 7, third, 0, 7];
        note(root + 24 + arpeggio[beat], next, duration * .85, 'triangle', .019);
      }
      drum(rhythm[beat], next);
      step = (step + 1) % (score.length * 8);
      next += duration;
    }
  }

  function pause() {
    if (!playing) return;
    playing = false;
    bus.gain.setTargetAtTime(0, context.currentTime, .018);
  }
  return {update, pause};
}
