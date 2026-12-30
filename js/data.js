// Static game data: weapons, gear, tanks, colours, scenery, chatter.
(function (root) {
  const S = (root.Scorch = root.Scorch || {});

  S.W = 960;
  S.H = 540;

  S.COLORS = [
    { name: 'Red', hex: '#ff3b30' }, { name: 'Blue', hex: '#3f7bff' },
    { name: 'Green', hex: '#25c63f' }, { name: 'Yellow', hex: '#ffd91a' },
    { name: 'Cyan', hex: '#1fd9e8' }, { name: 'Magenta', hex: '#f04be0' },
    { name: 'Orange', hex: '#ff9320' }, { name: 'White', hex: '#f2f2f2' },
    { name: 'Violet', hex: '#9d6bff' }, { name: 'Lime', hex: '#b4f03c' },
  ];

  // kind decides behaviour (see engine.js). Price buys `bundle` rounds.
  S.WEAPONS = [
    { id: 'babymissile', name: 'Baby Missile', price: 0, bundle: 0, kind: 'missile', r: 15, dmg: 45, desc: 'Free and unlimited. Small bang.' },
    { id: 'missile', name: 'Missile', price: 1875, bundle: 5, kind: 'missile', r: 27, dmg: 75, desc: 'Twice the bang of the baby.' },
    { id: 'babynuke', name: 'Baby Nuke', price: 10000, bundle: 3, kind: 'missile', r: 54, dmg: 115, desc: 'Big crater. Close counts.' },
    { id: 'nuke', name: 'Nuke', price: 12000, bundle: 1, kind: 'missile', r: 98, dmg: 170, desc: 'Removes the neighbourhood. Stand well back.' },
    { id: 'leapfrog', name: 'Leap Frog', price: 10000, bundle: 2, kind: 'leap', r: 24, dmg: 65, desc: 'Three warheads that hop onward, each bigger.' },
    { id: 'funky', name: 'Funky Bomb', price: 7000, bundle: 2, kind: 'funky', r: 28, dmg: 60, n: 8, desc: 'Scatters bomblets everywhere. Yes, at you too.' },
    { id: 'mirv', name: 'MIRV', price: 10000, bundle: 3, kind: 'mirv', r: 27, dmg: 70, n: 5, desc: 'Splits into 5 missiles at the top of its arc.' },
    { id: 'deathshead', name: "Death's Head", price: 20000, bundle: 1, kind: 'mirv', r: 44, dmg: 160, n: 9, desc: 'Splits into 9 heavy warheads.' },
    { id: 'napalm', name: 'Napalm', price: 10000, bundle: 10, kind: 'napalm', r: 0, dmg: 0.85, n: 55, desc: 'Burning liquid that runs downhill and pools.' },
    { id: 'hotnapalm', name: 'Hot Napalm', price: 20000, bundle: 2, kind: 'napalm', r: 0, dmg: 1.2, n: 95, desc: 'More of it, and hotter.' },
    { id: 'tracer', name: 'Tracer', price: 10, bundle: 20, kind: 'tracer', desc: 'Harmless. Leaves its path drawn on the sky.' },
    { id: 'babyroller', name: 'Baby Roller', price: 5000, bundle: 10, kind: 'roller', r: 18, dmg: 55, desc: 'Rolls downhill until it finds something.' },
    { id: 'roller', name: 'Roller', price: 6000, bundle: 5, kind: 'roller', r: 30, dmg: 80, desc: 'Rolls downhill with a missile-size bang.' },
    { id: 'heavyroller', name: 'Heavy Roller', price: 6750, bundle: 2, kind: 'roller', r: 56, dmg: 115, desc: 'Rolls downhill with a baby-nuke bang.' },
    { id: 'riotcharge', name: 'Riot Charge', price: 2000, bundle: 10, kind: 'wedge', r: 48, desc: 'Blows dirt away from your barrel. Digs you out.' },
    { id: 'riotblast', name: 'Riot Blast', price: 5000, bundle: 5, kind: 'wedge', r: 90, desc: 'A wider, longer riot charge.' },
    { id: 'riotbomb', name: 'Riot Bomb', price: 5000, bundle: 5, kind: 'riot', r: 40, desc: 'Removes a ball of dirt. Hurts only by the fall.' },
    { id: 'heavyriot', name: 'Heavy Riot Bomb', price: 4750, bundle: 2, kind: 'riot', r: 66, desc: 'A bigger hole. Harmless until gravity helps.' },
    { id: 'babydigger', name: 'Baby Digger', price: 3000, bundle: 10, kind: 'digger', n: 2, len: 70, r: 4, desc: 'Tunnels that collapse the ground above.' },
    { id: 'digger', name: 'Digger', price: 2500, bundle: 5, kind: 'digger', n: 4, len: 100, r: 5, desc: 'More tunnels, more collapse.' },
    { id: 'heavydigger', name: 'Heavy Digger', price: 6750, bundle: 2, kind: 'digger', n: 7, len: 150, r: 6, desc: 'Turns a hill into a hollow.' },
    { id: 'sandhog', name: 'Sandhog', price: 16750, bundle: 5, kind: 'sandhog', n: 3, len: 110, r: 5, boom: 26, dmg: 70, desc: 'Digs in, then detonates underground.' },
    { id: 'dirtclod', name: 'Dirt Clod', price: 5000, bundle: 10, kind: 'dirt', r: 26, desc: 'Drops a ball of earth. Bury someone.' },
    { id: 'dirtball', name: 'Dirt Ball', price: 5000, bundle: 5, kind: 'dirt', r: 44, desc: 'Bury someone properly.' },
    { id: 'tonofdirt', name: 'Ton of Dirt', price: 6750, bundle: 2, kind: 'dirt', r: 78, desc: 'Instant mountain.' },
    { id: 'liquiddirt', name: 'Liquid Dirt', price: 5000, bundle: 10, kind: 'liquid', n: 170, desc: 'Runs downhill, then sets. Fills valleys.' },
    { id: 'plasma', name: 'Plasma Blast', price: 9000, bundle: 5, kind: 'plasma', r: 80, dmg: 90, desc: 'Radiates from your tank. You are immune.' },
    { id: 'laser', name: 'Laser', price: 5000, bundle: 5, kind: 'laser', dmg: 60, desc: 'Straight line, through dirt. Power sets damage.' },
  ];

  S.GEAR = [
    { id: 'parachute', name: 'Parachute', price: 5000, bundle: 8, desc: 'Opens when the ground goes. No fall damage.' },
    { id: 'shield', name: 'Shield', price: 8000, bundle: 2, shield: { hp: 90, color: '#8fd3ff' }, desc: 'Soaks up 90 damage.' },
    { id: 'force', name: 'Force Shield', price: 12000, bundle: 2, shield: { hp: 120, color: '#ffe066', bounce: true }, desc: 'Soaks up 120 and bounces shells away.' },
    { id: 'heavy', name: 'Heavy Shield', price: 18000, bundle: 2, shield: { hp: 220, color: '#ff8ad8' }, desc: 'Soaks up 220 damage.' },
    { id: 'mag', name: 'Mag Deflector', price: 7000, bundle: 2, shield: { hp: 70, color: '#8dff9a', repel: true }, desc: 'Pushes shells off course. Soaks up 70.' },
    { id: 'battery', name: 'Battery', price: 5000, bundle: 5, desc: 'Repairs 10 health, which also restores max power.' },
    { id: 'fuel', name: 'Fuel Tank', price: 3000, bundle: 50, desc: 'Drive your tank. 1 unit moves 1 step.' },
  ];

  S.ITEM = {};
  S.WEAPONS.concat(S.GEAR).forEach((i) => (S.ITEM[i.id] = i));

  // 20x10 sprites as rectangles [x, y, w, h, colour]. '#' body, 'l' light, 'd' dark, 'k' tread, 'g' grey.
  S.TANKS = [
    { name: 'Classic', pivot: [10, 3], rects: [[1, 7, 18, 3, 'k'], [3, 8, 2, 1, 'g'], [7, 8, 2, 1, 'g'], [11, 8, 2, 1, 'g'], [15, 8, 2, 1, 'g'], [2, 5, 16, 2, '#'], [2, 5, 16, 1, 'l'], [6, 2, 8, 3, '#'], [7, 1, 6, 1, 'l']] },
    { name: 'Dome', pivot: [10, 4], rects: [[1, 8, 18, 2, 'd'], [2, 6, 16, 2, '#'], [3, 4, 14, 2, '#'], [5, 2, 10, 2, '#'], [7, 1, 6, 1, 'l'], [5, 3, 2, 1, 'l']] },
    { name: 'Scout', pivot: [9, 3], rects: [[2, 7, 4, 3, 'k'], [14, 7, 4, 3, 'k'], [8, 7, 4, 3, 'k'], [3, 8, 2, 1, 'g'], [9, 8, 2, 1, 'g'], [15, 8, 2, 1, 'g'], [1, 5, 18, 2, '#'], [4, 3, 11, 2, '#'], [5, 2, 8, 1, 'l'], [12, 3, 2, 2, 'k']] },
    { name: 'Bunker', pivot: [10, 2], rects: [[0, 6, 20, 4, 'd'], [1, 4, 18, 3, '#'], [1, 4, 18, 1, 'l'], [5, 1, 10, 3, '#'], [3, 7, 3, 1, 'k'], [8, 7, 4, 1, 'k'], [14, 7, 3, 1, 'k']] },
    { name: 'Hover', pivot: [10, 3], rects: [[3, 9, 3, 1, 'g'], [14, 9, 3, 1, 'g'], [2, 7, 16, 1, 'd'], [0, 5, 20, 2, '#'], [2, 4, 16, 1, 'l'], [6, 2, 8, 2, '#'], [8, 1, 4, 1, 'g']] },
    { name: 'Tripod', pivot: [10, 2], rects: [[1, 8, 3, 2, 'k'], [16, 8, 3, 2, 'k'], [9, 7, 2, 3, 'k'], [3, 6, 3, 2, 'g'], [14, 6, 3, 2, 'g'], [5, 3, 10, 4, '#'], [6, 1, 8, 2, '#'], [6, 1, 8, 1, 'l'], [8, 4, 4, 1, 'k']] },
    { name: 'Heavy', pivot: [10, 2], rects: [[0, 6, 20, 4, 'k'], [2, 7, 3, 2, 'g'], [6, 7, 3, 2, 'g'], [11, 7, 3, 2, 'g'], [15, 7, 3, 2, 'g'], [0, 4, 20, 2, '#'], [0, 4, 20, 1, 'l'], [4, 1, 12, 3, '#'], [4, 1, 12, 1, 'l'], [4, 3, 12, 1, 'd']] },
    { name: 'Wedge', pivot: [8, 3], rects: [[2, 8, 16, 2, 'k'], [0, 7, 20, 1, 'd'], [1, 6, 16, 1, '#'], [2, 5, 13, 1, '#'], [3, 4, 10, 1, '#'], [4, 3, 8, 1, 'l'], [5, 2, 6, 1, '#']] },
  ];

  S.LEVELS = [
    { id: 'moron', name: 'Moron', desc: 'Fires in the general direction of the planet.' },
    { id: 'shooter', name: 'Shooter', desc: 'Decent eye. Misjudges the wind.' },
    { id: 'tosser', name: 'Tosser', desc: 'Starts wild, then walks its shots in.' },
    { id: 'chooser', name: 'Chooser', desc: 'Good aim, and picks the right weapon.' },
    { id: 'spoiler', name: 'Spoiler', desc: 'Very accurate. Reads the wind.' },
    { id: 'cyborg', name: 'Cyborg', desc: 'Rarely misses. Goes for the weak.' },
  ];

  // How computer players shop. share: part of their cash spent per visit. stock: stop buying a weapon at this many.
  S.SPENDING = [
    { id: 'broke', name: 'Broke', share: 0.1, stock: 6, shields: 1, desc: 'Spends a tenth of its cash. Mostly free missiles.' },
    { id: 'thrifty', name: 'Thrifty', share: 0.4, stock: 6, shields: 1, desc: 'Spends up to 40% and saves the rest.' },
    { id: 'big', name: 'Big spender', share: 0.75, stock: 20, shields: 3, desc: 'Spends up to 75% on a well-stocked arsenal.' },
    { id: 'yolo', name: 'YOLO', share: 1, stock: Infinity, shields: 5, desc: 'Spends it all, then fires the biggest thing it owns.' },
  ];

  // How a destroyed tank goes out. Higher weight means more often. pops: [radius, damage] in sequence.
  S.DEATHS = [
    { id: 'pop', weight: 28, pops: [[27, 65]] },
    { id: 'double', weight: 20, pops: [[24, 50], [36, 75]] },
    { id: 'meltdown', weight: 9, pops: [[20, 45], [28, 60], [98, 160]] },
    { id: 'scatter', weight: 13, pops: [[24, 45]], bomblets: 8 },
    { id: 'beam', weight: 13 }, // harmless: vanishes in a column of light
    { id: 'poof', weight: 17 }, // harmless: fire and smoke
  ];

  S.CPU_NAMES = ['Bertha', 'Grumbles', 'Old Smokey', 'Patches', 'Dr. Boom', 'Crater Kate', 'Mortimer', 'Tinpot', 'Sir Lobsalot', 'Dusty', 'Kaboomski', 'Lefty', 'Wobbles', 'Duchess'];

  // sky: top to horizon. dirt: surface, middle, deep.
  S.THEMES = [
    { name: 'Dusk', sky: ['#0d0828', '#3b1c5c', '#a63f63', '#f08a4b'], dirt: ['#7fae4a', '#7a5a34', '#33210f'], stars: 60, sun: ['#ffd27a', 690, 330, 34] },
    { name: 'Desert', sky: ['#2866b0', '#6aa8d8', '#cfe0d8', '#f4e3b0'], dirt: ['#e6bd6e', '#b9793b', '#5a2c17'], stars: 0, sun: ['#fff6cf', 200, 90, 26] },
    { name: 'Arctic', sky: ['#04101f', '#0d3450', '#2f7f8f', '#a8dcd0'], dirt: ['#f4fbff', '#8fb3cf', '#2c4766'], stars: 90, sun: ['#e8f4ff', 760, 90, 18] },
    { name: 'Alien', sky: ['#020c10', '#0a3230', '#2b6b3f', '#b0c44a'], dirt: ['#c65bd6', '#6a2f8c', '#241040'], stars: 110, sun: ['#ff9a6b', 250, 120, 40] },
    { name: 'Volcano', sky: ['#080406', '#2a0a10', '#6b1a14', '#d9521e'], dirt: ['#6f6670', '#3b3339', '#7d2412'], stars: 25, sun: null },
    { name: 'Midnight', sky: ['#01020a', '#060d2a', '#122457', '#33508f'], dirt: ['#3fa06a', '#2a5a4a', '#10231f'], stars: 170, sun: ['#eef0dc', 720, 100, 24] },
  ];

  // What tanks say. {name} becomes the other tank's name.
  S.SAY = {
    gloat: ['Goodnight, {name}.', 'Was that your good tank, {name}?', 'I felt that from here, {name}.', 'One less invoice to worry about.', '{name} is now a scenic crater.', 'Please hold your applause.'],
    avenged: ['We are even now, {name}.', 'I told you I kept a list, {name}.', 'Grudge settled. Next!', 'That was for earlier, {name}.'],
    oops: ['Nobody saw that.', 'That was a test. Of me.', 'I am my own worst enemy.', 'Who put me there?', 'Note to self: other direction.'],
    selfkill: ['I regret one thing. That.', 'Technically, I hit someone.', 'Aim was never the plan.', 'At least I died to the best.'],
    ouch: ['You are on my list, {name}.', 'I will remember that, {name}.', 'Rude, {name}. Very rude.', 'That was fresh paint, {name}!', 'Oh, it is on, {name}.', '{name}, we need to talk. Loudly.'],
    phew: ['Ha! Missed me, {name}.', 'I felt the breeze on that one.', 'Do that again and I will flinch.', 'Lovely crater. Wrong address.', 'My whole life flashed by. Mostly dirt.'],
    shielded: ['Shield: worth every penny.', 'Tickles, {name}.', 'Is that all you brought, {name}?', 'Knock knock. Nobody home.'],
    miss: ['Warning shot. Obviously.', 'That hill had it coming.', 'The wind moved. Not my fault.', 'I was aiming near you.'],
    grudge: ['Remember me, {name}?', 'This is for last time, {name}.', 'I saved this one for you, {name}.', '{name}! You owe me a paint job.', 'Nothing personal, {name}. Wait, yes it is.'],
    fire: ['Incoming!', 'Hold still a second.', 'This one has your name on it.', 'Special delivery.', 'Mind your head.', 'Nothing personal.', 'I did the math this time.', 'Fore!', 'Wind, do your thing.', 'Say hi to the crater.', 'Oops in advance.', 'Your hill or mine?'],
    die: ['Worth it.', 'I just paid this thing off!', 'Tell my treads I love them.', 'I blame the wind.', 'Well, that was loud.', 'I meant to do that.', 'Should have bought the shield.', 'Avenge me. Or don\'t.', 'Is it warm in here?', 'Rude.'],
  };
})(typeof window !== 'undefined' ? window : globalThis);
