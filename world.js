const worlds = ['翠风群岛', '落日峡谷', '冰晶高地', '暮星之境'];
const bosses = ['荆棘之王', '熔岩领主', '霜翼领主', '噬星魔王'];
const bossMoves = ['地刺突袭', '熔岩雨', '寒冰夹击', '星陨风暴'];
const stages = [
  ['微风草原', 'steps pond hills bridge nest'],
  ['云间小径', 'nest lift steps ridge falls pond'],
  ['荆棘城堡', 'bridge thorns hills nest lift'],
  ['琥珀河谷', 'falls ridge watch pond thorns steps'],
  ['流火栈道', 'lift watch hills thorns lifts ridge bridge'],
  ['余烬堡垒', 'thorns falls nest watch lift hills'],
  ['初雪山巅', 'ridge lift steps watch frost pond falls'],
  ['寒风飞桥', 'lifts frost bridge ridge nest lifts thorns'],
  ['冰封王庭', 'watch pond frost lift falls ridge nest'],
  ['星屑之海', 'nest lifts thorns frost watch steps bridge falls'],
  ['幻月天梯', 'frost watch ridge lifts falls nest thorns lift'],
  ['终焉星门', 'lifts watch frost nest ridge thorns falls bridge']
];
const talents = [
  ['heart', '生命之心', '最大生命 +1，立即回满生命', 2],
  ['fire', '烈焰火球', '火球伤害 +1，缩短冷却', 3],
  ['dash', '疾风冲刺', '冲刺冷却缩短 0.25 秒', 3],
  ['star', '星落之力', '范围伤害 +2，冷却缩短 2 秒', 3]
];
function buildStage(index) {
  const blocks = [], drops = [], enemies = [], spikes = [], decor = [], flags = [], springs = [];
  const area = floor(index / 3);
  const arena = index % 3 === 2;
  function tile(left, top, size, kind = 'land', dx = 0, dy = 0) {
    const block = {left, top, size, start: left, base: top, kind, dx, dy};
    blocks.push(block);
    if (kind === 'lift') return block;
    if (kind === 'land' && size >= 140) {
      decor.push({type:'bush', left:left + size - 34, top});
      if (randomAt(left) < .42 && left > 500) decor.push({type:'tree', left:left + 36, top});
    }
    for (let pos = 7; pos < size - 17; pos += 42) {
      if (randomAt(left + pos) > .48) decor.push({type:'flowers', left:left + pos, top});
    }
    return block;
  }
  function row(left, top, count, arc = 0, spacing = 21) {
    for (let item = 0; item < count; item++) {
      drops.push({type:'coin', left:left + item * spacing, top:top - arc * sin(Math.PI * item / (count - 1))});
    }
  }
  function enemy(left, top, radius, type = 'shroom') {
    const hp = type === 'king' ? 22 + area * 14 : type === 'bat' ? 1 : 1 + area;
    enemies.push({left, top, start:left, base:top, radius, type, hp, max:hp, dir:-1, flash:0, cooldown:1.3, age:0, special:2.6});
  }
  function hazard(left, top, amount) {
    for (let item = 0; item < amount; item++) spikes.push({left:left + item * 16, top});
  }
  const route = stages[index][1].split(' ');
  const gemRooms = [0, floor(route.length / 2), route.length - 1];
  decor.push({type:'tree', left:1, top:207}, {type:'bush',left:30,top:207}, {type:'sign',left:133,top:207}, {type:'flowers',left:50,top:207});
  let origin;
  if (!index) {
    tile(-80, 207, 376);
    tile(173, 154, 76, 'island');
    row(190, 134, 3);
    enemy(240, 207, 46);
    row(280, 180, 5, 36);
    origin = 348;
  } else if (arena) {
    tile(-80, 207, 266);
    tile(252, 162, 110);
    row(187, 150, 5, 32);
    enemy(308, 162, 27, area ? 'mage' : 'shroom');
    origin = 411;
  } else if (index % 3 === 1) {
    tile(-80, 207, 299);
    springs.push({left:183, top:207});
    row(185, 124, 7, 49);
    tile(274, 123, 80, 'island');
    enemy(348, 173, 34, 'bat');
    origin = 382;
  } else {
    tile(-80, 207, 423);
    hazard(191, 207, 5);
    tile(198, 149, 66, 'island');
    row(189, 132, 5, 17);
    enemy(313, 207, 18);
    origin = 397;
  }
  route.forEach((room, order) => {
    const start = origin;
    const gem = gemRooms.includes(order);
    const elevated = (offset, top, size = 70) => {
      tile(start + offset, top, size, 'island');
      if (gem) drops.push({type:'gem', left:start + offset + size / 2, top:top - 20});
      else row(start + offset + size / 2 - 21, top - 17, 3);
    };
    switch (room) {
      case 'steps':
        tile(start, 193, 163);
        elevated(52, 122);
        row(start + 32, 174, 4);
        tile(start + 196, 166, 79);
        row(start + 216, 145, 3);
        enemy(start + 235, 166, 26);
        origin += 317;
        break;
      case 'pond':
        tile(start, 205, 84);
        tile(start + 129, 180, 76, 'island');
        row(start + 74, 166, 4, 22);
        elevated(177, 111);
        tile(start + 251, 205, 100);
        enemy(start + 299, 205, 35);
        origin += 390;
        break;
      case 'hills':
        tile(start, 208, 298);
        tile(start + 42, 162, 68, 'island');
        elevated(136, 107);
        tile(start + 228, 157, 63, 'island');
        row(start + 74, 185, 7, 15);
        enemy(start + 159, 208, 71);
        enemy(start + 259, 157, 21);
        origin += 346;
        break;
      case 'bridge':
        tile(start, 192, 92);
        tile(start + 125, 205, 146, 'island');
        hazard(start + 171, 205, 4);
        elevated(168, 137);
        row(start + 137, 176, 6, 23);
        tile(start + 313, 184, 73);
        enemy(start + 307, 124, 46, 'bat');
        origin += 429;
        break;
      case 'nest':
        tile(start, 203, 211);
        tile(start + 34, 151, 66, 'island');
        elevated(133, 112);
        row(start + 75, 181, 5);
        enemy(start + 140, 203, 56, area ? 'mage' : 'shroom');
        enemy(start + 213, 140, 45, 'bat');
        tile(start + 266, 177, 80);
        origin += 392;
        break;
      case 'lift':
        tile(start, 200, 102);
        tile(start + 181, 182, 65, 'lift', 67);
        elevated(187, 110);
        row(start + 123, 149, 9, 14);
        tile(start + 318, 195, 95);
        enemy(start + 368, 195, 34);
        origin += 457;
        break;
      case 'ridge':
        tile(start, 186, 80);
        springs.push({left:start + 59, top:186});
        tile(start + 121, 142, 79);
        elevated(219, 98);
        row(start + 107, 113, 4, 13);
        tile(start + 249, 194, 127);
        enemy(start + 313, 194, 43, 'mage');
        origin += 420;
        break;
      case 'falls':
        tile(start, 196, 117);
        tile(start + 157, 166, 74, 'lift', 0, 39);
        elevated(247, 107);
        tile(start + 289, 200, 115);
        row(start + 170, 114, 4, 20);
        enemy(start + 333, 200, 32);
        origin += 450;
        break;
      case 'thorns':
        tile(start, 193, 350);
        hazard(start + 80, 193, 4);
        hazard(start + 230, 193, 4);
        elevated(150, 124);
        row(start + 54, 164, 6, 25);
        row(start + 211, 164, 6, 25);
        enemy(start + 187, 193, 23);
        enemy(start + 296, 114, 46, 'bat');
        origin += 397;
        break;
      case 'watch':
        tile(start, 200, 90);
        tile(start + 140, 171, 159);
        elevated(130, 96);
        enemy(start + 236, 171, 32, 'mage');
        row(start + 77, 164, 5, 32);
        tile(start + 347, 202, 70);
        origin += 464;
        break;
      case 'frost':
        tile(start, 189, 156);
        springs.push({left:start + 136, top:189});
        enemy(start + 92, 189, 34, 'mage');
        tile(start + 203, 204, 204);
        hazard(start + 248, 204, 6);
        tile(start + 198, 154, 44, 'island');
        elevated(280, 101);
        enemy(start + 332, 151, 41, 'bat');
        row(start + 264, 148, 5, 18);
        origin += 446;
        break;
      case 'lifts':
        tile(start, 201, 99);
        tile(start + 167, 171, 61, 'lift', 42);
        tile(start + 289, 151, 63, 'lift', 0, 41);
        elevated(362, 103);
        tile(start + 405, 198, 90);
        row(start + 151, 141, 5, 15);
        enemy(start + 446, 198, 33);
        origin += 541;
        break;
    }
    if (order === floor(route.length / 2)) flags.push({left:start + 17, top:blocks.find(block => block.left === start).top});
    if (order === route.length - 2) drops.push({type:'heart', left:start + 33, top:blocks.find(block => block.left === start).top - 29});
  });
  tile(origin, 205, arena ? 522 : 233);
  if (arena) {
    enemy(origin + 286, 205, 113, 'king');
    flags.push({left:origin + 29, top:205});
    tile(origin + 90, 146, 58, 'island');
    tile(origin + 291, 146, 58, 'island');
  } else row(origin + 32, 178, 5, 19);
  return {blocks, drops, enemies, spikes, decor, flags, springs, origin, goal:origin + (arena ? 450 : 170), arena};
}
