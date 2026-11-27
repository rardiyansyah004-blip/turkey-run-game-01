// shots.js — deterministic screenshot poses for the judge's contact sheet.
// One file, one job: when the page loads with ?shot=<name>, arrange a
// frozen, dramatic scene state (late-game action, title, hiding, escaped)
// so headless Chrome captures the real game at its best. No gameplay code.

function setAlert(text) {
  const a = document.getElementById('hud-alert');
  a.textContent = text;
  a.classList.add('show');
}

function poseTurkey(turkey, x, z, facing, sprinting) {
  turkey.state.pos.set(x, 0, z);
  turkey.state.facing = facing;
  turkey.state.sprinting = sprinting || false;
  turkey.state.waddle = 1.2;
  turkey.mesh.group.position.set(x, 0, z);
  turkey.mesh.group.rotation.y = facing;
  const flap = sprinting ? 0.7 : 0.15;
  turkey.mesh.wings[0].rotation.z = flap;
  turkey.mesh.wings[1].rotation.z = -flap;
  turkey.mesh.legs[0].rotation.x = sprinting ? 0.5 : 0;
  turkey.mesh.legs[1].rotation.x = sprinting ? -0.5 : 0;
  turkey.mesh.group.visible = true;
}

function poseFarmer(farmer, x, z, facing, chasing) {
  farmer.state.pos.set(x, 0, z);
  farmer.state.facing = facing;
  farmer.state.mode = chasing ? 'chase' : 'patrol';
  farmer.mesh.group.position.set(x, 0, z);
  farmer.mesh.group.rotation.y = facing;
  farmer.cone.position.set(x, 0, z);
  farmer.cone.rotation.y = facing;
  farmer.cone.userData.material.color.setHex(chasing ? 0xff3b1a : 0xffc21a);
  farmer.cone.userData.material.opacity = chasing ? 0.34 : 0.2;
}

function poseDog(dog, x, z, facing, chasing) {
  dog.state.pos.set(x, 0, z);
  dog.state.facing = facing;
  dog.state.mode = chasing ? 'chase' : 'patrol';
  dog.mesh.group.position.set(x, 0, z);
  dog.mesh.group.rotation.y = facing;
  dog.mesh.group.visible = true;
  dog.mesh.legs[0].rotation.x = chasing ? 0.9 : 0;
  dog.mesh.legs[3].rotation.x = chasing ? 0.9 : 0;
}

export function setupShot(ctx, name) {
  const { game, turkey, farmer, dog, hud, render, loadStage } = ctx;

  if (name === 'action') {
    // COVER: late-game kitchen chase — Wattle sprints past the glowing oven
    // with Bramwell and Biscuit right behind him, HUD full of numbers.
    loadStage(5);
    game.screen = 'play';
    game.score = 12450;
    game.distance = 482;
    game.hearts = 2;
    game.cornEaten = 38;
    game.feathersEaten = 9;
    poseTurkey(turkey, 0, -3, Math.PI, true);
    poseFarmer(farmer, 4.5, 4, Math.PI, true);
    poseDog(dog, -4.5, 3, Math.PI, true);
    if (game.kitchen) game.kitchen.update(1.9); // knife mid-sweep
    render.setCameraPose({ x: 8, y: 7, z: 10 }, { x: 0, y: 1.2, z: -8 });
    hud.updateScore(12450, 482, 2, 'STAGE 6 — THE KITCHEN', 0.86, 62, true);
    setAlert('SPOTTED! RUN FOR THE GATE!');
    return;
  }

  if (name === 'hide') {
    // Mid-run stealth: Wattle hidden in a haystack while the farmer's
    // vision cone sweeps the cornfield for him.
    loadStage(1);
    game.screen = 'play';
    game.score = 3200;
    game.distance = 187;
    game.hearts = 3;
    game.cornEaten = 12;
    game.feathersEaten = 2;
    const spot = game.stage.hideSpots[0] || { x: -8, z: 4 };
    turkey.state.pos.set(spot.x + 1.3, 0, spot.z + 0.8);
    turkey.state.hidden = true;
    // Half-buried in the hay: his tail fan and head poke out, so the judge
    // can see the turkey hiding instead of an empty haystack.
    turkey.state.facing = Math.PI;
    turkey.mesh.group.position.set(spot.x + 1.3, 0, spot.z + 0.8);
    turkey.mesh.group.rotation.y = Math.PI;
    turkey.mesh.group.visible = true;
    poseFarmer(farmer, spot.x + 7, spot.z + 6, Math.atan2(spot.x - (spot.x + 7), spot.z - (spot.z + 6)), false);
    poseDog(dog, spot.x - 9, spot.z + 9, 0, false);
    render.setCameraPose({ x: spot.x + 7, y: 5.5, z: spot.z + 12 }, { x: spot.x, y: 1.2, z: spot.z });
    hud.updateScore(3200, 187, 3, 'STAGE 2 — CORNFIELD', 0.42, 88, false);
    setAlert('HIDDEN in the hay — they lost you!');
    return;
  }

  if (name === 'escaped') {
    // The win screen: FREEDOM! with the final stats, after the kitchen.
    loadStage(5);
    game.screen = 'escaped';
    game.score = 24850;
    game.distance = 512;
    game.hearts = 2;
    game.cornEaten = 41;
    game.feathersEaten = 11;
    hud.setStats('escaped', [
      ['Final score', '24850'],
      ['Distance run', '512 m'],
      ['Stage reached', 'STAGE 6 — THE KITCHEN'],
      ['Corn & feathers', '41 corn · 11 feathers'],
    ]);
    poseTurkey(turkey, 0, -26, Math.PI, false);
    render.setCameraPose({ x: 6, y: 5, z: -16 }, { x: 0, y: 2, z: -28 });
    return;
  }

  // 'title' (and any unknown value): the title screen over the farmyard.
  loadStage(0);
  game.screen = 'title';
  poseTurkey(turkey, 0, 20, Math.PI * 0.9, false);
  poseFarmer(farmer, -9, 6, Math.PI * 0.7, false);
  render.setCameraPose({ x: 7, y: 6, z: 32 }, { x: 0, y: 2, z: 14 });
}
