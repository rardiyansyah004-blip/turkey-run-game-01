// hud.js — the heads-up display: score, distance, hearts, stage and
// stamina, plus the title / caught / escaped overlays and alert banners.
// One file, one job: everything the player reads on screen lives here.

export function createHud() {
  const el = (id) => document.getElementById(id);

  const hud = {
    score: el('hud-score'),
    distance: el('hud-distance'),
    hearts: el('hud-hearts'),
    stage: el('hud-stage'),
    stageBar: el('hud-stage-bar'),
    stamina: el('hud-stamina'),
    staminaFill: el('hud-stamina-fill'),
    alert: el('hud-alert'),
    banner: el('hud-banner'),
    gobble: el('hud-gobble'),
    mute: el('hud-mute'),
    title: el('screen-title'),
    caught: el('screen-caught'),
    escaped: el('screen-escaped'),
    caughtStats: el('caught-stats'),
    escapedStats: el('escaped-stats'),
    titleHint: el('title-hint'),
  };

  let alertTimer = null;
  let bannerTimer = null;

  function showAlert(text, ms) {
    el('hud-alert').textContent = text;
    el('hud-alert').classList.add('show');
    if (alertTimer) window.clearTimeout(alertTimer);
    alertTimer = window.setTimeout(() => el('hud-alert').classList.remove('show'), ms || 1400);
  }

  function showBanner(text, sub, ms) {
    const b = el('hud-banner');
    b.querySelector('.banner-title').textContent = text;
    b.querySelector('.banner-sub').textContent = sub || '';
    b.classList.add('show');
    if (bannerTimer) window.clearTimeout(bannerTimer);
    bannerTimer = window.setTimeout(() => b.classList.remove('show'), ms || 2600);
  }

  function updateScore(score, distance, hearts, stageName, stageProgress, stamina, gobbleReady) {
    hud.score.textContent = String(score).padStart(6, '0');
    hud.distance.textContent = `${Math.max(0, Math.round(distance))} m`;
    hud.hearts.textContent = '♥'.repeat(Math.max(0, hearts)) + '♡'.repeat(Math.max(0, 3 - hearts));
    hud.stage.textContent = stageName;
    hud.stageBar.style.width = `${Math.round(stageProgress * 100)}%`;
    hud.staminaFill.style.width = `${Math.round(stamina)}%`;
    hud.staminaFill.classList.toggle('low', stamina < 25);
    hud.gobble.textContent = gobbleReady ? 'G — GOBBLE READY!' : 'G — gobble recharging…';
    hud.gobble.classList.toggle('ready', gobbleReady);
  }

  function showScreen(which) {
    hud.title.classList.toggle('show', which === 'title');
    hud.caught.classList.toggle('show', which === 'caught');
    hud.escaped.classList.toggle('show', which === 'escaped');
    const inGame = which === 'play';
    document.getElementById('hud').classList.toggle('hidden', !inGame);
  }

  function setStats(which, lines) {
    const target = which === 'escaped' ? hud.escapedStats : hud.caughtStats;
    target.innerHTML = lines.map((l) => `<div class="stat-line"><span>${l[0]}</span><b>${l[1]}</b></div>`).join('');
  }

  return {
    updateScore, showAlert, showBanner, showScreen, setStats,
    setMuteLabel(muted) { hud.mute.textContent = muted ? '🔇 SOUND OFF (M)' : '🔊 SOUND ON (M)'; },
  };
}
