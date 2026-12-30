'use strict';
let openMeals = new Set();
/* OliWeight — écran Aujourd'hui : anneau des calories, repas, extras */
function renderExtras() {
  const l = data.logs[selectedDate] || {},
    ex = l.extras || [];
  $('extrasList').innerHTML = ex.length
    ? ex
        .map(
          (x, i) =>
            `<div class="extra-row"><span>${esc(x.name)}</span><b class="small">${num(x.kcal) > 0 ? '≈ ' + fmtK(x.kcal) + ' kcal' : 'kcal ?'}</b><button data-extra-del="${i}" aria-label="Retirer ${esc(x.name)}">✕</button></div>`,
        )
        .join('')
    : '<div class="small muted">Rien en extra pour l’instant.</div>';
  $('extrasTotal').textContent = ex.length ? `Total extras : ≈ ${fmtK(extrasKcal(l))} kcal` : '';
}
function renderRing() {
  const d = selectedDate,
    {k, unknown} = eatenKcal(d),
    lim = kcalLimit(d),
    plan = dayKcal(d),
    R = 88,
    C = 2 * Math.PI * R,
    frac = Math.min(1, k / lim),
    over = k > lim,
    minFrac = kcalMin() / lim;
  const t = todayISO(),
    now = new Date(),
    [ch, cm] = String(data.settings.cutoffTime || '21:00')
      .split(':')
      .map(Number),
    late = d < t || (d === t && (now.getHours() > ch || (now.getHours() === ch && now.getMinutes() >= cm)));
  let state, cls;
  if (isPaused()) {
    state = 'Mode pause : mange normalement';
    cls = 'var(--brand)';
  } else if (over) {
    state = `Limite dépassée de ${fmtK(k - lim)} kcal`;
    cls = 'var(--warn)';
  } else if (late && k < kcalMin()) {
    state = `Sous ${fmtK(kcalMin())} kcal : trop peu${isBreastfeeding() ? ' pour l’allaitement' : ''}`;
    cls = 'var(--danger)';
  } else if (k >= kcalMin()) {
    state = `Dans la zone · reste ${fmtK(lim - k)} kcal`;
    cls = 'var(--brand)';
  } else {
    state = `Reste ${fmtK(lim - k)} kcal avant la limite`;
    cls = 'var(--brand)';
  }
  const ang = (a) => {
    const r = a * 2 * Math.PI;
    return [100 + R * Math.cos(r), 100 + R * Math.sin(r)];
  };
  const [x1, y1] = ang(minFrac),
    [x2, y2] = ang(Math.min(minFrac, 1));
  $('kcalRing').innerHTML =
    `<div class="ring-wrap"><svg viewBox="0 0 200 200" aria-hidden="true"><circle cx="100" cy="100" r="${R}" fill="none" stroke="var(--surface2)" stroke-width="16"/><circle cx="100" cy="100" r="${R}" fill="none" stroke="${over ? 'var(--warn)' : 'var(--brand)'}" stroke-width="16" stroke-linecap="round" stroke-dasharray="${C}" stroke-dashoffset="${C * (1 - frac)}" style="transition:stroke-dashoffset .6s ease"/>${minFrac < 1 ? `<line x1="${100 + (R - 12) * Math.cos(minFrac * 2 * Math.PI)}" y1="${100 + (R - 12) * Math.sin(minFrac * 2 * Math.PI)}" x2="${100 + (R + 12) * Math.cos(minFrac * 2 * Math.PI)}" y2="${100 + (R + 12) * Math.sin(minFrac * 2 * Math.PI)}" stroke="var(--text)" stroke-width="2.5" stroke-linecap="round"/>` : ''}</svg><div class="ring-center"><strong>${fmtK(k)}</strong><span>/ ${fmtK(lim)} kcal</span><span>mangées</span></div></div>
 <div class="ring-side"><div class="ring-state" style="color:${cls}">${esc(state)}</div><div class="row wrap" style="gap:6px"><span class="chip">${mealsDone(data.logs[d] || {})}/${activeSlots(d).length} repas</span><span class="chip">${litres(data.logs[d]?.water)} L d’eau</span></div>
 <div class="small muted">Minimum ${fmtK(kcalMin())} · prévu ≈ ${fmtK(plan)}</div>${unknown ? `<div class="small muted" style="margin-top:6px">${unknown} repas remplacé${unknown > 1 ? 's' : ''} sans calories : ajoute une estimation pour un total juste.</div>` : ''}</div>`;
  $('kcalRing').setAttribute('aria-label', `${fmtK(k)} calories mangées sur une limite de ${fmtK(lim)}. ${state}`);
}
function renderToday() {
  const l = logFor(selectedDate),
    s = data.settings,
    t = todayISO();
  $('headerDate').textContent = fmtDate(t, {day: 'numeric', month: 'short'});
  $('todayLabel').textContent = fmtDate(selectedDate) + ' · ' + (s.menuLabel || '');
  $('prevDay').disabled = selectedDate <= shiftDate(t, -60);
  $('nextDay').disabled = selectedDate >= t;
  $('goToday').classList.toggle('hidden', selectedDate === t);
  $('waterGoalLabel').textContent = num(s.waterGoal).toLocaleString('fr-FR');
  $('waterValue').textContent = num(l.water).toLocaleString('fr-FR') + ' ml';
  $('feedsDayValue').textContent = num(l.feedsDay);
  $('feedsNightValue').textContent = num(l.feedsNight);
  if (document.activeElement?.id !== 'steps') $('steps').value = l.steps ?? '';
  if (document.activeElement?.id !== 'sleep') $('sleep').value = l.sleep ?? '';
  if (document.activeElement?.id !== 'note') $('note').value = l.note ?? '';
  const pr = data.profile || {};
  $('helloName').textContent =
    selectedDate === t
      ? pr.prenom
        ? `Bonjour ${pr.prenom}`
        : 'Aujourd’hui'
      : fmtDate(selectedDate, {weekday: 'long', day: 'numeric'});
  $('waterSum').textContent = `${litres(l.water)} L · ${num(l.steps).toLocaleString('fr-FR')} pas`;
  $('feedsSum').textContent = `${num(l.feedsDay) + num(l.feedsNight)} tétées`;
  $('moodSum').textContent = l.energy ? `énergie ${l.energy}/5` : '';
  $('extrasSum').textContent = (l.extras || []).length ? `${l.extras.length} · ≈ ${fmtK(extrasKcal(l))} kcal` : '';
  $('quickFeed').classList.toggle('hidden', !isBreastfeeding());
  renderRing();
  renderExtras();
  renderCalc();
  const slots = effCodes(selectedDate),
    base = planFor(selectedDate),
    act = activeSlots(selectedDate),
    pf = portionFactor(selectedDate),
    nextIdx = selectedDate === t ? slots.findIndex((_, i) => act.includes(i) && !l.meals[i]?.status) : -1,
    nb = mealCount(selectedDate);
  $('todayMeals').innerHTML =
    `<div class="mealcount" role="group" aria-label="Nombre de repas ce jour-là"><span class="small muted">Repas ce jour-là :</span>${[3, 4, 5].map((n) => `<button type="button" data-mealcount="${n}" class="${n === nb ? 'active' : ''}" aria-pressed="${n === nb}">${n}</button>`).join('')}${pf !== 1 ? `<span class="small muted chiffres">portions ×${fr(pf, 2)}</span>` : ''}</div>` +
    slots
      .map((code, i) => {
        if (!act.includes(i)) return '';
        const m = data.meals[code] || {nom: code, details: ''},
          v = l.meals[i] || {};
        const opts = [
          base[i],
          ...(code !== base[i] ? [code] : []),
          ...equivalents(base[i], i).map((r) => r.code),
          ...pinnedOptions(i),
        ].filter((c, j, a) => a.indexOf(c) === j && (j < 2 || c !== code));
        opts.forEach(ensureMeal);
        const mine = customOptions(i),
          isMine = isCustomCode(code),
          mode = altMode(selectedDate, i),
          scale = mealScale(selectedDate, i, code),
          detail = isMine
            ? customDetailsText(selectedDate, i, code)
            : scaleText(m.details, scale, roundMode(selectedDate)),
          red = num(l.rebal?.[i]);
        const [slotName, slotTime] = SLOTS[i].split(' · '),
          isNext = i === nextIdx,
          open = openMeals.has(i);
        return `<article class="tl-item meal-card st-${v.status || 'todo'} ${isNext ? 'is-next' : ''}" data-meal="${i}"><div class="tl-time">${esc(slotTime || '')}</div><button type="button" class="tl-check ${v.status === 'done' ? 'on' : ''}" data-quick="done" aria-pressed="${v.status === 'done'}" aria-label="${v.status === 'done' ? 'Annuler : ' : 'Marquer comme respecté : '}${esc(mealName(m))}"></button><div class="tl-card"><div class="tl-head"><button type="button" class="tl-open" data-open aria-expanded="${open}">${mealThumb(m)}<span class="tl-txt"><span class="tl-slot">${esc(slotName)} · ${fmtK(mealKcal(code, v, selectedDate, i))} kcal</span><span class="tl-name">${esc(mealName(m))}</span>${v.status || isNext ? `<span class="tl-tag">${esc(v.status ? STATUS_LABEL[v.status] : 'Maintenant')}</span>` : ''}</span></button></div><div class="tl-body ${open ? '' : 'hidden'}">${renameHTML(m)}${photoBlock(m)}${!isMine && scale !== 1 ? `<div class="small muted chiffres">Quantités ajustées pour ton budget du jour (≈ ${fmtK(dayGoal(selectedDate))} kcal)${red ? ` · −${fmtK(red)} kcal de rééquilibrage` : ''}.</div>` : ''}<div class="meal-detail">${esc(detail)}</div>${l.snackDeal?.[i] === 'skip' && red ? '<div class="small muted">Collation sautée pour rééquilibrer ta journée.</div>' : l.snackDeal?.[i] === 'half' && red ? '<div class="small muted">Collation réduite de moitié pour rééquilibrer ta journée.</div>' : ''}${isMine && mode !== 'fit' ? snackOfferHTML(selectedDate) + (uncompensated(selectedDate) ? `<div class="small muted">${fmtK(uncompensated(selectedDate))} kcal non compensés aujourd’hui : ce n’est pas grave une fois.</div>` : '') : ''}${!isMine && scale !== 1 && detail !== m.details ? `<div class="small muted chiffres">Menu d’origine : ${esc(m.details)}</div>` : ''}${ingredientBlock(code, m, i, base[i])}${
          opts.length > 1 || mine.length
            ? `<div class="field" style="margin-top:-4px"><label class="small muted">Changer de plat</label><select data-alt><optgroup label="Plats équivalents (calories proches)">${opts
                .filter((c) => !isCustomCode(c))
                .map(
                  (c) =>
                    `<option value="${esc(c)}" ${c === code ? 'selected' : ''}>${c === base[i] ? 'Prévu : ' : ''}${esc(mealName(data.meals[c]))} · ≈ ${fmtK(kcalOf(c))} kcal</option>`,
                )
                .join('')}</optgroup>${
                mine.length
                  ? `<optgroup label="Mes recettes">${mine
                      .map(
                        (r) =>
                          `<option value="${esc(r.code)}|fit" ${isMine && r.code === code && mode === 'fit' ? 'selected' : ''}>🍲 ${esc(r.nom)} · portion ajustée (≈ ${fmtK(Math.round(plannedKcal(selectedDate, i) * pf))} kcal)</option>${PARTS_CHOICES.map((n) => `<option value="${esc(r.code)}|p${n}" ${isMine && r.code === code && mode === 'p' + n ? 'selected' : ''}>🍲 ${esc(r.nom)} · ${partsLabel(n)} (≈ ${fmtK(partsKcal(r.code, n))} kcal)</option>`).join('')}`,
                      )
                      .join('')}</optgroup>`
                  : ''
              }</select></div>`
            : ''
        }${v.status ? '' : laterHTML(selectedDate, i)}<div class="statuses">${[
          ['done', 'Fait'],
          ['partial', 'Partiel'],
          ['replaced', 'Remplacé'],
          ['skipped', 'Sauté'],
        ]
          .map(
            ([st, label]) =>
              `<button data-status="${st}" class="${v.status === st ? 'active' : ''}" aria-pressed="${v.status === st}">${label}</button>`,
          )
          .join(
            '',
          )}</div><div class="${v.status === 'partial' ? '' : 'hidden'}"><div class="small muted" style="margin-top:10px">Pourquoi partiel ?</div><div class="reason-list">${REASONS.map((r) => `<label><input type="checkbox" data-reason="${esc(r)}" ${(v.reasons || []).includes(r) ? 'checked' : ''}> ${esc(r)}</label>`).join('')}</div></div><div class="${v.status === 'replaced' ? '' : 'hidden'} field"><label>Par quoi as-tu remplacé ce repas ?</label><input data-replacement type="text" maxlength="160" value="${esc(v.replacement || '')}" placeholder="Ex. 2 beignets + bouillie"><label class="small muted" style="margin-top:6px">Calories estimées (facultatif)</label><input data-repl-kcal type="number" min="0" max="3000" step="10" inputmode="numeric" value="${v.kcal || ''}" placeholder="Ex. 450"></div><div class="adds">${ADDS.map(([lab, k], j) => `<button type="button" data-add="${j}">+ ${esc(lab.split(' +')[0])} <span class="muted">${k}</span></button>`).join('')}</div>${(v.adds || []).length ? `<div class="adds-info">Ajouts · +${fmtK(addsKcal(v))} kcal <span class="muted">(touche un ajout pour le retirer)</span><div class="adds-list">${v.adds.map((a, j) => `<button type="button" data-add-del="${j}" aria-label="Retirer ${esc(a.label)}">${esc(a.label.split(' +')[0])} <span class="muted">${a.kcal}</span> ✕</button>`).join('')}</div></div>` : ''}</div></div></article>`;
      })
      .join('') +
    `<article class="tl-item is-stop"><div class="tl-time">${esc(s.cutoffTime || '21:00').replace(':00', ' h')}</div><div class="tl-rail" aria-hidden="true"></div><div class="tl-stop"><b>Cuisine fermée</b><div class="small muted">Eau ou tisane sans sucre.</div></div></article>`;
  ['energy', 'hunger'].forEach((k) => {
    $(k + 'Scale').innerHTML = [1, 2, 3, 4, 5]
      .map(
        (n) =>
          `<button data-scale="${k}" data-value="${n}" class="${num(l[k]) === n ? 'active' : ''}" aria-pressed="${num(l[k]) === n}">${n}</button>`,
      )
      .join('');
  });
  $('allDone').classList.toggle('hidden', isComplete(l, selectedDate));
  // bandeaux
  const b = [];
  const now = new Date(),
    [hh, mm] = String(s.reminderTime || '20:00')
      .split(':')
      .map(Number);
  const calme = sansChiffres(); // ni pesée, ni rappel de suivi, ni « cuisine fermée »
  if (
    !calme &&
    selectedDate === t &&
    !isComplete(l, t) &&
    (now.getHours() > hh || (now.getHours() === hh && now.getMinutes() >= mm))
  )
    b.push(banner('', 'clock', 'C’est l’heure de noter ta journée : il reste des repas sans statut.'));
  if (
    !calme &&
    selectedDate === t &&
    dateObj(t).getDay() === num(s.weighDay) &&
    !data.weights.some((w) => w.date === t)
  )
    b.push(
      banner(
        'info',
        'scale',
        'C’est le jour de la pesée : le matin, à jeun, avant de manger.',
        '<button data-goto="weigh">Aller à la pesée</button>',
      ),
    );
  if (!calme && selectedDate === t && dateObj(t).getDay() === 0)
    b.push(
      banner(
        'info',
        'copy',
        'Dimanche : pense à envoyer ton résumé de la semaine à Bertrand.',
        '<button data-copy-summary>Copier le résumé</button>',
      ),
    );
  const daysLogged = Object.keys(data.logs).length,
    lb = data.meta.lastBackup,
    sh = typeof syncHealth === 'function' ? syncHealth() : {state: 'off'};
  // synchronisation en panne depuis 3 jours : un bandeau pour réparer, à la place du rappel de sauvegarde
  if (sh.state === 'panne')
    b.push(
      banner(
        '',
        'alert',
        `La synchronisation ne marche plus depuis ${sh.days} jours. Rien n’est perdu : tes données sont sur ce téléphone.`,
        '<button data-goto="settings" data-sub="synchro">Réparer</button>',
      ),
    );
  // avec la synchronisation, le suivi part tout seul : le rappel de sauvegarde ne sert plus
  else if (sh.state === 'off' && daysLogged >= 7 && (!lb || Date.now() - new Date(lb).getTime() > 7 * 864e5))
    b.push(
      banner(
        '',
        'save',
        'Pas de sauvegarde depuis plus de 7 jours.',
        '<button data-backup>Sauvegarder maintenant</button>',
      ),
    );
  {
    const [ch, cm] = String(s.cutoffTime || '21:00')
      .split(':')
      .map(Number);
    if (!calme && selectedDate === t && (now.getHours() > ch || (now.getHours() === ch && now.getMinutes() >= cm)))
      b.push(
        banner(
          'info',
          'moon',
          `Cuisine fermée depuis ${esc(s.cutoffTime || '21:00')} : eau ou tisane sans sucre. Si vraie faim pendant les tétées de nuit, un verre de lait.`,
        ),
      );
  }
  if (selectedDate === t && data.weeks?.length && dayIndex(t) >= 4)
    b.push(
      banner(
        'info',
        'calendar',
        `Les menus de la semaine prochaine sont prêts (début le ${esc(fmtDate(data.weeks[0].startDate, {weekday: 'long', day: 'numeric'}))}).`,
        `<button data-goto="menus" data-week="${esc(data.weeks[0].startDate)}">Voir les menus et la liste de courses</button>`,
      ),
    );
  if (memoryOnly)
    b.push(
      banner(
        'danger',
        'alert',
        'Le stockage du téléphone est indisponible : tes saisies risquent d’être perdues. Sauvegarde tes données.',
      ),
    );
  if (selectedDate === todayISO()) b.unshift(...profileBanners(), ...ruleBanners());
  applyRulesToUI();
  $('banners').innerHTML = b.join('');
}
