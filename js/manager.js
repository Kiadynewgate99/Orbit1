/* Orbit - page manager.html (extrait du HTML pour maintenance) */
    (async function () {
      window.addEventListener('load', () => ClubHub.hideLoader());

      const user = ClubHub.Auth.require('manager');
      if (!user) throw new Error('Unauthorized');

      const params = new URLSearchParams(window.location.search);
      const tab = params.get('tab') || 'overview';

      let myClub = null;
      let apiMembers = [];
      let apiEvents = [];
      let agendaEvents = [];

      try {
        const meRes = await ClubHubAPI.me();
        const managedId = meRes.data?.managed_club_id || user.managed_club_id;
        if (managedId) {
          const clubRes = await ClubHubAPI.club(managedId);
          myClub = clubRes.data || null;
        }
        if (myClub) {
          const [eventsRes, membersRes] = await Promise.all([
            ClubHubAPI.events({ club_id: myClub.id || myClub.slug }),
            ClubHubAPI.clubMembers(myClub.id),
          ]);
          apiEvents = eventsRes.data || [];
          agendaEvents = apiEvents;
          apiMembers = membersRes.data?.members || [];
          // Presences de l'evenement le plus recent : base reelle de l'onglet "Presences"
          const latest = apiEvents[0];
          if (latest) {
            try {
              const presRes = await ClubHubAPI.eventMembers(latest.id);
              window.__attendance = { eventId: latest.id, presentIds: new Set((presRes.data || []).filter(r => r.status === 'present').map(r => r.user_id)) };
            } catch (e) { /* onglet presences en mode lecture seule */ }
          }
        }
      } catch (e) {
        myClub = null;
      }

      if (!myClub) {
        ClubHub.renderShell({
          active: 'overview', role: 'manager',
          content: '<div class="card"><h2 style="margin-bottom: var(--s-3);">Aucun club assigné</h2><p class="text-muted">Votre compte n’est responsable d’aucun club. Contactez un administrateur pour vous faire assigner la responsabilité d’un club.</p></div>',
          pageTitle: 'Espace responsable',
        });
        return;
      }

      const members = apiMembers.length ? apiMembers.map((m, i) => ({
        id: m.user_id || m.id || `m-${i}`,
        name: m.user_name || m.name || 'Membre',
        avatar: (m.user_name || m.name || '?').substring(0, 2).toUpperCase(),
        matricule: m.user_matricule || m.matricule || '-',
        filiere: m.filiere || '-',
        niveau: m.niveau || '-',
        joined: m.joined_at ? m.joined_at.split('T')[0] : new Date().toISOString().split('T')[0],
        attendance: (m.presence_rate != null ? m.presence_rate : 0),
        role: m.role_in_club === 'president' ? 'Président' : m.role_in_club === 'bureau' ? 'Bureau' : 'Membre',
        status: 'active', // club_members ne renvoie que les inscriptions actives
        presence: (m.events_present || 0) > 0,
      })) : [];

      const activeMembers = members.filter(m => m.status === 'active').length;

    const presenceRates = members.map(m => m.attendance).filter(v => v != null);
    const avgPresence = presenceRates.length ? Math.round(presenceRates.reduce((a, b) => a + Number(b), 0) / presenceRates.length) : null;
    const monthSeries = (() => {
      const byKey = {};
      apiEvents.forEach(e => { const k = String(e.date || '').slice(0, 7); byKey[k] = (byKey[k] || 0) + 1; });
      const out = []; const now = new Date();
      const names = ['Jan','Fév','Mars','Avr','Mai','Juin','Juil','Août','Sept','Oct','Nov','Déc'];
      for (let i = 5; i >= 0; i--) {
        const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
        const key = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
        out.push({ label: names[d.getMonth()], n: byKey[key] || 0 });
      }
      return out;
    })();
    const monthMax = Math.max(1, ...monthSeries.map(m => m.n));
    const filiereCounts = members.reduce((acc, m) => { acc[m.filiere || 'Non renseignée'] = (acc[m.filiere || 'Non renseignée'] || 0) + 1; return acc; }, {});
    const upcomingList = apiEvents.filter(e => new Date(e.date + 'T' + (e.time || '00:00')) >= new Date()).slice(0, 5);


    const pageTitleMap = {
      overview: 'Espace responsable',
      members: 'Gestion des membres',
      events: 'Événements du club',
      attendance: 'Suivi des présences',
      comms: 'Communications',
      stats: 'Statistiques',
      export: 'Exports & données',
    };

    const renderOverview = () => `
      <div class="club-banner">
        <div class="flex items-center gap-4" style="flex-wrap: wrap;">
          <div class="avatar avatar-xl" style="background: ${myClub.color}; color: var(--white); width: 64px; height: 64px; font-size: 20px;">${ClubHub.initials(myClub.name)}</div>
          <div style="flex: 1; min-width: 240px;">
            <div class="text-mono" style="font-size: 11px; color: var(--lime); letter-spacing: 0.1em; text-transform: uppercase; font-weight: 700;">CLUB GÉRÉ</div>
            <h2 style="font-size: var(--fs-2xl); margin: 4px 0;">${myClub.name}</h2>
            <p style="color: rgba(255,255,255,0.7); font-size: var(--fs-sm);">${myClub.short_desc || myClub.description || ''}</p>
          </div>
          <div class="flex gap-2">
            <a href="club.html?id=${myClub.slug || myClub.id}" class="btn btn-sm" style="background: var(--white); color: var(--black);">Voir la page</a>
            <button class="btn btn-orange btn-sm" onclick="openEditClubModal()">Modifier</button>
          </div>
        </div>
      </div>

      <div class="stats-grid">
        <div class="stat-card stat-card-orange">
          <div>
            <div class="stat-label">Membres actifs</div>
          </div>
          <div class="stat-value">${activeMembers}</div>
        </div>
        <div class="stat-card stat-card-lime">
          <div>
            <div class="stat-label">Événements planifiés</div>
          </div>
          <div class="stat-value">${apiEvents.length}</div>
        </div>
        <div class="stat-card stat-card-white">
          <div>
            <div class="stat-label">Taux de présence</div>
          </div>
          <div class="stat-value">${avgPresence ?? '—'}<span style="font-size: var(--fs-md); color: var(--text-tertiary);">%</span></div>
        </div>
      </div>

      <div class="grid" style="grid-template-columns: 2fr 1fr; gap: var(--s-5); margin-bottom: var(--s-5);">
        <div class="chart-card">
          <div class="chart-header">
            <h3 class="chart-title">Événements sur 6 mois</h3>
            <div class="chart-tabs">
              <span class="chart-tab active">6 mois</span>
            </div>
          </div>
          <div class="chart-bars">
            ${monthSeries.map((m, i) => `<div class="chart-bar-wrap"><div class="chart-bar ${i === monthSeries.length - 1 ? 'orange' : ''}" style="height: ${Math.round(m.n / monthMax * 100)}%;" title="${m.n}"></div><div class="chart-bar-label">${m.label}</div></div>`).join('')}
          </div>
        </div>

        <div class="card">
          <h3 style="font-size: var(--fs-base); font-weight: 800; margin-bottom: var(--s-4);">Répartition par filière</h3>
          ${Object.entries(filiereCounts).map(([label, n]) => `
            <div class="flex items-center gap-3" style="padding: var(--s-2) 0; border-bottom: 1px solid var(--border-subtle);">
              <strong style="flex: 1;">${ClubHub.escapeHtml(label)}</strong>
              <span class="badge badge-lime">${n} membre(s)</span>
            </div>`).join('') || '<p class="text-muted">Aucun membre.</p>'}

          </div>
        </div>
      </div>

      <div class="grid grid-2" style="gap: var(--s-5);">
        <div class="card">
          <h3 style="font-size: var(--fs-base); font-weight: 800; margin-bottom: var(--s-4);">Actions rapides</h3>
          <div class="grid grid-2" style="gap: var(--s-3);">
            ${Object.entries(filiereCounts).map(([label, n], idx) => {
              const pct = members.length ? Math.round(n / members.length * 100) : 0;
              const colors = ['var(--orange)', 'var(--lime)', 'var(--mauve)', 'var(--blue)', 'var(--orange)'];
              return `
              <div>
                <div class="flex justify-between" style="margin-bottom: 4px;">
                  <span style="font-size: var(--fs-sm); font-weight: 600;">${ClubHub.escapeHtml(label)}</span>
                  <span class="text-mono" style="font-size: var(--fs-sm); font-weight: 700;">${n} (${pct}%)</span>
                </div>
                <div class="progress"><div class="progress-bar" style="width: ${pct}%; background: ${colors[idx % colors.length]};"></div></div>
              </div>`;
            }).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;

    const renderMembers = () => `
      <div class="card">
        <div class="flex items-center justify-between" style="flex-wrap: wrap; gap: var(--s-3); margin-bottom: var(--s-4);">
          <div>
            <strong style="font-size: var(--fs-lg);">${activeMembers} membres actifs</strong>
            <span class="text-muted" style="font-size: var(--fs-sm);"> sur ${members.length} au total</span>
          </div>
          <div class="flex gap-2">
            <button class="btn btn-secondary btn-sm" onclick="exportMembersCSV()">↓ Exporter CSV</button>
            <button class="btn btn-orange btn-sm" onclick="openAddMemberModal()">+ Ajouter un membre</button>
          </div>
        </div>

        <div class="toolbar">
          <div class="search-input toolbar-left">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/></svg>
            <input type="text" id="member-search" placeholder="Rechercher un membre..." oninput="filterMembers()" />
          </div>
          <select class="select" id="member-role" style="max-width: 160px;" onchange="filterMembers()">
            <option value="all">Tous les roles</option>
            <option value="President">President</option>
            <option value="Bureau">Bureau</option>
            <option value="Membre">Membre</option>
          </select>
        </div>

        <div class="table-wrap">
          <table class="table">
            <thead>
              <tr>
                <th><input type="checkbox" class="checkbox" /></th>
                <th>Membre</th>
                <th>Filiere / Niveau</th>
                <th>Rejoint le</th>
                <th>Presentation</th>
                <th>Role</th>
                <th>Statut</th>
                <th></th>
              </tr>
            </thead>
            <tbody id="members-tbody">
              ${members.map(m => `
                <tr data-role="${m.role}" data-name="${m.name.toLowerCase()}">
                  <td><input type="checkbox" class="checkbox" /></td>
                  <td>
                    <div class="member-cell">
                      <div class="avatar" style="background: ${myClub.color}; color: var(--white);">${m.avatar}</div>
                      <div class="member-info">
                        <strong>${m.name}</strong>
                        <span>${m.matricule}</span>
                      </div>
                    </div>
                  </td>
                  <td>${m.filiere} · ${m.niveau}</td>
                  <td><span class="text-mono" style="font-size: var(--fs-xs); font-weight: 600;">${m.joined}</span></td>
                  <td>
                    <div class="flex items-center gap-2">
                      <div class="progress" style="width: 80px; height: 6px;">
                        <div class="progress-bar" style="width: ${m.attendance}%; background: var(--orange);"></div>
                      </div>
                      <span class="text-mono" style="font-size: var(--fs-xs); font-weight: 600;">${m.attendance}%</span>
                    </div>
                  </td>
                  <td><span class="badge ${m.role === 'Bureau' || m.role === 'President' ? 'badge-orange' : ''}">${m.role}</span></td>
                  <td>${m.status === 'active' ? '<span class="badge badge-lime">Actif</span>' : '<span class="badge" style="background: var(--orange); color: var(--white);">Inactif</span>'}</td>
                  <td>
                    <button class="btn-icon" onclick="viewMember('${m.id}')">${CLUBHUB.ICONS.eye.replace('<svg ', '<svg width="14" height="14" ')}</button>
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;

    const renderAttendance = () => `
      <div class="grid grid-2" style="gap: var(--s-5);">
        <div class="card" style="text-align: center;">
          <h3 style="font-size: var(--fs-lg); font-weight: 800; margin-bottom: var(--s-2);">Code de présence — ${ClubHub.escapeHtml(apiEvents[0]?.title || 'Dernier événement')}</h3>
          <p class="text-muted" style="margin-bottom: var(--s-4); font-size: var(--fs-sm);">Chaque étudiant inscrit reçoit un code personnel (bouton « Actualiser ») : saisissez matricule + code ci-dessous pour valider sa présence sans téléphone.</p>
          <div id="qr-display" style="display: inline-block; padding: var(--s-6); background: var(--bg-elev-1); border: 4px solid var(--black); border-radius: var(--r-md); box-shadow: 8px 8px 0 var(--orange); min-width: 260px;">
            <div style="font-size: var(--fs-2xl); font-weight: 900; font-family: var(--font-mono); letter-spacing: 0.08em;" id="event-code-value">—</div>
            <div style="font-size: var(--fs-xs); color: var(--text-secondary); margin-top: var(--s-2);">Code de l'événement à communiquer aux étudiants<br/>pour valider leur présence.</div>
          </div>
          <div class="text-mono" style="font-size: 11px; margin-top: var(--s-3); color: var(--text-tertiary); font-weight: 700; letter-spacing: 0.1em;" id="event-code"></div>
          <div class="flex gap-2" style="justify-content: center; margin-top: var(--s-4);">
            <button class="btn btn-primary btn-sm" onclick="refreshQR()">Actualiser</button>
            <button class="btn btn-secondary btn-sm" onclick="copyEventCode()">Copier le code</button>
          </div>
          <div class="grid grid-3" style="margin-top: var(--s-4); text-align: left;">
            <div class="stat-card stat-card-lime" style="text-align: center;">
              <div class="stat-label">Scans</div>
              <div class="stat-value">${window.__attendance ? window.__attendance.presentIds.size : 0}</div>
            </div>
            <div class="stat-card stat-card-orange" style="text-align: center;">
              <div class="stat-label">Inscrits</div>
              <div class="stat-value">${members.length}</div>
            </div>
            <div class="stat-card stat-card-white" style="text-align: center;">
              <div class="stat-label">Taux</div>
              <div class="stat-value">${members.length ? Math.round((window.__attendance ? window.__attendance.presentIds.size : 0) / members.length * 100) : 0}%</div>
            </div>
          </div>
        </div>

        <div class="card">
          <h3 style="font-size: var(--fs-lg); font-weight: 800; margin-bottom: var(--s-2);">Presents en temps reel</h3>
          <p class="text-muted" style="margin-bottom: var(--s-4); font-size: var(--fs-sm);">Mise à jour à chaque validation de présence.</p>
          <div class="attendance-grid" id="presence-list" style="max-height: 480px; overflow-y: auto;">
            ${members.slice(0, 20).map((m, i) => `
              <div class="attendance-card" data-member="${m.matricule}" data-user-id="${m.id}">
                <div class="checkbox ${window.__attendance?.presentIds.has(m.id) ? 'checked' : ''}"></div>
                <div class="avatar" style="width: 32px; height: 32px; font-size: var(--fs-xs); background: ${myClub.color}; color: var(--white);">${m.avatar}</div>
                <div style="flex: 1; min-width: 0;">
                  <div style="font-size: var(--fs-sm); font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${ClubHub.escapeHtml(m.name)}</div>
                  <div class="text-mono" style="font-size: 10px; color: var(--text-tertiary); font-weight: 600;">${m.matricule}${window.__attendance?.presentIds.has(m.id) ? ' · présent (dernier événement)' : ''}</div>
                </div>
              </div>
            `).join('')}
          </div>
          <div class="flex items-center justify-between" style="margin-top: var(--s-5); padding-top: var(--s-4); border-top: 1px solid var(--border-subtle);">
            <div class="text-mono" style="font-size: var(--fs-sm); font-weight: 600;">
              <span style="color: var(--orange);">${window.__attendance ? window.__attendance.presentIds.size : 0}</span>
              <span style="color: var(--text-tertiary);"> / ${members.length} présents</span>
            </div>
            <div class="flex gap-2">
              <button class="btn btn-secondary btn-sm" onclick="markNextPresent()">Marquer le prochain présent</button>
              <button class="btn btn-primary btn-sm" onclick="exportMembersCSV()">Exporter (.csv)</button>
            </div>
          </div>
        </div>
      </div>

      <div class="card" style="margin-top: var(--s-5);">
        <h3 style="font-size: var(--fs-lg); font-weight: 800; margin-bottom: var(--s-2);">Ou saisir un code manuellement</h3>
        <p class="text-muted" style="margin-bottom: var(--s-3); font-size: var(--fs-sm);">Un etudiant n'a pas de telephone ? Il peut saisir le code affiche sur l'ecran du responsable.</p>
        <div class="flex gap-2">
          <input class="input" id="manual-matricule" placeholder="Matricule (ex: MA)" style="max-width: 180px; font-family: var(--font-mono); text-transform: uppercase;" />
          <input class="input" id="manual-code" placeholder="Code personnel XXXX-XXXX" style="flex: 1; font-family: var(--font-mono); text-transform: uppercase;" />
          <button class="btn btn-primary" onclick="validateManualCode()">Valider</button>
        </div>
        <p class="text-muted" style="margin-top: var(--s-2); font-size: var(--fs-xs);">Le code personnel de chaque membre est listé via le bouton « Actualiser » du QR (codes par événement).</p>
      </div>

      <div class="card" style="margin-top: var(--s-5);">
          <h3 style="font-size: var(--fs-lg); font-weight: 800; margin-bottom: var(--s-2);">Import / Export de données</h3>
          <p class="text-muted" style="margin-bottom: var(--s-3); font-size: var(--fs-sm);">Importez des membres ou exportez les données du club.</p>
          <div class="flex gap-2" style="flex-wrap: wrap;">
            <button class="btn btn-orange btn-sm" onclick="document.getElementById('csv-import').click()">↑ Importer CSV</button>
            <input type="file" id="csv-import" accept=".csv,.txt" style="display:none;" onchange="handleCSVImport(event)" />
            <button class="btn btn-secondary btn-sm" onclick="ClubHub.toast('Export CSV lancé','','info')">↓ Exporter CSV</button>
            <button class="btn btn-secondary btn-sm" onclick="ClubHub.toast('Export Excel lancé','','info')">↓ Exporter Excel</button>
          </div>
          <div id="import-status" class="text-mono" style="font-size: var(--fs-sm); margin-top: var(--s-3);"></div>
        </div>

    `;

    const renderExport = () => `
      <div class="grid grid-2" style="gap: var(--s-5);">
        <div class="card">
          <h3 style="font-size: var(--fs-lg); font-weight: 800; margin-bottom: var(--s-4);">Exports standards</h3>
          <p class="text-muted" style="font-size: var(--fs-sm); margin-bottom: var(--s-4);">Téléchargez vos données dans le format de votre choix.</p>
          <div class="flex flex-col gap-2">
            ${['Liste des membres (CSV)', 'Présences (CSV)', "Rapport d'activité (PDF)", 'Agenda (ICS)', 'API JSON'].map((ex, i) => `
              <button class="btn btn-secondary" style="justify-content: space-between;" onclick="handleExport('${ex}')">
                <span class="flex items-center gap-2">${CLUBHUB.ICONS.download.replace('<svg ', '<svg width="16" height="16" ')} ${ex}</span>
                <span class="badge">${members.length}</span>
              </button>
            `).join('')}
          </div>
        </div>

            `;

    const content = {
      overview: renderOverview(),
      members: renderMembers(),
      events: renderEvents(),
      attendance: renderAttendance(),
      comms: renderComms(),
      stats: renderStats(),
      export: renderExport(),
    }[tab] || renderOverview();

    function openEditClubModal() {
      const overlay = document.createElement('div');
      overlay.className = 'modal-overlay open';
      overlay.innerHTML = `
        <div class="modal">
          <div class="modal-header">
            <h3 class="modal-title">Modifier le club</h3>
            <button class="btn-icon" data-close>${ClubHub.icon('x', 16)}</button>
          </div>
          <div class="field" style="margin-bottom: var(--s-3);">
            <label class="label">Description courte</label>
            <input class="input" id="ec-short-desc" value="${myClub.short_desc || ''}" />
          </div>
          <div class="field" style="margin-bottom: var(--s-3);">
            <label class="label">Description longue</label>
            <textarea class="input" id="ec-long-desc" style="min-height:80px;">${myClub.longDescription || myClub.long_desc || ''}</textarea>
          </div>
          <div class="field" style="margin-bottom: var(--s-3);">
            <label class="label">Lieu</label>
            <input class="input" id="ec-location" value="${myClub.location || myClub.room || ''}" />
          </div>
          <div class="field" style="margin-bottom: var(--s-3);">
            <label class="label">Réunion</label>
            <input class="input" id="ec-meeting" value="${myClub.meeting || ''}" />
          </div>
          <div class="field" style="margin-bottom: var(--s-3);">
            <label class="label">Capacité</label>
            <input type="number" class="input" id="ec-capacity" value="${myClub.capacity || 50}" />
          </div>
          <div class="field" style="margin-bottom: var(--s-3);">
            <label class="label">Photo du club</label>
            <input type="file" id="ec-logo" accept="image/*" />
          </div>
          <div id="ec-err" class="text-orange" style="font-size: var(--fs-sm); margin-bottom: var(--s-3); display:none;"></div>
          <div style="display: flex; gap: var(--s-3); justify-content: flex-end;">
            <button class="btn btn-secondary" data-close>Annuler</button>
            <button class="btn btn-orange" id="ec-submit">Sauvegarder</button>
          </div>
        </div>
      `;
      document.body.appendChild(overlay);
      const close = () => overlay.remove();
      overlay.addEventListener('click', e => {
        if (e.target === overlay || e.target.hasAttribute('data-close')) close();
      });
      overlay.querySelector('#ec-submit').addEventListener('click', async () => {
        const errBox = overlay.querySelector('#ec-err');
        errBox.style.display = 'none';
        const updates = {
          short_desc: overlay.querySelector('#ec-short-desc').value.trim(),
          long_desc: overlay.querySelector('#ec-long-desc').value.trim(),
          room: overlay.querySelector('#ec-location').value.trim(),
          meeting: overlay.querySelector('#ec-meeting').value.trim(),
          capacity: parseInt(overlay.querySelector('#ec-capacity').value) || 50,
        };
        const logoFile = overlay.querySelector('#ec-logo').files?.[0];
        try {
          if (logoFile) {
            await ClubHubAPI.upload('club', myClub.id || myClub.slug, logoFile);
          }
          await ClubHubAPI.updateClub(myClub.id || myClub.slug, updates);
          ClubHub.toast('Club mis à jour', '', 'success');
          close();
          setTimeout(() => location.reload(), 700);
        } catch (e) {
          errBox.textContent = e.message;
          errBox.style.display = 'block';
        }
      });
    }

    function openCreateEventModal() {
      const overlay = document.createElement('div');
      overlay.className = 'modal-overlay open';
      const today = new Date().toISOString().split('T')[0];
      overlay.innerHTML = `
        <div class="modal">
          <div class="modal-header">
            <h3 class="modal-title">Nouvel événement</h3>
            <button class="btn-icon" data-close>${ClubHub.icon('x', 16)}</button>
          </div>
          <div class="field" style="margin-bottom: var(--s-3);">
            <label class="label">Titre</label>
            <input class="input" id="evt-title" placeholder="Ex: Atelier Python" />
          </div>
          <div class="grid grid-2" style="gap: var(--s-3); margin-bottom: var(--s-3);">
            <div class="field">
              <label class="label">Type</label>
              <select class="select" id="evt-type">
                <option>Atelier</option>
                <option>Conference</option>
                <option>Debat</option>
                <option>Spectacle</option>
                <option>Action</option>
                <option>Competition</option>
                <option>Tournoi</option>
                <option>Networking</option>
                <option>Culturel</option>
                <option>Entrainement</option>
              </select>
            </div>
            <div class="field">
              <label class="label">Catégorie</label>
              <select class="select" id="evt-category">
                <option value="CI">Club Info</option>
                <option value="CE">Club Event</option>
                <option value="CT">Club Culture</option>
                <option value="CM">Club Musique</option>
                <option value="FB">Foot / Basket</option>
                <option value="LC">Langues & Cultures</option>
              </select>
            </div>
          </div>
          <div class="grid grid-2" style="gap: var(--s-3); margin-bottom: var(--s-3);">
            <div class="field">
              <label class="label">Date</label>
              <input class="input" id="evt-date" type="date" value="${today}" />
            </div>
            <div class="field">
              <label class="label">Heure</label>
              <input class="input" id="evt-time" type="time" value="18:00" />
            </div>
          </div>
          <div class="grid grid-2" style="gap: var(--s-3); margin-bottom: var(--s-3);">
            <div class="field">
              <label class="label">Durée (min)</label>
              <input class="input" id="evt-duration" type="number" value="120" />
            </div>
            <div class="field">
              <label class="label">Lieu</label>
              <input class="input" id="evt-room" placeholder="Salle / FabLab" />
            </div>
          </div>
          <div class="field" style="margin-bottom: var(--s-4);">
            <label class="label">Description</label>
            <textarea class="input" id="evt-desc" placeholder="Description de l'événement..."></textarea>
          </div>
          <div id="evt-err" class="text-orange" style="font-size: var(--fs-sm); margin-bottom: var(--s-3); display:none;"></div>
          <div style="display: flex; gap: var(--s-3); justify-content: flex-end;">
            <button class="btn btn-secondary" data-close>Annuler</button>
            <button class="btn btn-orange" id="evt-submit">Créer l'événement</button>
          </div>
        </div>
      `;
      document.body.appendChild(overlay);
      const close = () => overlay.remove();
      overlay.addEventListener('click', e => {
        if (e.target === overlay || e.target.hasAttribute('data-close')) close();
      });
      overlay.querySelector('#evt-submit').addEventListener('click', async () => {
        const errBox = overlay.querySelector('#evt-err');
        errBox.style.display = 'none';
        const title = overlay.querySelector('#evt-title').value.trim();
        const type = overlay.querySelector('#evt-type').value;
        const category = overlay.querySelector('#evt-category').value;
        const date = overlay.querySelector('#evt-date').value;
        const time = overlay.querySelector('#evt-time').value;
        const duration = parseInt(overlay.querySelector('#evt-duration').value) || 120;
        const room = overlay.querySelector('#evt-room').value.trim();
        const description = overlay.querySelector('#evt-desc').value.trim();
        if (!title || !date || !time) {
          errBox.textContent = 'Titre, date et heure sont requis.';
          errBox.style.display = 'block';
          return;
        }
        try {
          const res = await ClubHubAPI.createEvent({
            club_id: myClub.id || myClub.slug,
            title, type, category, date, time,
            duration_min: duration,
            room: room || null,
            description: description || null,
          });
          if (res.ok) {
            ClubHub.toast('Événement créé', '', 'success');
            close();
            const fresh = await ClubHubAPI.events({ club_id: myClub.id || myClub.slug });
            agendaEvents = fresh.data || [];
            render();
          } else {
            throw new Error(res.error || 'Erreur lors de la création');
          }
        } catch (e) {
          errBox.textContent = e.message;
          errBox.style.display = 'block';
        }
      });
    }


    function openAddMemberModal() {
      const overlay = document.createElement('div');
      overlay.className = 'modal-overlay open';
      overlay.innerHTML = `
        <div class="modal">
          <div class="modal-header">
            <h3 class="modal-title">Ajouter un membre</h3>
            <button class="btn-icon" data-close>${ClubHub.icon('x', 16)}</button>
          </div>
          <p style="color: var(--text-secondary); margin-bottom: var(--s-4); font-size: var(--fs-sm);">L'utilisateur doit déjà avoir un compte Orbit. Saisissez son matricule.</p>
          <div class="field" style="margin-bottom: var(--s-4);">
            <label class="label">Matricule</label>
            <input class="input" id="am-matricule" placeholder="Ex: 2023A0025" style="text-transform: uppercase; font-family: var(--font-mono);" />
          </div>
          <div id="am-err" style="color: var(--red); font-size: var(--fs-sm); margin-bottom: var(--s-3); display:none;"></div>
          <div style="display: flex; gap: var(--s-3); justify-content: flex-end;">
            <button class="btn btn-secondary" data-close>Annuler</button>
            <button class="btn btn-orange" id="am-confirm">Ajouter</button>
          </div>
        </div>`;
      document.body.appendChild(overlay);
      const close = () => overlay.remove();
      overlay.addEventListener('click', e => { if (e.target === overlay || e.target.hasAttribute('data-close')) close(); });
      overlay.querySelector('#am-confirm').addEventListener('click', async () => {
        const errBox = overlay.querySelector('#am-err');
        try {
          await ClubHubAPI.addMember(myClub.id, overlay.querySelector('#am-matricule').value.trim().toUpperCase());
          ClubHub.toast('Membre ajouté', '', 'success');
          close();
          setTimeout(() => location.reload(), 500);
        } catch (e) { errBox.textContent = e.message; errBox.style.display = 'block'; }
      });
      overlay.querySelector('#am-matricule').focus();
    }

    async function deleteEventById(id) {
      ClubHub.confirm('Supprimer l’événement', 'Cette action est définitive.', async () => {
        try {
          await ClubHubAPI.deleteEvent(id);
          ClubHub.toast('Événement supprimé', '', 'success');
          const fresh = await ClubHubAPI.events({ club_id: myClub.id });
          agendaEvents = fresh.data || [];
          render();
        } catch (e) { ClubHub.toast('Erreur', e.message, 'error'); }
      });
    }

    function renderEvents() {
      const clubEvents = agendaEvents || [];
      return `
        <div class="card">
          <div class="flex items-center justify-between" style="flex-wrap: wrap; gap: var(--s-3); margin-bottom: var(--s-4);">
            <strong style="font-size: var(--fs-lg);">Événements du club</strong>
            <button class="btn btn-orange btn-sm" onclick="openCreateEventModal()">+ Nouvel événement</button>
          </div>
          ${clubEvents.length ? `
            <div class="flex flex-col gap-3">
              ${clubEvents.map(e => `
                <div class="flex items-center gap-3" style="padding: var(--s-3); background: var(--bg-elev-1); border: 1px solid var(--border-subtle); border-radius: var(--r-sm);">
                  <div style="font-weight:700;">${e.title}</div>
                  <span class="text-muted" style="margin-left:auto; font-size:var(--fs-xs);">${e.date} · ${e.time}</span>
                  <span class="badge badge-orange">${e.type}</span>
                  <span class="text-mono" style="font-size:var(--fs-xs);">${e.registered || 0}/${e.capacity || '?'} inscrits</span>
                  <button class="btn btn-secondary btn-sm" onclick="deleteEventById(${e.id})">Supprimer</button>
                </div>
              `).join('')}
            </div>
          ` : '<p class="text-muted">Aucun événement pour le moment.</p>'}
        </div>
      `;
    }

    function renderComms() {
      return `
        <div class="card" style="margin-bottom: var(--s-4);">
          <h3 style="font-size: var(--fs-lg); font-weight: 800; margin-bottom: var(--s-4);">Envoyer un message</h3>
          <div class="field" style="margin-bottom: var(--s-3);">
            <label class="label">Destinataires</label>
            <select class="select" id="comm-audience" style="width:100%;">
              <option value="all">Tous les membres</option>
              <option value="bureau">Bureau uniquement</option>
            </select>
          </div>
          <div class="field" style="margin-bottom: var(--s-3);">
            <label class="label">Sujet</label>
            <input class="input" id="comm-subject" placeholder="Objet du message" />
          </div>
          <div class="field" style="margin-bottom: var(--s-4);">
            <label class="label">Message</label>
            <textarea class="input" id="comm-body" style="min-height:120px;" placeholder="Votre message..."></textarea>
          </div>
          <button class="btn btn-orange" onclick="sendComm()">Envoyer</button>
        </div>
        <div class="card">
          <h3 style="font-size: var(--fs-lg); font-weight: 800; margin-bottom: var(--s-4);">Historique</h3>
          <div class="flex flex-col gap-3" id="comm-history"><p class="text-muted" id="comm-history-empty">Aucun message envoyé pour le moment.</p></div>
        </div>
      `;
    }

    async function sendComm() {
      const subject = document.getElementById('comm-subject')?.value?.trim() || '';
      const body = document.getElementById('comm-body')?.value?.trim() || '';
      if (!subject || !body) {
        ClubHub.toast('Veuillez remplir tous les champs', '', 'warning');
        return;
      }
      try {
        const res = await ClubHubAPI.broadcastNotification({
          club_id: myClub.id,
          title: subject,
          message: body,
          audience: document.getElementById('comm-audience')?.value || 'all',
        });
        ClubHub.toast('Message envoyé', `${res.data?.recipients ?? 0} destinataire(s)`, 'success');
        document.getElementById('comm-history-empty')?.remove();
        const hist = document.getElementById('comm-history');
        if (hist) {
          const item = document.createElement('div');
          item.className = 'activity-item';
          item.innerHTML = `<div class="activity-dot" style="background: var(--lime);"></div><div class="activity-text"></div>`;
          const txt = item.querySelector('.activity-text');
          txt.textContent = subject;
          const time = document.createElement('div');
          time.className = 'activity-time';
          time.textContent = 'À l’instant · ' + (res.data?.recipients ?? 0) + ' destinataire(s)';
          txt.appendChild(time);
          hist.prepend(item);
        }
        document.getElementById('comm-subject').value = '';
        document.getElementById('comm-body').value = '';
      } catch (e) { ClubHub.toast('Erreur', e.message, 'error'); }
    }

    function renderStats() {
      return `
        <div class="stats-grid" style="grid-template-columns: 1fr 1fr; margin-bottom: var(--s-5);">
          <div class="stat-card stat-card-orange">
            <div><div class="stat-label">Membres actifs</div></div>
            <div class="stat-value">${activeMembers}</div>
          </div>
          <div class="stat-card stat-card-lime">
            <div><div class="stat-label">Événements</div></div>
            <div class="stat-value">${apiEvents.length}</div>
          </div>
          <div class="stat-card stat-card-white">
            <div><div class="stat-label">Présence moyenne</div></div>
            <div class="stat-value">${avgPresence ?? '—'}<span style="font-size: var(--fs-md); color: var(--text-tertiary);">%</span></div>
          </div>
          <div class="stat-card stat-card-white">
            <div><div class="stat-label">Événements à venir</div></div>
            <div class="stat-value">${upcomingList.length}</div>
          </div>
        </div>
        <div class="card" style="margin-bottom: var(--s-5);">
          <h3 style="font-size: var(--fs-base); font-weight: 800; margin-bottom: var(--s-4);">Événements sur 6 mois</h3>
          <div class="chart-bars">
            ${monthSeries.map((m, i) => `
              <div class="chart-bar-wrap">
                <div class="chart-bar ${i % 2 === 0 ? 'orange' : ''}" style="height: ${Math.round(m.n / monthMax * 100)}%;" title="${m.n}"></div>
                <div class="chart-bar-label">${m.label}</div>
              </div>
            `).join('')}
          </div>
        </div>
        <div class="card">
          <h3 style="font-size: var(--fs-base); font-weight: 800; margin-bottom: var(--s-4);">Répartition par filière</h3>
          <div class="flex flex-col gap-3" style="margin-top: var(--s-4);">
            ${[
              { label: 'Informatique', val: 92, color: 'var(--orange)' },
              { label: 'STAPS', val: 88, color: 'var(--lime)' },
              { label: 'Droit', val: 76, color: 'var(--mauve)' },
              { label: 'Lettres', val: 71, color: 'var(--blue)' },
              { label: 'Biologie', val: 68, color: 'var(--orange)' },
            ].map(f => `
              <div>
                <div class="flex justify-between" style="margin-bottom: 4px;">
                  <span style="font-size: var(--fs-sm); font-weight: 600;">${f.label}</span>
                  <span class="text-mono" style="font-size: var(--fs-sm); font-weight: 700;">${f.val}%</span>
                </div>
                <div class="progress"><div class="progress-bar" style="width: ${f.val}%; background: ${f.color};"></div></div>
              </div>
            `).join('')}
          </div>
        </div>
      `;
    }

ClubHub.renderShell({
      active: tab,
      role: 'manager',
      content,
      pageTitle: pageTitleMap[tab] || 'Espace responsable',
    });

    function togglePresence(card) {
      const cb = card.querySelector('.checkbox');
      cb.classList.toggle('checked');
    }


    async function refreshQR() {
      const att = window.__attendance;
      if (!att) { ClubHub.toast('Aucun événement', 'Créez d\'abord un événement.', 'warning'); return; }
      try {
        const res = await ClubHubAPI.eventCodes(att.eventId);
        const el = document.getElementById('event-code');
        if (el) el.textContent = 'CODE ÉVÉNEMENT : ORBIT-' + (res.data?.event_code || '—');
        const val = document.getElementById('event-code-value');
        if (val) val.textContent = 'ORBIT-' + (res.data?.event_code || '—');
        ClubHub.toast('Codes actualisés', (res.data?.codes || []).length + ' membre(s) inscrit(s)', 'success');
      } catch (e) { ClubHub.toast('Erreur', e.message, 'error'); }
    }

    function copyEventCode() {
      const code = document.getElementById('event-code-value')?.textContent?.trim();
      if (!code || code === '—') { ClubHub.toast('Aucun code', 'Cliquez d’abord sur Actualiser.', 'warning'); return; }
      navigator.clipboard?.writeText(code).then(() => ClubHub.toast('Code copié', code, 'success'));
    }


    async function validateManualCode() {
      const att = window.__attendance;
      if (!att) { ClubHub.toast('Aucun événement', 'Créez d\'abord un événement.', 'warning'); return; }
      const matricule = document.getElementById('manual-matricule')?.value?.trim().toUpperCase() || '';
      const code = document.getElementById('manual-code')?.value?.trim() || '';
      if (!matricule || !code) { ClubHub.toast('Matricule et code requis', '', 'warning'); return; }
      try {
        await ClubHubAPI.markPresenceByCode({ event_id: att.eventId, matricule, code });
        att.presentIds.add(Number(document.querySelector(`[data-member="${matricule}"]`)?.dataset.userId));
        const card = document.querySelector(`[data-member="${matricule}"] .checkbox`);
        if (card) card.classList.add('checked');
        ClubHub.toast('Présence validée', matricule, 'success');
      } catch (e) { ClubHub.toast('Erreur', e.message, 'error'); }
    }

    async function markNextPresent() {
      const att = window.__attendance;
      if (!att) { ClubHub.toast('Aucun événement', 'Créez d\'abord un événement pour enregistrer des présences.', 'warning'); return; }
      const list = document.querySelectorAll('.attendance-card');
      for (const card of list) {
        const cb = card.querySelector('.checkbox');
        if (!cb.classList.contains('checked')) {
          try {
            await ClubHubAPI.markPresence({ event_id: att.eventId, user_id: Number(card.dataset.userId), status: 'present', method: 'qr' });
            cb.classList.add('checked');
            att.presentIds.add(Number(card.dataset.userId));
            const name = card.querySelector('div[style*="font-weight: 600"]')?.textContent || 'membre';
            ClubHub.toast('Scan valide', 'Presence enregistree pour ' + name, 'success');
          } catch (e) { ClubHub.toast('Erreur', e.message, 'error'); }
          break;
        }
      }
    }

    async function handleCSVImport(event) {
      const file = event.target.files[0];
      if (!file) return;
      const status = document.getElementById('import-status');
      if (status) status.textContent = 'Import en cours...';
      try {
        const formData = new FormData();
        formData.append('file', file);
        formData.append('type', 'users');
        const res = await ClubHubAPI.importCSV('users', file);
        if (res.ok) {
          if (status) status.textContent = `Import reussi: ${res.data?.imported || 0} utilisateurs importes`;
          ClubHub.toast('Import reussi', `${res.data?.imported || 0} utilisateurs importes`, 'success');
        } else {
          throw new Error(res.error || 'Erreur d\'import');
        }
      } catch (e) {
        if (status) status.textContent = 'Erreur: ' + e.message;
        ClubHub.toast('Erreur', e.message, 'error');
      }
    }

    function filterMembers() {
      const search = document.getElementById('member-search');
      const roleSel = document.getElementById('member-role');
      if (!search || !roleSel) return;
      const q = search.value.toLowerCase();
      const role = roleSel.value;
      document.querySelectorAll('#members-tbody tr').forEach(row => {
        const name = row.dataset.name || '';
        const rowRole = row.dataset.role || '';
        const matchSearch = !q || name.includes(q);
        const matchRole = role === 'all' || rowRole === role;
        row.style.display = (matchSearch && matchRole) ? '' : 'none';
      });
    }

    function exportMembersCSV() {
      const rows = document.querySelectorAll('#members-tbody tr');
      let csv = 'Nom,Matricule,Filiere,Niveau,Role,Statut,Presentation\n';
      rows.forEach(row => {
        const name = row.querySelector('.member-info strong')?.textContent || '';
        const matricule = row.querySelector('.member-info span')?.textContent || '';
        const filiere = row.children[2]?.textContent || '';
        const role = row.querySelector('.badge')?.textContent || '';
        const status = row.querySelector('.badge-lime') ? 'Actif' : 'Inactif';
        const presence = row.querySelector('.progress-bar')?.style.width || '0%';
        csv += `"${name}","${matricule}","${filiere}","${role}","${status}","${presence}"\n`;
      });
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'membres-' + (myClub.name || 'club') + '.csv';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      ClubHub.toast('CSV exporte', '', 'success');
    }

    async function handleExport(type) {
      if (type.includes('membres')) {
        exportMembersCSV();
      } else if (type.includes('Présences')) {
        const evId = window.__attendance?.eventId;
        if (!evId) { ClubHub.toast('Aucun événement', 'Créez d’abord un événement pour exporter ses présences.', 'warning'); return; }
        ClubHubAPI.exportCsv('presences', 'event_id=' + evId);
      } else if (type.includes('PDF')) {
        ClubHubAPI.exportCsv('club', 'id=' + myClub.id);
      } else if (type.includes('ICS')) {
        ClubHubAPI.exportIcs();
      } else if (type.includes('JSON')) {
        try {
          const res = await ClubHubAPI.stats();
          const blob = new Blob([JSON.stringify(res.data, null, 2)], { type: 'application/json' });
          const a = document.createElement('a');
          a.href = URL.createObjectURL(blob);
          a.download = 'orbit-stats.json';
          a.click();
          URL.revokeObjectURL(a.href);
          ClubHub.toast('Export JSON lancé', '', 'success');
        } catch (e) { ClubHub.toast('Erreur', e.message, 'error'); }
      }
    }

  })();
