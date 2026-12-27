'use strict';
/* OliWeight — synchronisation avec le repo GitHub privé (suivi, menus, photos) */
/* ---------- Synchronisation avec le repo GitHub privé ----------
   La clé reste dans un stockage séparé (SYNC_KEY) : elle n'est jamais dans les sauvegardes ni envoyée ailleurs qu'à api.github.com. */

function syncCfg() {
  try {
    return JSON.parse(localStorage.getItem(SYNC_KEY) || '{}');
  } catch (e) {
    return {};
  }
}
function setSyncCfg(c) {
  try {
    localStorage.setItem(SYNC_KEY, JSON.stringify(c));
  } catch (e) {}
}
function syncOn() {
  const c = syncCfg();
  return !!(c.owner && c.repo && c.token);
}
function b64encode(str) {
  const bytes = new TextEncoder().encode(str);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 8192) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 8192));
  return btoa(bin);
}
function b64decode(b64) {
  const bin = atob(String(b64).replace(/\s/g, ''));
  return new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
}
async function gh(path, opts = {}) {
  const c = syncCfg();
  const res = await fetch(
    `https://api.github.com/repos/${encodeURIComponent(c.owner)}/${encodeURIComponent(c.repo)}${path}`,
    {
      ...opts,
      headers: {
        Authorization: 'Bearer ' + c.token,
        Accept: 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28',
        ...(opts.body ? {'Content-Type': 'application/json'} : {}),
      },
      cache: 'no-store',
    },
  );
  return res;
}
// Erreur GitHub avec sa nature : cle (401/403), repo (404), github (autre)
function ghFail(res) {
  return Object.assign(Error(ghError(res)), {
    kind: res.status === 401 || res.status === 403 ? 'cle' : res.status === 404 ? 'repo' : 'github',
  });
}
function failKind(e) {
  return e.message === 'Failed to fetch' ? 'reseau' : e.kind || 'autre';
}
function ghError(res) {
  if (res.status === 401) return 'Clé refusée : elle est invalide ou expirée.';
  if (res.status === 403)
    return 'Accès refusé : vérifie que la clé a le droit « Contents : Read and write » sur ce repo.';
  if (res.status === 404) return 'Repo introuvable : vérifie le nom du compte, du repo et l’accès de la clé.';
  return 'Erreur GitHub (' + res.status + ').';
}

function syncStatus(msg, ok) {
  const el = $('syncStatus');
  if (!el) return;
  el.textContent = msg;
  el.className = 'small ' + (ok === true ? 'sync-ok' : ok === false ? 'sync-err' : 'muted');
}
function syncStamp() {
  const c = syncCfg();
  if (!syncOn()) {
    syncStatus('Non connectée : les données restent seulement sur ce téléphone.');
    return;
  }
  const f = (t) =>
    t ? new Date(t).toLocaleString('fr-FR', {weekday: 'short', hour: '2-digit', minute: '2-digit'}) : 'jamais';
  syncStatus(
    `✓ Connectée à ${c.owner}/${c.repo} · dernier envoi : ${f(c.lastPush)} · menus vérifiés : ${f(c.lastPull)}${c.dirty ? ' · envoi en attente' : ''}`,
    c.lastError ? false : true,
  );
  if (c.lastError) syncStatus('⚠️ ' + c.lastError, false);
  syncRefresh();
}
// L'état change (panne réparée, clé expirée…) : le résumé des Réglages et le bandeau d'Aujourd'hui suivent
let syncLastState = '';
function syncRefresh() {
  const st = syncHealth().state;
  if (typeof renderSettingsList === 'function' && $('setList')) renderSettingsList();
  if (syncLastState && st !== syncLastState && typeof renderToday === 'function') renderToday();
  syncLastState = st;
}
function markDirty() {
  if (!syncOn()) return;
  const c = syncCfg();
  c.dirty = true;
  setSyncCfg(c);
  clearTimeout(syncTimer);
  syncTimer = setTimeout(() => pushData(), 120000);
}
async function pushData(keepalive) {
  if (!syncOn() || syncBusy) return false;
  const c = syncCfg();
  if (!c.dirty && c.lastPush) return true;
  syncBusy = true;
  try {
    const body = JSON.stringify({...data, syncedAt: new Date().toISOString(), appVersion: APP_VERSION}, null, 1);
    const put = async (sha) =>
      gh('/contents/' + DATA_PATH, {
        method: 'PUT',
        keepalive: !!keepalive && body.length < 60000,
        body: JSON.stringify({
          message: 'OliWeight : suivi du ' + todayISO(),
          content: b64encode(body),
          ...(sha ? {sha} : {}),
        }),
      });
    let res = await put(c.dataSha);
    if (res.status === 409 || res.status === 422 || (res.status === 404 && c.dataSha)) {
      const g = await gh('/contents/' + DATA_PATH);
      const sha = g.ok ? (await g.json()).sha : undefined;
      res = await put(sha);
    }
    if (!res.ok) throw ghFail(res);
    const j = await res.json(),
      n = syncCfg();
    n.dataSha = j.content?.sha;
    n.dirty = false;
    n.lastPush = n.lastOk = Date.now();
    n.lastError = '';
    setSyncCfg(n);
    syncStamp();
    return true;
  } catch (e) {
    const n = syncCfg();
    n.lastError = e.message === 'Failed to fetch' ? 'Pas de connexion internet : nouvel essai plus tard.' : e.message;
    n.lastErrorKind = failKind(e);
    setSyncCfg(n);
    syncStamp();
    return false;
  } finally {
    syncBusy = false;
  }
}
async function pullMenus(force) {
  if (!syncOn()) return false;
  const c = syncCfg();
  if (!force && c.lastPull && Date.now() - c.lastPull < 3600e3) return false;
  try {
    const res = await gh('/contents/' + MENU_PATH);
    const n = syncCfg();
    n.lastPull = Date.now();
    if (res.status === 404) {
      n.lastError = '';
      n.lastOk = Date.now();
      setSyncCfg(n);
      syncStamp();
      return false;
    }
    if (!res.ok) throw ghFail(res);
    const j = await res.json();
    if (j.sha === c.menuSha) {
      n.lastError = '';
      n.lastOk = Date.now();
      setSyncCfg(n);
      syncStamp();
      return false;
    }
    const x = JSON.parse(b64decode(j.content)),
      list = Array.isArray(x.weeks) ? x.weeks : [x];
    const changed = mergeWeeks(data, list);
    applyDueWeeks();
    n.menuSha = j.sha;
    n.lastError = '';
    n.lastOk = Date.now();
    n.lastMenus = Date.now();
    setSyncCfg(n);
    if (changed) {
      data.meta.menusReviewedAt = new Date().toISOString();
      save();
      renderAll();
      toast(`Nouveaux menus reçus (${changed} semaine${changed > 1 ? 's' : ''}).`);
    }
    syncStamp();
    return changed > 0;
  } catch (e) {
    const n = syncCfg();
    n.lastError = e.message === 'Failed to fetch' ? 'Pas de connexion internet : nouvel essai plus tard.' : e.message;
    n.lastErrorKind = failKind(e);
    setSyncCfg(n);
    syncStamp();
    return false;
  }
}
function blobToB64(b) {
  return new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(String(r.result).split(',')[1]);
    r.onerror = () => rej(r.error);
    r.readAsDataURL(b);
  });
}
async function pushPhoto(slug, blob) {
  if (!syncOn()) return;
  try {
    const c = syncCfg(),
      path = '/contents/photos/' + slug + '.jpg';
    let sha = (c.photoShas || {})[slug];
    const put = (sh) =>
      blobToB64(blob).then((b64) =>
        gh(path, {
          method: 'PUT',
          body: JSON.stringify({message: 'OliWeight : photo ' + slug, content: b64, ...(sh ? {sha: sh} : {})}),
        }),
      );
    let r = await put(sha);
    if (r.status === 409 || r.status === 422) {
      const g = await gh(path);
      sha = g.ok ? (await g.json()).sha : undefined;
      r = await put(sha);
    }
    if (r.ok) {
      const j = await r.json(),
        n = syncCfg();
      n.photoShas = {...(n.photoShas || {}), [slug]: j.content?.sha};
      setSyncCfg(n);
    }
  } catch (e) {
    console.warn('Photo non envoyée', e);
  }
}
async function unpushPhoto(slug) {
  if (!syncOn()) return;
  try {
    const c = syncCfg(),
      path = '/contents/photos/' + slug + '.jpg';
    let sha = (c.photoShas || {})[slug];
    if (!sha) {
      const g = await gh(path);
      if (!g.ok) return;
      sha = (await g.json()).sha;
    }
    await gh(path, {method: 'DELETE', body: JSON.stringify({message: 'OliWeight : photo supprimée ' + slug, sha})});
    const n = syncCfg();
    if (n.photoShas) delete n.photoShas[slug];
    setSyncCfg(n);
  } catch (e) {}
}
async function pullPhotos() {
  if (!syncOn()) return;
  try {
    const r = await gh('/contents/photos');
    if (!r.ok) return;
    const list = await r.json(),
      c = syncCfg(),
      shas = {...(c.photoShas || {})};
    let got = 0;
    for (const f of list) {
      if (!/\.jpg$/.test(f.name)) continue;
      const sl = f.name.replace(/\.jpg$/, '');
      if (shas[sl] === f.sha && photoUrls[sl]) continue;
      const g = await gh('/contents/photos/' + encodeURIComponent(f.name));
      if (!g.ok) continue;
      const j = await g.json(),
        bin = atob(String(j.content).replace(/\s/g, '')),
        blob = new Blob([Uint8Array.from(bin, (ch) => ch.charCodeAt(0))], {type: 'image/jpeg'});
      await idbDo('readwrite', (st) => st.put(blob, sl));
      if (photoUrls[sl]) URL.revokeObjectURL(photoUrls[sl]);
      photoUrls[sl] = URL.createObjectURL(blob);
      shas[sl] = f.sha;
      got++;
    }
    const n = syncCfg();
    n.photoShas = shas;
    setSyncCfg(n);
    if (got) {
      renderToday();
      renderMenus();
    }
  } catch (e) {
    console.warn('Photos non reçues', e);
  }
}
async function syncAll(force) {
  await pullMenus(force);
  if (typeof flushFeedback === 'function') await flushFeedback();
  if (force || !syncCfg().lastPhotoPull || Date.now() - syncCfg().lastPhotoPull > 6 * 3600e3) {
    await pullPhotos();
    const n = syncCfg();
    n.lastPhotoPull = Date.now();
    setSyncCfg(n);
  }
  const c = syncCfg();
  if (force) {
    c.dirty = true;
    setSyncCfg(c);
  }
  await pushData();
}
/* État de la synchronisation, pour la page Réglages › Synchronisation et le bandeau d'Aujourd'hui.
   off : pas configurée · ok : marche · souci : erreur récente (moins de 3 jours) · panne : rien n'est passé depuis 3 jours ou plus */
const SYNC_PANNE_DAYS = 3;
function syncHealth(c = syncCfg()) {
  if (!syncOn()) return {state: 'off'};
  const ok = c.lastOk || c.lastPush || c.setupAt || 0;
  if (!c.lastError) return {state: 'ok', ok};
  const days = ok ? Math.floor((Date.now() - ok) / 864e5) : 0,
    kind =
      c.lastErrorKind ||
      (/Clé refusée|Accès refusé/.test(c.lastError)
        ? 'cle'
        : /internet/.test(c.lastError)
          ? 'reseau'
          : /introuvable/.test(c.lastError)
            ? 'repo'
            : 'autre');
  return {state: days >= SYNC_PANNE_DAYS ? 'panne' : 'souci', ok, days, kind};
}
function syncWhen(t) {
  if (!t) return 'jamais';
  const d = new Date(t),
    h = `${d.getHours()} h ${String(d.getMinutes()).padStart(2, '0')}`,
    iso = localDate(d);
  if (iso === todayISO()) return 'aujourd’hui à ' + h;
  if (iso === shiftDate(todayISO(), -1)) return 'hier à ' + h;
  return 'le ' + d.toLocaleDateString('fr-FR', {day: 'numeric', month: 'short'}) + ' à ' + h;
}
function syncSummary(h = syncHealth()) {
  if (h.state === 'off') return 'Pas configurée';
  if (h.state === 'panne') return `En panne depuis ${h.days} jours`;
  return 'Connectée · dernier envoi ' + syncWhen(syncCfg().lastPush);
}
const PANNE_TEXT = {
  cle: [
    'Ta clé a probablement expiré.',
    ['Demande une nouvelle clé à Bertrand.', 'Colle-la ci-dessous, puis touche « Enregistrer et tester ».'],
  ],
  reseau: [
    'Ton téléphone n’arrive pas à joindre ton espace privé.',
    ['Vérifie le Wi-Fi ou les données mobiles.', 'Puis touche « Synchroniser maintenant ».'],
  ],
  repo: [
    'Ton espace privé est introuvable.',
    ['Copie le diagnostic ci-dessous.', 'Envoie-le à Bertrand : il vérifiera le nom et l’accès.'],
  ],
  autre: [
    'GitHub refuse l’envoi.',
    ['Touche « Synchroniser maintenant ».', 'Si ça ne passe toujours pas, copie le diagnostic pour Bertrand.'],
  ],
};
let syncEditing = false;
function renderSync() {
  const c = syncCfg(),
    h = syncHealth(c),
    ask = h.state === 'off' || syncEditing || (h.state === 'panne' && h.kind === 'cle');
  $('syncOwner').value = c.owner || '';
  $('syncRepo').value = c.repo || 'oliweight-data';
  $('syncToken').value = c.token ? '••••••••••' : '';
  if (h.state === 'panne' && h.kind === 'cle' && !syncEditing) $('syncToken').value = '';
  let panel = '';
  if (h.state === 'panne') {
    const [why, steps] = PANNE_TEXT[h.kind] || PANNE_TEXT.autre;
    panel = `${banner('', 'alert', `<b>Plus d’envoi depuis ${h.days} jours</b><br>${esc(why)} Tes données sont en sécurité sur ce téléphone, rien n’est perdu.`)}<ol class="sync-steps">${steps.map((x) => `<li>${esc(x)}</li>`).join('')}</ol>`;
  } else if (h.state !== 'off') {
    panel = `<div class="sync-card"><div class="sync-on"><span class="sync-dot" aria-hidden="true"></span><b>Connectée</b></div><div class="small muted">Espace privé : ${esc(c.repo)}</div>
      <dl class="sync-dl"><dt>Dernier envoi</dt><dd>${esc(syncWhen(c.lastPush))}</dd><dt>Menus vérifiés</dt><dd>${esc(syncWhen(c.lastPull))}</dd></dl></div>
      <p class="small muted">Rien à faire de ton côté : chaque changement est envoyé, et les nouveaux menus arrivent tout seuls.${syncEditing ? '' : ' Les champs de connexion réapparaissent seulement si tu changes la clé.'}</p>`;
  }
  $('syncPanel').innerHTML = panel;
  $('syncForm').classList.toggle('hidden', !ask);
  // en panne de clé : seul le champ de la clé ; le compte et le repo ne changent pas
  const keyOnly = h.state === 'panne' && h.kind === 'cle' && !syncEditing;
  $('syncOwnerF').classList.toggle('hidden', keyOnly);
  $('syncRepoF').classList.toggle('hidden', keyOnly);
  $('syncIntro').classList.toggle('hidden', h.state !== 'off');
  $('syncCancel').classList.toggle('hidden', !syncEditing);
  $('syncActions').classList.toggle('hidden', h.state === 'off' || keyOnly || syncEditing);
  $('syncChange').classList.toggle('hidden', syncEditing || h.state === 'panne');
  $('syncLinks').classList.toggle('hidden', h.state === 'off');
  syncStamp();
  if (h.state === 'panne') syncStatus(`Espace privé : ${c.repo} · dernier envoi réussi ${syncWhen(h.ok)}`);
  else if (h.state === 'ok') syncStatus(c.dirty ? 'Envoi en attente…' : '');
}
$('syncChange').addEventListener('click', () => {
  syncEditing = true;
  renderSync();
  $('syncToken').value = '';
  $('syncToken').focus();
});
$('syncCancel').addEventListener('click', () => {
  syncEditing = false;
  renderSync();
});
$('syncSave').addEventListener('click', async () => {
  const c = syncCfg(),
    owner = $('syncOwner').value.trim(),
    repo = $('syncRepo').value.trim(),
    tk = $('syncToken').value.trim();
  if (!owner || !repo) {
    toast('Indique le compte et le repo.');
    return;
  }
  const token = tk && !/^•+$/.test(tk) ? tk : c.token;
  if (!token) {
    toast('Colle la clé d’accès.');
    return;
  }
  setSyncCfg({
    ...c,
    owner,
    repo,
    token,
    dataSha: c.owner === owner && c.repo === repo ? c.dataSha : undefined,
    menuSha: undefined,
    dirty: true,
    lastError: '',
    lastErrorKind: '',
    setupAt: c.setupAt || Date.now(),
  });
  syncStatus('Test de la connexion…');
  try {
    const r = await gh('');
    if (!r.ok) throw ghFail(r);
    const info = await r.json();
    if (!info.private) {
      const n = syncCfg();
      n.token = '';
      setSyncCfg(n);
      renderSync();
      syncStatus(
        '⚠️ Ce repo est PUBLIC : ses données de santé seraient visibles par tous. Rends-le privé avant de continuer.',
        false,
      );
      return;
    }
    const ok = syncCfg();
    ok.lastOk = Date.now();
    setSyncCfg(ok);
    syncStatus('Connexion réussie, premier envoi…');
    await syncAll(true);
    syncEditing = false;
    renderSync();
    renderSettingsList();
    renderToday();
    toast('Synchronisation activée.');
  } catch (e) {
    syncStatus('⚠️ ' + (e.message === 'Failed to fetch' ? 'Pas de connexion internet.' : e.message), false);
  }
});
$('syncNow').addEventListener('click', async () => {
  if (!syncOn()) {
    toast('Configure d’abord la synchronisation.');
    return;
  }
  syncStatus('Synchronisation…');
  await syncAll(true);
  renderSync();
  renderToday();
  toast(syncCfg().lastError ? 'Échec de la synchronisation.' : 'Synchronisé.');
});
$('syncOff').addEventListener('click', () => {
  if (!confirm('Déconnecter ce téléphone du repo ? La clé sera effacée du téléphone.')) return;
  try {
    localStorage.removeItem(SYNC_KEY);
  } catch (e) {}
  syncEditing = false;
  renderSync();
  renderSettingsList();
  renderToday();
  toast('Synchronisation désactivée.');
});
document.addEventListener('visibilitychange', () => {
  if (!syncOn()) return;
  if (document.hidden) {
    if (syncCfg().dirty) pushData(true);
  } else syncAll(false);
});
window.addEventListener('online', () => {
  if (syncOn()) syncAll(false);
});
