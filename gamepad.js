function createGamepad() {
  const game = byId('game');
  const modal = byId('modal');
  const keyboard = Object.fromEntries([...game.querySelectorAll('kbd[data-pad]')].map(element => [element.dataset.pad, element.textContent]));
  const layouts = {
    xbox: {jump:'A', dash:'B', fire:'X', star:'Y', map:'LB', growth:'RB', sound:'View', pause:'Start'},
    sony: {jump:'×', dash:'○', fire:'□', star:'△', map:'L1', growth:'R1', sound:'Share', pause:'Options'},
    switch: {jump:'B', dash:'A', fire:'Y', star:'X', map:'L', growth:'R', sound:'−', pause:'+'}
  };
  const buttons = ['jump','dash','fire','star','map','growth',null,null,'sound','pause',null,null,'up','down','left','right'];
  const directions = ['left','right','up','down'];
  let pad, layout, selected, repeatDirection, repeatAt;
  let previous = new Set();
  let supported = !!navigator.getGamepads;
  let waitForRelease = false;

  function updateHints(container) {
    const labels = layout ? {left:'←', right:'→', ...layouts[layout]} : keyboard;
    container.querySelectorAll('kbd[data-pad]').forEach(element => {
      element.textContent = labels[element.dataset.pad] || '';
    });
  }

  function setLayout(name) {
    if (layout === name) return;
    layout = name;
    game.classList.toggle('using-pad', !!name);
    updateHints(game);
    if (screen && name) select(selected);
  }

  function select(button) {
    selected?.classList.remove('pad-selected');
    selected = button;
    if (!selected) return;
    selected.classList.add('pad-selected');
    if (layout) selected.scrollIntoView({block:'nearest'});
  }

  function prepareMenu(preferred) {
    repeatDirection = null;
    if (layout) updateHints(modal);
    const choices = [...modal.querySelectorAll('.row button:enabled')];
    select(choices.find(button => button.dataset.action === preferred) ||
      choices.find(button => button.classList.contains('primary')) || choices[0] || modal.querySelector('.close'));
  }

  function navigate(direction) {
    const rows = [...modal.querySelectorAll('.row')].map(row => [...row.querySelectorAll('button:enabled')]).filter(row => row.length);
    const rowIndex = rows.findIndex(row => row.includes(selected));
    if (rowIndex < 0) return;
    const column = rows[rowIndex].indexOf(selected);
    const vertical = direction === 'up' || direction === 'down';
    const step = direction === 'left' || direction === 'up' ? -1 : 1;
    const row = rows[vertical ? rowIndex + step : rowIndex];
    const target = row?.[vertical ? Math.min(column, row.length - 1) : column + step];
    if (target) select(target);
  }

  function read(device) {
    const down = new Set();
    buttons.forEach((action, index) => {
      if (action && device.buttons[index]?.pressed) down.add(action);
    });
    directions.forEach((action, index) => {
      const value = device.axes[Math.floor(index / 2)] * (index % 2 ? 1 : -1);
      if (value > (previous.has(action) ? .28 : .45)) down.add(action);
    });
    return down;
  }

  function disconnect() {
    const wasPlaying = layout && active && !screen;
    for (const action of previous) held.delete('pad:' + action);
    pad = null;
    previous.clear();
    setLayout(null);
    if (wasPlaying) menu('pause');
  }

  function poll(now) {
    if (!supported || document.hidden || !document.hasFocus()) return;
    let devices;
    try {
      devices = navigator.getGamepads();
    } catch {
      supported = false;
      disconnect();
      return;
    }
    if (pad && (!devices[pad.index]?.connected || devices[pad.index].id !== pad.id)) disconnect();
    let device = pad && devices[pad.index];
    if (!device) device = [...devices].find(candidate => candidate?.connected && candidate.buttons.length);
    if (!device) return;
    const down = read(device);
    const tapped = action => down.has(action) && !previous.has(action);
    const input = [...down].some(tapped);
    if (!pad || input) {
      const sony = /054c|sony|playstation|dualsense|dualshock|wireless controller/i.test(device.id);
      const nintendo = /057e|nintendo|switch|joy-con/i.test(device.id);
      setLayout(nintendo ? 'switch' : sony ? 'sony' : 'xbox');
    }
    pad = device;
    if (waitForRelease) {
      waitForRelease = false;
      previous = down;
      return;
    }
    if (input && !audio) unlockAudio();
    for (const action of previous) {
      if (!down.has(action)) held.delete('pad:' + action);
    }
    if (tapped('pause')) menu(screen ? 'resume' : 'pause');
    else if (tapped('map') && (!screen || screen === 'map')) menu(screen ? 'resume' : 'map');
    else if (tapped('growth') && (!screen || screen === 'growth')) menu(screen ? 'resume' : 'growth');
    else if (tapped('sound')) menu('sound');
    else if (screen) {
      if (tapped('dash')) menu('resume');
      else if (tapped('jump') && selected) menu(selected.dataset.action);
      else {
        if (!down.has(repeatDirection)) repeatDirection = null;
        const direction = directions.find(tapped);
        if (direction || (repeatDirection && now >= repeatAt)) {
          repeatDirection = direction || repeatDirection;
          navigate(repeatDirection);
          repeatAt = now + (direction ? 350 : 140);
        }
      }
    } else {
      for (const action of ['left','right','jump','fire','dash','star']) {
        if (tapped(action)) press(action, 'pad:' + action);
      }
    }
    previous = down;
  }

  async function rumble(duration, strongMagnitude, weakMagnitude) {
    if (!layout || !pad?.vibrationActuator) return;
    try {
      await pad.vibrationActuator.playEffect('dual-rumble', {duration, strongMagnitude, weakMagnitude});
    } catch {}
  }

  window.addEventListener('blur', () => { waitForRelease = !!pad; });
  window.addEventListener('gamepaddisconnected', event => {
    if (pad?.index === event.gamepad.index) disconnect();
  });
  document.addEventListener('pointerdown', () => setLayout(null), true);
  document.addEventListener('keydown', () => setLayout(null));
  return {poll, prepareMenu, rumble};
}
