const byId = id => document.getElementById(id);
const clamp = (value, low, high) => Math.min(high, Math.max(low, value));
const saveKey = 'star-rabbit-v1';
const fresh = () => ({stage:0, unlocked:0, records:{}, level:1, xp:0, coins:0, points:0, skills:[0,0,0,0], sound:true, music:true});
let data = fresh();
try { Object.assign(data, JSON.parse(localStorage.getItem(saveKey))); } catch {}
function save() {
  try { localStorage.setItem(saveKey, JSON.stringify(data)); } catch {}
}
let stage, hero, camera, checkpoint, gemCount, shots, effects, warnings, shake, screen = '', messageTime = 0;
let audio, music, active = false, worldOffset = 0;
const maxHealth = () => 4 + data.skills[0];
const required = () => 75 + (data.level - 1) * 37;
const trainingCost = index => 75 + data.skills[index] * 40;
const stageNumber = index => `${floor(index / 3) + 1}-${index % 3 + 1}`;
const held = new Map();
const gamepad = createGamepad();
function isHeld(action) {
  for (const value of held.values()) if (value === action) return true;
  return false;
}
const bindings = {KeyA:'left', ArrowLeft:'left', KeyD:'right', ArrowRight:'right', Space:'jump', KeyW:'jump', ArrowUp:'jump', KeyJ:'fire', KeyK:'dash', KeyL:'star'};
function tone(freq, end, length = .12, type = 'square', volume = .035, delay = 0) {
  if (!data.sound || !audio) return;
  const start = audio.currentTime + delay;
  const source = audio.createOscillator();
  const gain = audio.createGain();
  source.type = type;
  source.frequency.setValueAtTime(freq, start);
  source.frequency.exponentialRampToValueAtTime(end, start + length);
  gain.gain.setValueAtTime(volume, start);
  gain.gain.exponentialRampToValueAtTime(.0001, start + length);
  source.connect(gain).connect(audio.destination);
  source.start(start);
  source.stop(start + length);
}
function unlockAudio() {
  if (!window.AudioContext || !data.sound) return;
  audio ||= new AudioContext();
  music ||= createMusic(audio);
  if (audio.state === 'suspended') audio.resume();
}
function updateMusic() {
  if (!music) return;
  if (!data.sound || !data.music || screen || document.hidden || !document.hasFocus()) music.pause();
  else music.update(byId('boss').hidden ? theme : 4);
}
function jingle() {
  [523,659,784,1047].forEach((note, step) => tone(note, note, .27, 'square', .027, step * .09));
}
function message(text, time = 2) {
  byId('message').textContent = text;
  byId('message').style.opacity = 1;
  messageTime = time;
}
function updateHud() {
  const hearts = byId('hearts');
  hearts.replaceChildren();
  for (let slot = 0; slot < maxHealth(); slot++) {
    const element = document.createElement('canvas');
    icon(element, slot < hero.hp ? 'heart' : 'empty');
    hearts.append(element);
  }
  byId('level').textContent = `LV.${data.level}`;
  byId('xp').style.width = `${100 * data.xp / required()}%`;
  byId('coins').textContent = String(data.coins).padStart(2, '0');
  byId('gems').textContent = `${gemCount}/3`;
  byId('number').textContent = stageNumber(data.stage);
  byId('name').textContent = stages[data.stage][0];
  byId('notice').hidden = !talents.some((entry, index) => data.skills[index] < entry[3] && (data.points || data.coins >= trainingCost(index)));
  icon(byId('speaker'), data.sound ? 'sound' : 'mute');
  const boss = stage.enemies.find(enemy => enemy.type === 'king' && enemy.hp > 0);
  byId('boss').hidden = !(boss && hero.left > stage.origin);
  if (!byId('boss').hidden) {
    byId('boss').querySelector('strong').textContent = bosses[theme];
    byId('boss').querySelector('i').style.width = `${100 * boss.hp / boss.max}%`;
  }
}
function reward(xp, coins = 0) {
  data.xp += xp;
  data.coins += coins;
  while (data.xp >= required()) {
    data.xp -= required();
    data.level++;
    data.points++;
    hero.hp = maxHealth();
    jingle();
    message(`等级提升！ Lv.${data.level}  ·  生命回满  ·  天赋点 +1`, 3);
  }
  updateHud();
  save();
}
function respawn() {
  hero = {
    left:checkpoint.left, top:checkpoint.top, vx:0, vy:0, dir:1, hp:maxHealth(),
    floor:stage.blocks.find(block => block.kind === 'land' && checkpoint.left >= block.left && checkpoint.left <= block.left + block.size),
    grace:.1, jumps:2, queue:0, inv:0, rush:0, fire:0, dash:0, star:0, cast:0, boost:0
  };
  camera = Math.max(0, hero.left - W * .25);
  shots = [];
  effects = [];
  warnings = [];
  shake = 0;
  updateHud();
}
function startStage(index) {
  returnScreen = '';
  data.stage = index;
  theme = floor(index / 3);
  stage = buildStage(index);
  checkpoint = {left:80, top:207};
  gemCount = 0;
  active = false;
  byId('message').style.opacity = 0;
  messageTime = 0;
  respawn();
  closeScreen();
  save();
}
function burst(left, top, color, count = 10, speed = 65) {
  for (let item = 0; item < count; item++) {
    const angle = Math.random() * 6.28;
    const force = speed * (.3 + Math.random());
    effects.push({left, top, color, vx:Math.cos(angle) * force, vy:sin(angle) * force - 26, time:.16 + Math.random() * .28, size:1 + floor(Math.random() * 3)});
  }
}
function hurt(enemy, damage) {
  if (enemy.hp <= 0) return;
  enemy.hp -= damage;
  enemy.flash = .12;
  burst(enemy.left, enemy.top - 10, '#ffcf3c', 6);
  tone(145, 44, .14, 'triangle', .12);
  if (enemy.hp <= 0) {
    burst(enemy.left, enemy.top - 9, '#ff7754', 15, 100);
    if (enemy.type === 'king') {
      shake = .35;
      gamepad.rumble(350, .9, .6);
      warnings = [];
      shots = shots.filter(shot => !shot.bad);
      message('首领已击败！前往右侧星门');
      jingle();
      reward(60, 12);
    } else reward(9, 2);
  } else if (enemy.type === 'king') updateHud();
}
function damage(fall = false) {
  if (!fall && (hero.inv > 0 || hero.rush > 0)) return;
  hero.hp--;
  shake = .19;
  gamepad.rumble(180, .7, .35);
  tone(260, 57, .29, 'sawtooth');
  if (hero.hp <= 0) {
    updateHud();
    showScreen('lost');
    return;
  }
  if (fall) {
    const health = hero.hp;
    respawn();
    hero.hp = health;
  } else {
    hero.vy = -172;
    hero.floor = null;
    hero.vx = -hero.dir * 94;
  }
  hero.inv = 1.5;
  updateHud();
}
function cast(action) {
  if (hero[action] > 0 || hero.rush > 0) return;
  const {left, top, dir} = hero;
  if (action === 'fire') {
    hero.fire = .36 - data.skills[1] * .045;
    hero.cast = .18;
    shots.push({left:left + dir * 9, top:top - 11, vx:dir * 264, vy:0, time:1.05});
    tone(590, 120, .19, 'triangle', .12);
  } else if (action === 'dash') {
    gamepad.rumble(80, .1, .45);
    hero.dash = 1.6 - data.skills[2] * .25;
    hero.rush = .17;
    hero.vy = 0;
    hero.inv = Math.max(hero.inv, .31);
    hero.floor = null;
    hero.jumps = Math.min(hero.jumps, 1);
    tone(270, 780, .2, 'sawtooth', .022);
  } else if (action === 'star') {
    hero.star = 10 - data.skills[3] * 2;
    hero.inv = Math.max(hero.inv, .62);
    shake = .22;
    effects.push({ring:true, left, top:top - 13, time:.48});
    for (let pos = -120; pos <= 120; pos += 30) {
      effects.push({star:true, left:left + pos, top:top - 155 - Math.random() * 60, time:.52, vx:-15, vy:373});
    }
    stage.enemies.forEach(enemy => {
      if (Math.hypot(enemy.left - left, enemy.top - top) < 150) hurt(enemy, 5 + data.skills[3] * 2);
    });
    shots = shots.filter(shot => !shot.bad || Math.abs(shot.left - left) > 150);
    tone(145, 1300, .53, 'triangle', .17);
    tone(1000, 360, .51, 'square', .033);
  }
}
function press(action, source) {
  if (screen) return;
  active = true;
  held.set(source, action);
  if (action === 'jump') hero.queue = .14;
  if (action === 'left' || action === 'right') hero.dir = action === 'left' ? -1 : 1;
  if (['fire','star','dash'].includes(action)) cast(action);
}
function moveHero(dt) {
  for (const key of ['inv','rush','fire','dash','star','cast','grace','queue','boost']) hero[key] = Math.max(0, hero[key] - dt);
  if (isHeld('fire')) cast('fire');
  const direction = Number(isHeld('right')) - Number(isHeld('left'));
  const gripping = hero.floor && theme !== 2;
  const acceleration = dt * (gripping ? 1340 : theme === 2 && hero.floor ? 465 : 870);
  if (hero.rush > 0) {
    hero.vx = hero.dir * 383;
    burst(hero.left, hero.top - 12, '#67f9ff', 2, 32);
  } else {
    if (direction) hero.dir = direction;
    hero.vx = clamp(hero.vx, -141, 141);
    hero.vx += clamp(direction * 141 - hero.vx, -acceleration, acceleration);
    if (hero.queue && (hero.grace || hero.jumps > 0)) {
      const air = !hero.grace;
      hero.vy = air ? -266 : -303;
      hero.jumps = air ? 0 : 1;
      hero.queue = hero.grace = 0;
      hero.floor = null;
      burst(hero.left, hero.top, air ? '#65f8ff' : '#ffffd7', air ? 10 : 5, 42);
      tone(air ? 540 : 310, air ? 990 : 725, .16);
    }
    hero.vy = Math.min(375, hero.vy + dt * (hero.vy < 0 && !hero.boost && !isHeld('jump') ? 1200 : 720));
  }
  if (hero.floor) {
    hero.left += hero.floor.travel || 0;
    hero.top = hero.floor.top;
  }
  const oldLeft = hero.left;
  hero.left = clamp(hero.left + hero.vx * dt, 9, stage.goal + 36);
  for (const block of stage.blocks) {
    if (block.kind !== 'land' || hero.top <= block.top + 1) continue;
    const left = block.left - 6;
    const right = block.left + block.size + 6;
    if (hero.left <= left || hero.left >= right) continue;
    hero.left = oldLeft <= left ? left : right;
    hero.vx = 0;
  }
  const last = hero.top;
  hero.top += hero.vy * dt;
  const previous = hero.floor;
  hero.floor = null;
  for (const block of stage.blocks) {
    if (hero.left <= block.left - 6 || hero.left >= block.left + block.size + 6) continue;
    if (hero.vy >= 0 && last <= (block.previous ?? block.top) + 1 && hero.top >= block.top) {
      hero.top = block.top;
      hero.vy = 0;
      hero.floor = block;
      hero.grace = .095;
      hero.jumps = 2;
      if (!previous && !hero.rush) burst(hero.left, hero.top, '#ffecbc', 4, 24);
    }
  }
  for (const spring of stage.springs) {
    if (!hero.floor || hero.top !== spring.top || Math.abs(hero.left - spring.left) > 11) continue;
    hero.vy = -434;
    hero.floor = null;
    hero.grace = 0;
    hero.jumps = 1;
    hero.boost = .62;
    burst(hero.left, hero.top, '#ffeb53', 13);
    tone(177, 1250, .34, 'triangle', .19);
  }
  if (!hero.floor && !hero.grace) hero.jumps = Math.min(hero.jumps, 1);
  if (hero.top > H + 25) damage(true);
  if (hero.top < 27) { hero.top = 27; hero.vy = Math.max(0, hero.vy); }
  const follow = clamp(hero.left - W * .32, 0, Math.max(0, stage.goal - W * .74));
  camera += (follow - camera) * Math.min(1, dt * 8);
}
function interact() {
  for (const drop of stage.drops) {
    if (drop.taken || Math.abs(drop.left - hero.left) > 14 || Math.abs(drop.top - hero.top + 13) > 19) continue;
    drop.taken = true;
    if (drop.type === 'gem') {
      gemCount++;
      message(`星晶 ${gemCount}/3  ·  +25 经验`, 1.45);
      jingle();
      reward(25, 5);
    } else if (drop.type === 'heart') {
      hero.hp = Math.min(maxHealth(), hero.hp + 1);
      updateHud();
      tone(320, 640, .24);
    } else {
      tone(940, 1240, .11, 'square', .021);
      reward(2, 1);
    }
    burst(drop.left, drop.top, drop.type === 'gem' ? '#85faff' : '#ffef6c');
  }
  for (const spike of stage.spikes) {
    if (Math.abs(hero.left - spike.left) < 12 && hero.top > spike.top - 7 && hero.top < spike.top + 10) damage();
  }
  for (const flag of stage.flags) {
    if (hero.left >= flag.left && flag.left > checkpoint.left) {
      checkpoint = flag;
      hero.hp = maxHealth();
      updateHud();
      message('检查点已激活  ·  生命回满');
      tone(520, 990, .25);
    }
  }
  if (stage.arena) {
    const fighting = hero.left > stage.origin && stage.enemies.some(enemy => enemy.type === 'king' && enemy.hp > 0);
    if (byId('boss').hidden === fighting) updateHud();
  }
  if (hero.left >= stage.goal - 12 && hero.floor && !screen) {
    if (stage.enemies.some(enemy => enemy.type === 'king' && enemy.hp > 0)) {
      if (!messageTime) message('先击败首领，解除星门封印');
      return;
    }
    const previous = data.records[data.stage];
    data.records[data.stage] = Math.max(previous || 0, gemCount);
    data.unlocked = Math.min(stages.length - 1, Math.max(data.unlocked, data.stage + 1));
    reward(30, 10);
    jingle();
    showScreen('won');
  }
}
function bossAttack(enemy, dt) {
  if (hero.left < stage.origin) return;
  enemy.special -= dt;
  if (enemy.special > 0) return;
  enemy.special = enemy.hp < enemy.max / 2 ? 3 : 4.2;
  tone(700, 260, .38, 'triangle', .12);
  message(`${bossMoves[theme]}！避开红色预警`, 1.1);
  const target = hero.left;
  const warn = (left, top, vx, vy, time) => warnings.push({left, top, vx, vy, time});
  if (theme === 2) {
    for (const side of [-1, 1]) warn(target + side * 113, 194, -side * 144, 0, .75);
  } else {
    const count = [1, 2, 0, 3][theme];
    for (let offset = -count; offset <= count; offset++) {
      const rise = theme === 0 || (theme === 3 && offset % 2 === 0);
      warn(target + offset * 38, rise ? 202 : 47, 0, rise ? -193 : 193, .85 + Math.abs(offset) * .12);
    }
  }
}
function updateCombat(dt) {
  warnings = warnings.filter(warning => {
    warning.time -= dt;
    if (warning.time > 0) return true;
    shots.push({...warning, time:1.4, bad:true});
    tone(310, 120, .16, 'triangle', .12);
    return false;
  });
  for (const enemy of stage.enemies) {
    if (enemy.hp <= 0 || Math.abs(enemy.left - hero.left) > Math.max(W, 370)) continue;
    const king = enemy.type === 'king';
    const bat = enemy.type === 'bat';
    const size = king ? 21 : 9;
    const height = king ? 43 : bat ? 11 : 16;
    enemy.age += dt;
    enemy.flash = Math.max(0, enemy.flash - dt);
    enemy.left += enemy.dir * dt * (king ? 53 + 7 * theme : bat ? 45 : 24 + theme * 6);
    if (Math.abs(enemy.left - enemy.start) >= enemy.radius) enemy.dir = enemy.left < enemy.start ? 1 : -1;
    if (bat) enemy.top = enemy.base + sin(enemy.age * 3) * 15;
    if (king) {
      enemy.top = enemy.base - Math.max(0, sin(enemy.age * 2.4)) * 54;
      bossAttack(enemy, dt);
    }
    if ((king || enemy.type === 'mage') && Math.abs(enemy.left - hero.left) < 239 && (!king || hero.left >= stage.origin)) {
      enemy.cooldown -= dt;
      if (enemy.cooldown <= 0) {
        enemy.cooldown = king ? 1.56 - theme * .18 : 2.25;
        const angle = Math.atan2(hero.top - 11 - enemy.top + height / 2, hero.left - enemy.left);
        const spread = king && theme > 0 ? [-.34, 0, .34] : [0];
        for (const offset of spread) shots.push({left:enemy.left, top:enemy.top - height / 2, vx:Math.cos(angle + offset) * 99, vy:sin(angle + offset) * 99, time:3.1, bad:true});
      }
    }
    for (const shot of shots) {
      if (shot.bad || shot.time <= 0) continue;
      if (Math.abs(shot.left - enemy.left) < size + 4 && shot.top > enemy.top - height - 5 && shot.top < enemy.top + 5) {
        shot.time = 0;
        hurt(enemy, 1 + data.skills[1]);
      }
    }
    if (enemy.hp <= 0 || Math.abs(hero.left - enemy.left) > size + 6 || hero.top < enemy.top - height || hero.top - 22 > enemy.top) continue;
    if (hero.rush) {
      if (!enemy.flash) hurt(enemy, 3);
    } else if (hero.vy > 20 && hero.top <= enemy.top - height + 10) {
      hero.vy = isHeld('jump') ? -295 : -202;
      hero.jumps = 1;
      hero.floor = null;
      hurt(enemy, 3);
      tone(340, 760, .12);
    } else damage();
  }
  shots = shots.filter(shot => {
    shot.left += shot.vx * dt;
    shot.top += shot.vy * dt;
    shot.time -= dt;
    if (shot.bad && Math.abs(shot.left - hero.left) < 11 && Math.abs(shot.top - hero.top + 12) < 15) {
      damage();
      return false;
    }
    return shot.time > 0;
  });
}
function update(dt) {
  if (screen) return;
  clock += dt;
  if (messageTime > 0) {
    messageTime = Math.max(0, messageTime - dt);
    if (!messageTime) byId('message').style.opacity = 0;
  }
  shake = Math.max(0, shake - dt);
  for (const block of stage.blocks) {
    if (block.kind !== 'lift') continue;
    const phase = sin(clock * 1.5 + block.start);
    block.travel = block.start + phase * block.dx - block.left;
    block.previous = block.top;
    block.left += block.travel;
    block.top = block.base + phase * block.dy;
  }
  if (!active) return;
  moveHero(dt);
  if (!screen) updateCombat(dt);
  if (!screen) interact();
  effects = effects.filter(effect => {
    effect.time -= dt;
    if (!effect.ring) {
      effect.left += effect.vx * dt;
      effect.top += effect.vy * dt;
      effect.vy += 205 * dt;
    }
    return effect.time > 0;
  });
}

function drawHero() {
  if (hero.inv > 0 && !hero.rush && floor(clock * 13) % 2) return;
  const running = Math.abs(hero.vx) > 12;
  const air = !hero.floor;
  const step = running && !air ? round(sin(clock * 20) * 2) : 0;
  const bounce = air ? 0 : running ? Math.abs(step) : round((sin(clock * 3) + 1) * .6);
  ctx.save();
  ctx.translate(round(hero.left), round(hero.top));
  ctx.scale(hero.dir, 1);
  if (hero.floor) oval('#0a3d4480', 0, 1, 11, 2);
  if (hero.rush) {
    for (let trail = 1; trail <= 4; trail++) {
      ctx.globalAlpha = .42 / trail;
      stamp('bunny', -trail * 8, -2);
    }
    ctx.globalAlpha = 1;
  }
  stamp('scarf', -11, -6 - bounce + round(sin(clock * 9)), false);
  stamp('foot', -4 - step, -Math.max(0, -step) - (air ? 3 : 0));
  stamp('foot', 4 + step, -Math.max(0, step));
  stamp('bunny', 0, -2 - bounce);
  if (hero.cast > 0) stamp('fire', 12, -8, false, .75);
  ctx.restore();
}
function drawPortal() {
  const center = stage.goal;
  const locked = stage.enemies.some(enemy => enemy.type === 'king' && enemy.hp > 0);
  const color = locked ? '#ff6b7c' : '#59ffff';
  oval(ink, center, 165, 23, 24);
  rect(ink, center - 23, 165, 46, 40);
  oval(color, center, 165, 18, 18);
  rect(color, center - 18, 165, 36, 40);
  oval('#3940a6', center, 165, 15, 15);
  rect('#3940a6', center - 15, 165, 30, 40);
  for (const side of [-1, 1]) {
    for (let step = 0; step < 5; step++) rect('#9eb3db',center + side * 21 - 3, 166 + step * 8, 6, 7);
  }
  for (let item = 0; item < 14; item++) rect(color, center + sin(item * 9 + clock) * 12, 199 - (item * 17 + clock * 23) % 42, 2, 2);
  stamp('star', center, 151 + sin(clock * 4) * 2, false, 1.4);
}
const cooldowns = [...document.querySelectorAll('#guide button')];
function render() {
  ctx.save();
  if (worldOffset) {
    rect(palettes[theme][9], 0, worldOffset + H - 1, W, canvas.height);
    ctx.translate(0, worldOffset);
  }
  if (shake) ctx.translate(round((Math.random() - .5) * 22 * shake), 0);
  background(camera, worldOffset);
  ctx.translate(-round(camera), 0);
  const visible = (left, width = 0) => left + width > camera - 80 && left < camera + W + 80;
  for (const item of stage.decor) {
    if (!visible(item.left)) continue;
    if (item.type === 'tree') tree(item.left, item.top);
    if (item.type === 'flowers') plants(item.left, item.top, item.left);
    if (item.type === 'sign') sign(item.left, item.top);
    if (item.type === 'bush') {
      leaves(item.left, item.top - 9, 19, false);
      leaves(item.left - 13, item.top - 4, 12, true);
      leaves(item.left + 14, item.top - 5, 11, true);
    }
  }
  for (const block of stage.blocks) {
    if (!visible(block.left, block.size)) continue;
    platform(block);
  }
  for (const {left, top} of stage.springs) {
    if (!visible(left)) continue;
    rect(ink, left - 11, top - 3, 22, 3);
    for (let step = 0; step < 3; step++) rect('#bfeaff', left - 6 + step % 2 * 2, top - 4 - step * 2, 11, 2);
    rect(ink, left - 11, top - 13, 22, 6);
    rect('#ff4268', left - 10, top - 12, 20, 4);
    rect('#ffcf43', left - 10, top - 12, 20, 2);
    for (let step = 0; step < 4; step++) rect('#fff477', left - step - 1, top - 23 + step + sin(clock * 6) * 2, step * 2 + 2, 2);
  }
  for (const spike of stage.spikes) if (visible(spike.left)) stamp('spike', spike.left, spike.top);
  for (const flag of stage.flags) {
    if (!visible(flag.left)) continue;
    rect(ink, flag.left - 2, flag.top - 42, 5, 42);
    rect('#ffeac5', flag.left - 1, flag.top - 41, 2, 40);
    stamp('flag', flag.left + 7, flag.top - 31, false, 1.5);
    if (checkpoint.left >= flag.left) stamp('star', flag.left, flag.top - 49 + sin(clock * 4));
  }
  if (visible(stage.goal)) drawPortal();
  for (const drop of stage.drops) {
    if (drop.taken || !visible(drop.left)) continue;
    const phase = clock * 3 + drop.left * .034;
    const gem = drop.type === 'gem';
    const top = drop.top + sin(phase) * 2;
    if (gem) {
      oval('#47e8ff4d', drop.left, top, 13, 13);
      for (let step = 0; step < 4; step++) rect('#fff', drop.left + sin(phase + step * 7) * 14, top + Math.cos(phase + step * 7) * 13, 2, 2);
    }
    stamp(drop.type, drop.left, top + (gem ? 9 : 6), false, gem ? 1.5 : 1, drop.type === 'coin' ? .76 + .24 * Math.cos(phase) : 1);
    if (sin(phase) > .8) {
      rect('#fff', drop.left + 3, top - 8, 1, 5);
      rect('#fff', drop.left + 1, top - 6, 5, 1);
    }
  }
  for (const enemy of stage.enemies) {
    if (!visible(enemy.left) || enemy.hp <= 0) continue;
    const {left, top, type} = enemy;
    if (type !== 'bat') {
      oval('#0e384466', left, enemy.base + 1, type === 'king' ? 20 : 10, 2);
      const step = round(sin(clock * 9) * 1.6);
      rect(ink, left - 6 - step, top - 4, 6, 4);
      rect(ink, left + step, top - 4, 6, 4);
    }
    if (enemy.flash > 0) ctx.filter = 'brightness(4)';
    if (type === 'mage') ctx.filter = 'hue-rotate(250deg)';
    stamp(type === 'mage' ? 'shroom' : type, left, top - (type === 'shroom' || type === 'mage' ? 2 : 0), enemy.dir === 1, type === 'king' ? 2.65 : 1);
    ctx.filter = 'none';
    if (type === 'mage') stamp('star', left, top - 18, false, .65);
    if (enemy.hp < enemy.max && type !== 'king') {
      rect(ink, left - 9, top - 29, 18, 4);
      rect('#ff6c79', left - 8, top - 28, 16 * enemy.hp / enemy.max, 2);
    }
  }
  drawHero();
  for (const warning of warnings) {
    const {left, top, vx, time} = warning;
    ctx.globalAlpha = .2 + .1 * sin(time * 23);
    if (vx) rect('#ff2345', left + (vx > 0 ? 0 : -226), top - 8, 226, 16);
    else rect('#ff2345', left - 9, 36, 18, 169);
    ctx.globalAlpha = 1;
    oval('#962541', left, top - 8, 7, 8);
    rect('#fff19e', left - 1, top - 13, 2, 6);
    rect('#fff19e', left - 1, top - 5, 2, 2);
  }
  for (const shot of shots) {
    if (shot.bad) {
      oval('#451644', shot.left, shot.top, 6, 6);
      oval('#ff3176', shot.left, shot.top, 5, 5);
      oval('#ffc5eb', shot.left, shot.top, 3, 3);
    } else {
      rect('#ff7628', shot.left - (shot.vx > 0 ? 11 : 0), shot.top - 1, 11, 3);
      stamp('fire', shot.left, shot.top + 5, shot.vx > 0);
    }
  }
  for (const effect of effects) {
    ctx.globalAlpha = clamp(effect.time * 6, 0, 1);
    if (effect.ring) {
      const radius = (1 - effect.time / .48) * 150;
      for (let angle = 0; angle < Math.PI * 2; angle += .035) rect('#fffeba', effect.left + radius * sin(angle), effect.top + radius * Math.cos(angle), 4, 4);
    } else if (effect.star) stamp('star', effect.left, effect.top, false, 1.5);
    else rect(effect.color, effect.left, effect.top, effect.size, effect.size);
  }
  ctx.globalAlpha = 1;
  for (let item = 0; item < 20; item++) {
    const left = camera + (randomAt(item) * W + clock * 6) % W;
    const top = 98 + randomAt(item * 11) * 120 + sin(clock + item) * 6;
    rect(theme === 2 ? '#ffffff' : '#fff3b9aa', left, top, 2, 1);
  }
  ctx.restore();
  for (const button of cooldowns) {
    const time = hero[button.dataset.key];
    const label = time ? `${time.toFixed(1)}s` : '';
    const badge = button.querySelector('i');
    if (badge.textContent !== label) badge.textContent = label;
  }
}

function closeScreen() {
  screen = '';
  byId('overlay').hidden = true;
  held.clear();
}
function showScreen(type, preferred) {
  screen = type;
  music?.pause();
  held.clear();
  byId('overlay').hidden = false;
  const modal = byId('modal');
  const close = '<button class="close" data-action="resume" aria-label="关闭">×</button>';
  const button = (label, action, primary = false, disabled = false) => `<button data-action="${action}" ${primary ? 'class="primary"' : ''} ${disabled ? 'disabled' : ''}>${label}</button>`;
  const actions = `<div class="row">${button('世界地图','map')}${button('重新挑战','restart')}</div>`;
  if (type === 'pause') {
    modal.innerHTML = `${close}<h2>暂停冒险</h2>
      <p>向右抵达星门，收集每关的 3 枚星晶。<br>踩踏或施放技能消灭敌人，旗帜可存下复活点。</p>
      <p class="keyboard-only">A / D 或 ← → 移动，空格连按两次二段跳<br>J 连发火球 · K 无敌冲刺 · L 范围星落<br>U 升级天赋 · M 世界地图 · Esc 暂停<br>连接手柄后，按任意键启用手柄操作</p>
      <p class="pad-only">左摇杆或十字键移动 · <kbd data-pad="jump"></kbd> 连按两次二段跳<br><kbd data-pad="fire"></kbd> 连发火球 · <kbd data-pad="dash"></kbd> 无敌冲刺 · <kbd data-pad="star"></kbd> 范围星落<br><kbd data-pad="map"></kbd> 地图 · <kbd data-pad="growth"></kbd> 天赋 · <kbd data-pad="sound"></kbd> 声音 · <kbd data-pad="pause"></kbd> 暂停</p>
      <div class="row">${button('继续冒险','resume',true)}${button('天赋升级','growth')}</div>${actions}
      <div class="row">${button(`背景音乐：${data.music ? '开' : '关'}`,'music')}</div>`;
  } else if (type === 'growth') {
    modal.innerHTML = `${close}<h2>天赋升级</h2><p>Lv.${data.level}　经验 ${data.xp}/${required()}　天赋点 ${data.points}　金币 ${data.coins}</p>` +
      talents.map(([image, title, description, limit], index) => {
        const maxed = data.skills[index] >= limit;
        const label = maxed ? '已满级' : data.points ? '1 天赋点' : `${trainingCost(index)} 金币`;
        return `<div class="row talent"><canvas data-icon="${image}"></canvas><div>${title}<span>${data.skills[index]}/${limit}</span><small>${description}</small></div>${button(label,`train:${index}`,true,maxed || (!data.points && data.coins < trainingCost(index)))}</div>`;
      }).join('') + '<p>每升一级获得 1 点，天赋点用完可用金币升级。</p>';
    modal.querySelectorAll('canvas').forEach(element => icon(element, element.dataset.icon));
  } else if (type === 'map') {
    const total = Object.values(data.records).reduce((sum, value) => sum + value, 0);
    modal.innerHTML = `${close}<h2>世界地图</h2><p>已通关 ${Object.keys(data.records).length}/12　星晶 ${total}/36</p>` + worlds.map((name, area) => {
      return `<p>${name}</p><div class="row">` + stages.slice(area * 3, area * 3 + 3).map(([title], order) => {
        const index = area * 3 + order;
        const best = data.records[index];
        const status = index > data.unlocked ? '未解锁' : best != null ? '◆'.repeat(best) + '◇'.repeat(3 - best) : index === data.stage ? '挑战中' : '可挑战';
        return button(`${stageNumber(index)} ${title}<small>${status}</small>`, `stage:${index}`, index === data.stage, index > data.unlocked);
      }).join('') + '</div>';
    }).join('');
  } else if (type === 'lost') {
    modal.innerHTML = `<h2>再试一次！</h2><p>已保留金币、经验和本关收集进度。<br>试试用冲刺穿过敌人和尖刺。</p><div class="row">${button('从检查点复活','revive',true)}</div>${actions}`;
  } else if (type === 'won') {
    const final = data.stage === stages.length - 1;
    modal.innerHTML = `<h2>${final ? '浮岛远征完成！' : '关卡完成！'}</h2><p>${stageNumber(data.stage)} ${stages[data.stage][0]}　星晶 ${gemCount}/3</p>
      <p>通关奖励　+30 经验　+10 金币</p><div class="row">${final ? button('回到世界地图','map',true) : button('下一关','next',true)}${button('再次挑战','restart')}</div>`;
  }
  modal.insertAdjacentHTML('beforeend', `<div class="pad-only menu-hints">方向键选择　<kbd data-pad="jump"></kbd> 确认${['won','lost'].includes(type) ? '' : '　<kbd data-pad="dash"></kbd> 返回'}</div>`);
  modal.scrollTop = 0;
  gamepad.prepareMenu(preferred);
}
let returnScreen = '';
function menu(action) {
  const [key, value] = action.split(':');
  if (key === 'music') {
    data.music = !data.music;
    save();
    showScreen('pause', action);
  } else if (key === 'sound') {
    data.sound = !data.sound;
    unlockAudio();
    tone(520, 690);
    updateMusic();
    save();
    updateHud();
  } else if (key === 'resume') {
    if (screen === 'won' || screen === 'lost') return;
    if (returnScreen && ['map','growth'].includes(screen)) showScreen(returnScreen);
    else closeScreen();
    returnScreen = '';
  } else if (key === 'train') {
    const index = Number(value);
    if (data.skills[index] >= talents[index][3]) return;
    if (data.points) data.points--;
    else if (data.coins >= trainingCost(index)) data.coins -= trainingCost(index);
    else return;
    data.skills[index]++;
    if (!index) hero.hp = maxHealth();
    jingle();
    updateHud();
    save();
    showScreen('growth', action);
  } else if (key === 'stage') {
    if (Number(value) <= data.unlocked) startStage(Number(value));
  } else if (key === 'restart') startStage(data.stage);
  else if (key === 'next') startStage(data.stage + 1);
  else if (key === 'revive') {
    respawn();
    hero.inv = 2;
    closeScreen();
  } else {
    returnScreen = screen;
    showScreen(key);
  }
}
document.addEventListener('keydown', event => {
  const action = bindings[event.code];
  if (action || ['Escape','KeyP','KeyU','KeyM'].includes(event.code)) event.preventDefault();
  if (event.repeat) return;
  unlockAudio();
  if (['Escape','KeyP'].includes(event.code)) menu(screen ? 'resume' : 'pause');
  else if (event.code === 'KeyU' && (!screen || screen === 'growth')) menu(screen ? 'resume' : 'growth');
  else if (event.code === 'KeyM' && (!screen || screen === 'map')) menu(screen ? 'resume' : 'map');
  else if (action) press(action, event.code);
});
document.addEventListener('keyup', event => held.delete(event.code));
byId('scene').addEventListener('click', unlockAudio);
document.addEventListener('click', event => {
  const button = event.target.closest('button[data-action]');
  if (button) {
    unlockAudio();
    menu(button.dataset.action);
    button.blur();
  } else if (event.target === byId('overlay')) menu('resume');
});
document.querySelectorAll('[data-key]').forEach(button => {
  button.addEventListener('pointerdown', event => {
    event.preventDefault();
    button.setPointerCapture(event.pointerId);
    unlockAudio();
    press(button.dataset.key, event.pointerId);
  });
  button.addEventListener('lostpointercapture', event => held.delete(event.pointerId));
});
window.addEventListener('blur', () => {
  music?.pause();
  held.clear();
  if (active && !screen) menu('pause');
});
document.addEventListener('visibilitychange', updateMusic);
function resize() {
  const ratio = innerWidth / innerHeight;
  W = Math.max(268, round(H * ratio));
  canvas.width = W;
  canvas.height = Math.max(H, round(W / ratio));
  worldOffset = round((canvas.height - H) * .49);
  ctx.imageSmoothingEnabled = false;
}
window.addEventListener('resize', resize);
resize();
startStage(data.stage);
let lastFrame = performance.now();
let elapsed = 0;
function frame(now) {
  gamepad.poll(now);
  elapsed += Math.min(.08, (now - lastFrame) / 1000);
  lastFrame = now;
  while (elapsed >= 1 / 120) {
    update(1 / 120);
    elapsed -= 1 / 120;
  }
  updateMusic();
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
