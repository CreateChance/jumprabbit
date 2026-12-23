const canvas = document.querySelector('#scene');
const ctx = canvas.getContext('2d', { alpha: false });
const H = 270;
let W = 480;
let clock = 0;
let theme = 0;
const palettes = [
  ['#3287eb','#63cfff','#c6faff','#fffef1','#abe4ff','#83d5ec','#53bacd','#268eaa','#126d85','#0e485c','#edff76','#9dea32','#4bc329','#19903c','#106344','#0a4442','#ab613b','#844330','#62332d','#442638'],
  ['#705adc','#ff9d99','#ffdf93','#fff4cc','#ffb79b','#eb998d','#c57087','#97507c','#673b74','#422854','#fff285','#ffc538','#ff8330','#df493a','#98324a','#622343','#bd604c','#9a4452','#78354e','#41223b'],
  ['#25488d','#58b7dc','#cbfff5','#ffffff','#ace6ff','#88c9eb','#5ea8da','#3885bb','#2b5a97','#183468','#fff','#c3ffff','#7deaff','#45b9e6','#2266b0','#263e86','#638aca','#435ca0','#334981','#1b2b55'],
  ['#281654','#643eb4','#f68acc','#ffd5e0','#b575db','#965bd0','#7543ae','#522e91','#37195e','#211442','#fff6b9','#ffbe65','#fe6c5b','#d83664','#802458','#541e53','#8c4872','#623660','#462547','#2b193e']
];
const ink = '#17203a';
const sin = Math.sin;
const floor = Math.floor;
const round = Math.round;
function randomAt(seed) {
  const value = sin(seed * 127.1 + 311.7) * 43758.5453;
  return value - floor(value);
}
function rect(color, left, top, width, height) {
  ctx.fillStyle = color;
  ctx.fillRect(round(left), round(top), round(width), round(height));
}
function oval(color, center, top, radius, height, step = 1) {
  ctx.fillStyle = color;
  for (let offset = -height; offset <= height; offset += step) {
    const span = Math.max(1, round(radius * Math.sqrt(1 - (offset / (height + .5)) ** 2) / step)) * step;
    ctx.fillRect(round(center - span), round(top + offset), span * 2, step);
  }
}
const colors = {
  '#':ink, w:'#fffdf1', s:'#c7daea', b:'#6499d7', a:'#4ae9ff', t:'#129de4', u:'#2254b3',
  p:'#ff9295', h:'#ffccd0', r:'#fa4354', d:'#b62343', f:'#ff7a32', y:'#ffd531', l:'#fff197',
  g:'#7edb3c', e:'#28a650', m:'#12644c', v:'#a777fa', n:'#6134af', k:'#703444', o:'#b45b31', c:'#ec9a43'
};
const sprites = {};
function sprite(name, rows, custom = {}) {
  const sheet = document.createElement('canvas');
  sheet.width = Math.max(...rows.map(row => row.length));
  sheet.height = rows.length;
  const brush = sheet.getContext('2d');
  rows.forEach((row, top) => [...row].forEach((pixel, left) => {
    const color = custom[pixel] || colors[pixel];
    if (color) {
      brush.fillStyle = color;
      brush.fillRect(left, top, 1, 1);
    }
  }));
  sprites[name] = sheet;
}
function stamp(name, center, bottom, flip = false, zoom = 1, width = 1) {
  const sheet = sprites[name];
  ctx.save();
  ctx.translate(round(center), round(bottom));
  ctx.scale(flip ? -zoom : zoom, zoom);
  const span = Math.max(1, round(sheet.width * width));
  ctx.drawImage(sheet, -floor(span / 2), -sheet.height, span, sheet.height);
  ctx.restore();
}
const heart = [
  '..####..####..', '.#pppr##rprr#.', '#pwppprrrrrdr#', '#pwwprrrrrrdd#', '#prrrrrrrrrdd#', '#rrrrrrrrrddd#', '.#rrrrrrrddd#.', '..#rrrrrddd#..', '...#rrrddd#...', '....#rddd#....', '.....#dd#.....', '......##......'
];
sprite('heart', heart);
sprite('empty', heart, {p:'#405270',w:'#405270',r:'#394564',d:'#263453'});
sprite('coin', [
  '...ooooo...', '..ollllyo..', '.olwwyyfco.', 'olwyccyyfco','olwyooyyfco','olyyoolyfco','olyyoolyfco','olyyoolyfco','olyyyyyyfco','.oyyyylfco.','..ocfffco..','...ooooo...'
], {f:'#ffab12',o:'#943f19'});
sprite('gem', ['.....##.....','....#ww#....','...#wlaw#...','..#wwaatu#..','.#wwaaattu#.','#waaaattttu#','#attwwtttuu#','.#atwtttuu#.','..#atttuu#..','...#atuu#...','....#tu#....','.....##.....']);
sprite('flag', ['..yy..........','.yly..........','..c.rrrr......','..cdllrrrrrrr.','..cryyrrrrrd..','..crrrrrrrd...','..cdddddrrrd..','..c.....ddddd.','..c...........','..c...........','..c...........','.ccc..........']);
sprite('map', ['....ll.....ll..','..llwwlllllwl..','llggwwywwwywwll','lgggwywwwyywwwl','lggrrrwaaaywwgl','lggrrrwaaywwggl','lwwwrwwyawwgggl','lwawwwywwryywwl','laawwrywrwrwrwl','laawywrwwyywwwl','lwwywwwwyywgggl','llwwllllwwwgggl','..ll....llllwll','............ll.']);
sprite('growth', ['......yy......','.....ylly.....','....ylwwly....','...ylwwwwly...','..ylwwllwwly..','.yllllyylllly.','...yyyyyyyy...','....yyyyyy....','....ffffff....','......yy......','....yywwyy....','..yywwllwwyy..','..ffyyyyyyff..','....ffffff....']);
sprite('sound', ['......w.......','.....ww...w...','....www....w..','...wwww..w..w.','.wwwwww...w.w.','.wwwwww...w.w.','.wwwwww...w.w.','.wwwwww...w.w.','...wwww..w..w.','....www....w..','.....ww...w...','......w.......']);
sprite('mute', ['......w.......','.....ww.......','....www.......','...wwww..r...r','.wwwwww...r.r.','.wwwwww....r..','.wwwwww...r.r.','.wwwwww..r...r','...wwww.......','....www.......','.....ww.......','......w.......']);
sprite('pause', ['............','.wwww..wwww.','.wwww..wwww.','.wwww..wwww.','.wwww..wwww.','.wwww..wwww.','.wwww..wwww.','.wwww..wwww.','.wwww..wwww.','.ssss..ssss.','............']);
sprite('fire', ['........rr..','.......rf...','....r.rfy...','....rrfyyr..','...rfyylfr.r','..rfyylyyrrr','.rfyylllyyfr','rfyyllwlyyfr','rfyllwwllyfr','rfylwwwwlyfr','.rfylwwlyfr.','..rfyyyyfr..','...rrrrrr...']);
sprite('dash', ['.....aa...aa..','.....twa..twa.','......twa..twa','aaaaaaaawa..tw','..ttttttawa..t','....aaaawa..tw','..ttttawa..twa','.....awa..twa.','....ata..ata..','...ta...ta....']);
sprite('star', ['.......l......','......lyl.....','......lyl..w..','...w.lyyyll...','..llyywwyyyll.','.lyyywwwwyyl..','..lyyywwyyl...','....lywwyl....','...lyyyyyy....','..ylllllyyl...','.vvv.....yl...','vnv..v........','nv..v.........']);
sprite('bunny', [
  '....###.....###.....',
  '...#www#...#www#....',
  '...#wpw#...#wpw#....',
  '...#whpw#..#wpw#....',
  '...#whpw#..#wpw#....',
  '....#wpw#..#wpw#....',
  '....#wpw#..#wpw#....',
  '....#wpw####wsw#....',
  '....#wwwwwwwwww#....',
  '...#wwwwwwwwwwww#...',
  '..#wwwwwwwwwwwwww#..',
  '..#swwwww##wwww##w#.',
  '.#swwwwww#w#www#w##.',
  '.#swwwwww###www####.',
  '.#swwwwww###www####.',
  '.#swwwppwwwwoowwwp#.',
  '..#swwhhwwwwwwwww#..',
  '...#sswwwwwwwwws#...',
  '...#rrrrrrrrrrrr#...',
  '...#drrppprrrrdd#...',
  '....#ddddddddd##....',
  '...#ww#twwwwwt#w#...',
  '..#sww#ttwwwtt#s#...',
  '...##s#tytttyt##....',
  '.....#uutttttu#.....',
  '.....#uuu###uu#.....'
]);
sprite('scarf', ['.###........','##rr####..##','.#rrrrr###rr#','..#drrrrrrd#','.#rrdddrrd#.','####...###..']);
sprite('foot', ['.####..','#swww#.','#sswww#','.#####.']);
sprite('shroom', [
  '......######......','....##ffffff##....','...#fwwwwfrrfr#...','..#fwwwwfrrrrwr#..','..#fwwffrrrrwww#..','.#ffrrrrrrrrwwwr#.','.#rrrrrwwwrrrrrr#.','#rwwrrwwwwwrrrrrd#','#rwwdrrwwwrrrrddd#','#dddddrrrrddddddd#','.##kkkkkkkkkkkk##.','..#lly#llll#lyy#..','..#llw##ll##wly#..','..#llw##ll##wly#..','...#ylllkkllly#...','....##yyyyyy##....','......######......'
]);
sprite('bat', ['.##..............##.','#vn#....#..#....#nv#','#vvn#..#v##v#..#nvv#','#nvnv##vvvvvv##vnvn#','.nnnnvvvvvvvvvvnnnn.','.#nnnv##vvvv##vnnn#.','..##nnly#nn#ylnn##..','....#nlyynnyyln#....','.....#nnwwwwnn#.....','......##w##w##......']);
sprite('spike', ['...#....#....#...','..#w#..#w#..#w#..','..#w#..#w#..#w#..','.#wsb##wsb##wsb#.','.#wsb##wsb##wsb#.','#wssbb#wssb#wssb#','#ssbbs#ssbb#ssbb#','#################']);
sprite('king', ['..y....y....y..','..yy..yly..yy..','..yyllyllylyy..','...yyyryyyyy...','...coooooooc...','..###########..','.#vvvvvvvvvvv#.','#vvpvvvwvvvpvv#','#vn#rrvvvrr#nv#','#vnlyy#v#yylnv#','#nnlyy#n#yylnn#','#nnnnnnnnnnnnn#','.nn#wwwww#nnnn.','.nn#w###w#nnnn.','..nnnnnnnnnnn..','..##nnnnnnn##..','....#######....']);
function icon(element, name) {
  const sheet = sprites[name];
  element.width = sheet.width;
  element.height = sheet.height;
  element.getContext('2d').drawImage(sheet, 0, 0);
}
document.querySelectorAll('[data-icon]').forEach(element => icon(element, element.dataset.icon));

function cloud(left, top, scale) {
  const palette = palettes[theme];
  ctx.save();
  ctx.translate(round(left), top);
  ctx.scale(scale, scale);
  const puffs = [[-35,4,12],[-24,-1,15],[-13,-7,16],[3,-10,20],[20,-3,13],[29,3,12],[40,6,6]];
  for (const [shade, shift] of [[4,5],[3,0]]) {
    for (const [offset, rise, size] of puffs) oval(palette[shade], offset, rise + shift, size, size, 2);
    rect(palette[shade], -46, 6 + shift, 92, 5);
  }
  rect(palette[3], -54, 9, 105, 3);
  rect(palette[3], 48, 5, 10, 2);
  rect(palette[4], -29, 19, 45, 2);
  ctx.restore();
}
function peak(center, top, radius, near, waterfall) {
  const palette = palettes[theme];
  const shade = near ? 6 : 5;
  const height = radius * .52;
  rect(palette[shade], center - radius, top, radius * 2, H - top);
  oval(palette[shade], center, top, radius, round(height), 3);
  for (let spot = -radius + 2; spot < radius - 5; spot += 6) {
    const offset = randomAt(spot + radius);
    rect(palette[shade + 1], center + spot, top + offset * 23, 3 + offset * 3, 150);
    rect(palette[shade], center + spot + 2, top + offset * 23 + 8, 2, 32 * offset);
  }
  if (waterfall) {
    rect('#85e5fa', center - 10, top - 5, 13, 145);
    rect('#c6faff', center - 9, top - 5, 3, 145);
    for (let pos = 0; pos < 9; pos++) rect('#efffff', center - 10 + pos * 5 % 12, top + (clock * 44 + pos * 29) % 106, 1, 6 + pos);
  }
  for (let spot = -radius + 4; spot < radius - 3; spot += 7) {
    const rise = top - height * Math.sqrt(1 - (spot / radius) ** 2);
    oval(near ? palette[7] : palette[5], center + spot, rise, 7, 5, 2);
    oval(near && theme === 0 ? '#58cbb0' : palette[shade], center + spot, rise - 4, 7, 4, 2);
  }
}
function background(scroll, extra) {
  const palette = palettes[theme];
  const sky = ctx.createLinearGradient(0, -extra, 0, 172);
  sky.addColorStop(0, palette[0]);
  sky.addColorStop(.66, palette[1]);
  sky.addColorStop(1, palette[2]);
  rect(sky, 0, -extra, W, H + extra);
  for (let row = 0; row < extra / 80; row++) {
    const left = (row * 163 + 1000 * W - scroll * .05 - clock) % W;
    cloud(left, -21 - row * 80, .8);
    cloud((left + W * .44) % W, -45 - row * 80, .48);
  }
  if (theme === 3) {
    oval('#ffe696', W * .75, 65, 24, 24);
    for (let index = 0; index < 55; index++) rect('#fff', randomAt(index) * W, randomAt(index * 3) * 124, 1, 1);
  }
  const drift = scroll * .09 + clock * 1.5;
  for (let index = floor(drift / 155) - 1; index < (W + drift) / 155 + 2; index++) {
    const left = index * 155 + 35 - drift;
    cloud(left, 69 + index % 3 * 16, index % 2 ? .7 : 1);
    cloud(left + 78, 115 + index % 2 * 9, 1.15);
  }
  for (let index = 0; index < 5; index++) {
    const left = (272 + index * 10 - clock * 3 - scroll * .12) % (W + 44);
    const top = 53 + sin(index * 7) * 6 + sin(index + clock) * 3;
    rect(palette[7], left, top, 2, 1);
    rect(palette[7], left - 2, top + sin(clock * 5 + index), 2, 1);
    rect(palette[7], left + 2, top + sin(clock * 5 + index), 2, 1);
  }
  for (let layer = 0; layer < 2; layer++) {
    const shift = scroll * (layer ? .27 : .16);
    const spacing = layer ? 128 : 62;
    for (let index = floor(shift / spacing) - 1; index < (shift + W) / spacing + 1; index++) {
      const left = index * spacing - shift + (layer ? 98 : 26);
      const height = 118 + layer * 30 + randomAt(index + layer * 7) * 43;
      peak(round(left), round(height), 24 + floor(randomAt(index + 2) * 16), layer, layer && index % 2 === 0);
    }
  }
  for (let layer = 0; layer < 3; layer++) {
    const shift = scroll * (.35 + layer * .13);
    for (let index = floor(shift / 12) - 1; index < (shift + W) / 12 + 2; index++) {
      const left = index * 12 - shift;
      const top = round(174 + layer * 24 + sin(index * .4) * 8 + randomAt(index) * 14);
      const shade = palette[7 + layer];
      rect(shade, left - 7, top, 15, 100);
      oval(shade, left, top, 12, 10, 2);
      for (let row = 0; row < 6; row++) rect(shade, left - row, top - 20 + row * 3, row * 2 + 2, 4);
    }
  }
}

function leaves(center, top, radius, bright) {
  const palette = palettes[theme];
  const shade = bright ? 10 : 12;
  const height = floor(radius * .73);
  oval(palette[shade + 3], center, top + 2, radius + 1, height, 2);
  oval(palette[shade + 2], center, top, radius, height, 2);
  oval(palette[shade + 1], center - 1, top - height * .32, radius - 1, floor(height * .72), 2);
  for (let spot = 0; spot < radius; spot++) {
    const offset = (randomAt(spot) - .5) * radius * 1.64;
    const rise = Math.sqrt(1 - (offset / radius) ** 2) * height;
    rect(palette[shade], center + offset, top - rise + randomAt(spot * 9) * height * .71, 3, 2);
  }
}
function tree(center, base) {
  const palette = palettes[theme];
  for (let side of [-1, 1]) {
    for (let step = 0; step < 12; step++) {
      rect(palette[19], center + side * step * 3 - 8, base - 57 - step * 4, 16, 14);
      rect(palette[17], center + side * step * 3 - 6, base - 58 - step * 4, 11, 10);
    }
  }
  rect(palette[19], center - 13, base - 108, 29, 108);
  rect(palette[18], center - 11, base - 108, 25, 108);
  rect(palette[17], center - 9, base - 108, 10, 105);
  for (let step = 0; step < 15; step++) rect(palette[step % 2 ? 16 : 19], center - 9 + randomAt(step) * 20, base - 82 + randomAt(step * 5) * 65, 2, 14);
  for (const [offset, rise, size] of [[-32,99,26],[8,94,30],[44,103,23],[-27,123,29],[15,124,37],[41,119,21],[4,142,25]]) leaves(center + offset, base - rise, size, rise > 110);
  for (let index = 0; index < 4; index++) vine(center + 28 + index * 9, base - 90 - index * 3, 12 + index * 5 % 13);
}
function vine(left, top, length) {
  const palette = palettes[theme];
  rect(palette[15], left, top, 1, length);
  for (let step = 0; step < length; step += 4) rect(palette[step % 8 ? 13 : 14], left + (step % 8 ? 0 : -2), top + step, 3, 3);
}
function plants(left, base, seed) {
  const palette = palettes[theme];
  for (let step = 0; step < 8; step++) {
    const height = 2 + randomAt(seed + step) * 5;
    rect(palette[12], left + step * 2, base - height, 2, height);
  }
  for (let step = 0; step < 3; step++) {
    const center = left + step * 7;
    const height = 6 + randomAt(seed + step) * 7;
    rect(palette[14], center, base - height, 1, height);
    const color = ['#fffbce','#ff6381','#ffdd49'][Math.abs(seed + step) % 3];
    rect(color, center - 2, base - height - 1, 5, 3);
    rect(color, center - 1, base - height - 2, 3, 5);
    rect('#ff972c', center, base - height, 1, 1);
  }
}
function sign(center, base) {
  rect('#492837', center - 3, base - 22, 6, 22);
  rect('#c27737', center - 2, base - 22, 3, 21);
  rect('#542934', center - 13, base - 28, 26, 17);
  rect('#e49945', center - 11, base - 26, 22, 13);
  rect('#ffcd64', center - 11, base - 26, 22, 2);
  rect('#ae5831', center - 11, base - 20, 22, 1);
  const fill = '#fff7c7';
  rect(fill, center - 7, base - 21, 13, 3);
  for (let step = 0; step < 5; step++) rect(fill, center + 1 + step, base - 25 + step, 3, 11 - step * 2);
}
function platform(block) {
  const {left, top, size, kind} = block;
  const palette = palettes[theme];
  const depth = kind === 'land' ? canvas.height - top : kind === 'lift' ? 11 : 22;
  if (kind === 'lift') {
    rect(ink, left, top, size, depth);
    rect('#5393bd', left + 2, top + 2, size - 4, 7);
    rect('#b0fcff', left + 2, top + 1, size - 4, 3);
    for (let spot = 5; spot < size - 3; spot += 8) rect('#254573', left + spot, top + 6, 3, 2);
    return;
  }
  rect(palette[19], left, top + 3, size, depth - 3);
  rect(palette[18], left + 2, top + 5, size - 4, depth - 7);
  for (let row = 0; row < depth - 12; row += 10) {
    for (let spot = 2; spot < size - 4; spot += 13) {
      const seed = spot * 9 + row * 71 + block.start;
      const shade = randomAt(seed) > .28 ? 17 : 18;
      const width = Math.min(size - spot - 2, 12);
      const rise = top + row + 10;
      rect(palette[shade], left + spot, rise, width, 8);
      rect(palette[shade - 1], left + spot, rise, width - 2, 3);
      rect(palette[18], left + spot, rise, 2, 2);
      rect(palette[18], left + spot + width - 2, rise + 6, 2, 2);
      if (randomAt(seed * 3) < .5) rect(palette[18], left + spot + 3, rise + 4, 3, 2);
    }
  }
  rect(palette[15], left - 1, top + 1, size + 2, 10);
  rect(palette[13], left - 1, top + 1, size + 2, 8);
  rect(palette[11], left - 2, top, size + 4, 5);
  rect(palette[10], left - 1, top, size + 2, 2);
  for (let spot = 0; spot < size - 4; spot += 5) {
    const seed = spot + block.start;
    const drop = floor(randomAt(seed) * 6);
    rect(palette[15], left + spot, top + 9, 5, drop);
    rect(palette[13], left + spot, top + 6, 5, drop);
    rect(palette[12], left + spot, top + 4, 5, drop);
    rect(palette[11], left + spot, top + 2, 3, drop);
    if (drop >= 4) rect(palette[11], left + spot, top - 2, 2, 3);
    if (randomAt(seed * 7) > .89) vine(left + spot, top + 8, 9 + drop * 3);
  }
}
