/* Orbit - page admin.html (extrait du HTML pour maintenance) */
    (async function () {
      window.addEventListener('load', () => ClubHub.hideLoader());

      const user = ClubHub.Auth.require('admin');
      if (!user) throw new Error('Unauthorized');

      const params = new URLSearchParams(window.location.search);
      const tab = params.get('tab') || 'overview';

      let apiStats = null;
      let apiClubs = [];
      let apiAudit = [];
      let apiUsers = [];

      try {
        const [statsRes, clubsRes, auditRes, usersRes] = await Promise.all([
          ClubHubAPI.stats(),
          ClubHubAPI.clubs(),
          ClubHubAPI.audit(),
          ClubHubAPI.users({ per_page: 100 }).catch(() => ({ data: [] })),
        ]);
        apiUsers = usersRes.data || [];
        apiStats = statsRes.data || statsRes;
        apiClubs = clubsRes.data || clubsRes;
        apiAudit = auditRes.data || auditRes;
      } catch (e) {
        apiClubs = [];
      }

      const pageTitleMap = {
        overview: 'Pilotage de la plateforme',
        clubs: 'Tous les clubs',
        users: 'Utilisateurs',
        stats: 'Statistiques',
        audit: 'Journal d\'audit',
      };


    // Serie des 12 derniers mois a partir de /api/stats (inscriptions_by_month)
    const monthlySeries = (() => {
      const byKey = {};
      (apiStats?.inscriptions_by_month || []).forEach(r => { byKey[r.mois] = Number(r.n); });
      const out = [];
      const now = new Date();
      for (let i = 11; i >= 0; i--) {
        const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
        const key = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
        out.push({ key, label: 'JFMAMJJASOND'[d.getMonth()], n: byKey[key] || 0 });
      }
      return out;
    })();
    const monthlyMax = Math.max(1, ...monthlySeries.map(m => m.n));

    const renderOverview = () => `
      <div class="stats-grid">
        <div class="stat-card stat-card-orange">
          <div>
            <div class="stat-label">Clubs actifs</div>
          </div>
          <div class="stat-value">${apiStats?.clubs_total ?? '—'}</div>
        </div>
        <div class="stat-card stat-card-lime">
          <div>
            <div class="stat-label">Étudiants inscrits</div>
          </div>
          <div class="stat-value">${apiStats?.users_total ?? '—'}</div>
        </div>
        <div class="stat-card stat-card-white">
          <div>
            <div class="stat-label">Événements</div>
          </div>
          <div class="stat-value">${apiStats?.events_total ?? '—'}</div>
        </div>
      </div>

      <div class="grid" style="grid-template-columns: 2fr 1fr; gap: var(--s-5); margin-bottom: var(--s-5);">
        <div class="chart-card">
          <div class="chart-header">
            <h3 class="chart-title">Activité de la plateforme (12 mois)</h3>
            <div class="flex gap-2">
              <span class="badge badge-orange" style="font-size: 10px;">● Inscriptions</span>
              <span class="badge" style="background: var(--mauve); font-size: 10px;">● Présences</span>
            </div>
          </div>
          <div class="chart-bars">
            ${monthlySeries.map(m => `
              <div class="chart-bar-wrap">
                <div class="chart-bar orange" style="height: ${Math.round(m.n / monthlyMax * 100)}%;" title="${m.key} : ${m.n}"></div>
                <div class="chart-bar-label">${m.label}</div>
              </div>
            `).join('')}
          </div>
        </div>

        <div class="card">
          <h3 style="font-size: var(--fs-base); font-weight: 800; margin-bottom: var(--s-4);">Top 5 clubs</h3>
          ${(apiStats?.top_clubs || []).map((club, i) => {
            const clubName = club.name || club.slug || '';
            const clubColor = club.color || '#ff4502';
            const memberCount = club.members_count || club.members || 0;
            const eventCount = club.events_count || club.events || 0;
            return `
            <div class="flex items-center gap-3" style="padding: var(--s-3) 0; border-bottom: 1px solid var(--border-subtle);">
              <div class="text-mono" style="width: 24px; color: var(--text-tertiary); font-weight: 800;">#${i + 1}</div>
              <div class="avatar" style="background: ${clubColor}; color: var(--white);">${clubName.substring(0, 2).toUpperCase()}</div>
              <div style="flex: 1; min-width: 0;">
                <div style="font-size: var(--fs-sm); font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${ClubHub.escapeHtml(clubName)}</div>
                <div class="text-mono" style="font-size: 10px; color: var(--text-tertiary); font-weight: 600;">${eventCount} événements</div>
              </div>
              <strong class="text-mono" style="font-size: var(--fs-sm); color: var(--orange); font-weight: 800;">${memberCount}</strong>
            </div>
          `;
          }).join('')}
        </div>
      </div>

      <div class="card">
        <h3 style="font-size: var(--fs-base); font-weight: 800; margin-bottom: var(--s-4);">Journal d'audit</h3>
        <div class="table-wrap" style="border: none;">
          <table class="table">
            <thead>
              <tr>
                <th>Horodatage</th>
                <th>Utilisateur</th>
                <th>Action</th>
                <th>Cible</th>
                <th>IP</th>
              </tr>
            </thead>
            <tbody>
              ${(apiAudit.length ? apiAudit.slice(0, 5) : [
                { created_at: '2026-07-26 14:23:12', user_name: 'Sarah ANDRIANARIVO', action: 'CREATE', target_type: 'event', target_id: 5, ip: '10.42.1.42' },
                { created_at: '2026-07-26 13:10:55', user_name: 'Mika ANDRIAMATOA', action: 'JOIN_CLUB', target_type: 'club', target_id: 5, ip: '10.42.1.15' },
                { created_at: '2026-07-26 11:45:01', user_name: 'Hery RAKOTONIAINA', action: 'LOGIN', target_type: 'user', target_id: 3, ip: '10.42.1.1' },
              ]).map(row => `
                <tr><td class="text-mono" style="font-size: var(--fs-xs); font-weight: 600;">${row.created_at ? row.created_at.replace('T', ' ').substring(0, 19) : '-'}</td><td>${row.user_name || row.user?.name || '-'}</td><td><span class="badge ${['DELETE','UPDATE'].includes(row.action) ? 'badge-orange' : ['CREATE','LOGIN'].includes(row.action) ? 'badge-lime' : 'badge-dark'}">${row.action}</span></td><td>${row.target_type || ''}${row.target_id ? ' #' + row.target_id : ''}</td><td class="text-mono" style="font-size: var(--fs-xs);">${row.ip || '-'}</td></tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;

    const renderClubs = () => `
      <div class="card">
        <div class="flex items-center justify-between" style="flex-wrap: wrap; gap: var(--s-3); margin-bottom: var(--s-4);">
          <div>
            <strong style="font-size: var(--fs-lg);">Gestion des clubs</strong>
            <span class="text-muted" style="font-size: var(--fs-sm);"> ${apiClubs.length} clubs · ${apiClubs.reduce((a, c) => a + (c.members_count || c.members || 0), 0)} membres</span>
          </div>
          <div class="flex gap-2">
            <button class="btn btn-secondary btn-sm" onclick="bulkArchiveClubs()">🗑 Archiver la sélection</button>
            <button class="btn btn-orange btn-sm" onclick="openCreateClubModal()">+ Créer un club</button>
          </div>
        </div>
        <div class="table-wrap">
          <table class="table">
            <thead>
              <tr>
                <th><input type="checkbox" class="checkbox" id="clubs-select-all" onchange="toggleAllClubs(this)" /></th>
                <th>Club</th>
                <th>Domaine</th>
                <th>Responsable</th>
                <th>Membres</th>
                <th>Événements</th>
                <th>Statut</th>
                <th></th>
              </tr>
            </thead>
            <tbody id="clubs-tbody">
              ${apiClubs.map(club => {
                const domainLabel = CLUBHUB.CLUB_CATEGORIES.find(c => c.id === club.category || c.id === club.domain)?.label || club.category || club.domain || '';
                const memberCount = club.members_count || club.members || 0;
                const eventCount = club.events_count || club.events || 0;
                const statusBadge = club.status === 'active' ? 'badge-lime' : club.status === 'incubation' ? 'badge-orange' : 'badge';
                const statusLabel = club.status === 'active' ? 'Actif' : club.status === 'incubation' ? 'Incubation' : 'Archivé';
                return `
                <tr data-club-id="${club.id}">
                  <td><input type="checkbox" class="checkbox club-checkbox" value="${club.id}" /></td>
                  <td>
                    <div class="member-cell">
                      <div class="avatar" style="background: ${club.color}; color: var(--white);">${(club.name || '').substring(0, 2).toUpperCase()}</div>
                      <div class="member-info">
                        <strong>${ClubHub.escapeHtml(club.name)}</strong>
                        <span>Depuis ${new Date(club.created_at).getFullYear()}</span>
                      </div>
                    </div>
                  </td>
                  <td>${ClubHub.escapeHtml(domainLabel)}</td>
                  <td>${club.president || '-'}</td>
                  <td><strong>${memberCount}</strong></td>
                  <td>${eventCount}</td>
                  <td><span class="badge ${statusBadge}">${statusLabel}</span></td>
                  <td><a href="club.html?id=${club.slug || club.id}" class="btn-icon">${CLUBHUB.ICONS.eye.replace('<svg ', '<svg width="14" height="14" ')}</a></td>
                </tr>
              `;
              }).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;

    const renderUsers = () => `
      <div class="stats-grid" style="grid-template-columns: 1fr 1fr; margin-bottom: var(--s-5);">
        <div class="stat-card stat-card-orange">
          <div>
            <div class="stat-label">Étudiants</div>
          </div>
          <div class="stat-value">${apiStats?.users_total ?? '—'}</div>
        </div>
        <div class="stat-card stat-card-lime">
          <div>
            <div class="stat-label">Responsables</div>
          </div>
          <div class="stat-value">${apiUsers.filter(u => u.role === 'manager').length}</div>
        </div>
      </div>

      <div class="card">
        <div class="flex items-center justify-between" style="flex-wrap: wrap; gap: var(--s-3); margin-bottom: var(--s-4);">
          <div style="display: flex; align-items: center; gap: var(--s-3); flex: 1; min-width: 240px;">
            <strong style="font-size: var(--fs-lg);">Tous les utilisateurs</strong>
            <input class="input" id="users-search" placeholder="Rechercher par nom, matricule, email..." style="max-width: 320px;" oninput="filterUsersTable()" />
          </div>
          <div class="flex gap-2">
            <button class="btn btn-orange btn-sm" onclick="document.getElementById('admin-csv-import').click()">↑ Importer CSV</button>
            <input type="file" id="admin-csv-import" accept=".csv,.txt" style="display:none;" onchange="handleAdminCSVImport(event)" />
            <button class="btn btn-secondary btn-sm" onclick="exportUsersCSV()">↓ Exporter</button>
          </div>
        </div>
        <div class="table-wrap">
          <table class="table">
            <thead><tr><th>Utilisateur</th><th>Email</th><th>Rôle</th><th>Filière</th><th>Dernière connexion</th><th>Statut</th><th>Actions</th></tr></thead>
            <tbody id="users-tbody">
              ${apiUsers.map(u => `
                <tr data-search="${ClubHub.escapeHtml(((u.name || '') + ' ' + (u.matricule || '') + ' ' + (u.email || '')).toLowerCase())}">
                  <td>
                    <div class="member-cell">
                      <div class="avatar avatar-orange">${u.avatar || u.matricule?.substring(0,2).toUpperCase() || '?'}</div>
                      <div class="member-info"><strong>${ClubHub.escapeHtml(u.name)}</strong><span>${u.matricule}</span></div>
                    </div>
                  </td>
                  <td class="text-mono" style="font-size: var(--fs-xs);">${u.email || '-'}</td>
                  <td><span class="badge ${u.role === 'admin' ? 'badge-dark' : u.role === 'manager' ? 'badge-orange' : ''}">${u.role === 'student' ? 'Étudiant' : u.role === 'manager' ? 'Responsable' : 'Admin'}</span></td>
                  <td>${u.filiere || '-'}${u.niveau && u.niveau !== '-' ? ' · ' + u.niveau : ''}</td>
                  <td class="text-mono" style="font-size: var(--fs-xs);">${u.last_login_at ? new Date(u.last_login_at).toLocaleDateString('fr-FR') : '-'}</td>
                  <td><span class="badge ${u.is_active ? 'badge-lime' : ''}">${u.is_active ? 'Actif' : 'Inactif'}</span></td>
                  <td>
                    <button class="btn btn-secondary btn-sm" onclick="toggleUserActive(${u.id}, ${u.is_active ? 0 : 1})">${u.is_active ? 'Désactiver' : 'Réactiver'}</button>
                    <button class="btn btn-secondary btn-sm" onclick="resetUserPassword(${u.id})">Réinitialiser mdp</button>
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;

    const renderStats = () => `
      <div class="grid grid-2" style="gap: var(--s-5);">
        <div class="chart-card">
          <h3 class="chart-title" style="margin-bottom: var(--s-4);">Inscriptions (12 derniers mois)</h3>
          <div class="chart-bars">
            ${monthlySeries.map(m => `
              <div class="chart-bar-wrap">
                <div class="chart-bar orange" style="height: ${Math.round(m.n / monthlyMax * 100)}%;" title="${m.key} : ${m.n}"></div>
                <div class="chart-bar-label">${m.label}</div>
              </div>
            `).join('')}
          </div>
        </div>
        <div class="chart-card">
          <h3 class="chart-title" style="margin-bottom: var(--s-4);">Utilisateurs par filière</h3>
          <div class="flex flex-col gap-3" style="margin-top: var(--s-4);">
            ${(apiStats?.by_filiere || []).map((f, i) => {
              const total = (apiStats?.by_filiere || []).reduce((a, x) => a + Number(x.n), 0) || 1;
              const pct = Math.round(Number(f.n) / total * 100);
              const colors = ['var(--orange)', 'var(--lime)', 'var(--mauve)', 'var(--blue)', 'var(--orange)'];
              return `
              <div>
                <div class="flex justify-between" style="margin-bottom: 4px;">
                  <span style="font-size: var(--fs-sm); font-weight: 600;">${ClubHub.escapeHtml(f.filiere)}</span>
                  <span class="text-mono" style="font-size: var(--fs-sm); font-weight: 700;">${f.n} (${pct}%)</span>
                </div>
                <div class="progress"><div class="progress-bar" style="width: ${pct}%; background: ${colors[i % colors.length]};"></div></div>
              </div>`;
            }).join('')}
          </div>
        </div>
      </div>
    `;

    const renderAudit = () => {
      const logs = apiAudit;
      return `
        <div class="card" id="audit-card">
          <div class="flex items-center justify-between" style="flex-wrap: wrap; gap: var(--s-3); margin-bottom: var(--s-4);">
            <div>
              <h3 style="font-size: var(--fs-lg); font-weight: 800;">Journal d'audit</h3>
              <p class="text-muted" style="font-size: var(--fs-sm);">Toutes les actions sensibles sont loggees de maniere immutable. Conforme RGPD.</p>
            </div>
            <div class="flex gap-2" id="audit-filters">
              <select class="select" id="audit-action-filter" style="max-width: 160px;">
                <option value="">Toutes actions</option>
                <option>LOGIN</option>
                <option>CREATE</option>
                <option>UPDATE</option>
                <option>DELETE</option>
                <option>JOIN_CLUB</option>
                <option>PRESENCE</option>
              </select>
              <input class="input" id="audit-search" placeholder="Rechercher utilisateur..." style="max-width: 240px;" />
              <button class="btn btn-primary btn-sm" id="audit-filter-btn">Filtrer</button>
              <button class="btn btn-secondary btn-sm" id="audit-export-btn">Exporter .csv</button>
            </div>
          </div>
          <table class="cdc-table" style="width: 100%; border-collapse: collapse; font-size: 13px;">
            <thead>
              <tr style="background: var(--black); color: var(--white);">
                <th style="padding: 10px 12px; text-align: left;">Horodatage</th>
                <th style="padding: 10px 12px; text-align: left;">Utilisateur</th>
                <th style="padding: 10px 12px; text-align: left;">Action</th>
                <th style="padding: 10px 12px; text-align: left;">Cible</th>
                <th style="padding: 10px 12px; text-align: left;">IP</th>
                <th style="padding: 10px 12px; text-align: left;">Details</th>
              </tr>
            </thead>
            <tbody id="audit-tbody">
              ${logs.map(l => `
                <tr style="border-bottom: 1px solid var(--border-subtle);">
                  <td style="padding: 10px 12px; font-family: var(--font-mono); font-size: 12px;">${l.created_at ? l.created_at.replace('T', ' ').substring(0, 19) : '-'}</td>
                  <td style="padding: 10px 12px;"><strong>${l.user_name || '-'}</strong><br/><span style="font-family: var(--font-mono); font-size: 11px; color: var(--text-tertiary);">${l.user_matricule || '-'}</span></td>
                  <td style="padding: 10px 12px;"><span class="badge ${l.action === 'DELETE' ? 'badge-orange' : l.action === 'CREATE' || l.action === 'LOGIN' ? 'badge-lime' : 'badge-dark'}">${l.action}</span></td>
                  <td style="padding: 10px 12px; font-size: 12px;">${l.target_type || ''}${l.target_id ? ' #' + l.target_id : ''}</td>
                  <td style="padding: 10px 12px; font-family: var(--font-mono); font-size: 11px;">${l.ip || '-'}</td>
                  <td style="padding: 10px 12px; font-size: 12px; color: var(--text-secondary);">${l.metadata ? JSON.stringify(l.metadata) : '—'}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
          <div class="flex items-center justify-between" style="margin-top: var(--s-4); padding-top: var(--s-3); border-top: 1px solid var(--border-subtle); font-size: 12px; color: var(--text-tertiary);">
            <div id="audit-info">Affichage 1-${logs.length} sur ${logs.length} logs</div>
            <div class="flex gap-2">
              <button class="btn btn-secondary btn-sm" id="audit-prev">Precedent</button>
              <button class="btn btn-secondary btn-sm" id="audit-next">Suivant</button>
            </div>
          </div>
        </div>
      `;
    };

    const content = {
      overview: renderOverview(),
      clubs: renderClubs(),
      users: renderUsers(),
      stats: renderStats(),
      audit: renderAudit(),
    }[tab] || renderOverview();

    ClubHub.renderShell({
      active: tab,
      role: 'admin',
      content,
      pageTitle: pageTitleMap[tab] || 'Administration',
    });

    if (tab === 'audit') {
      const allLogs = [...apiAudit];

      const tbody = document.getElementById('audit-tbody');
      const info = document.getElementById('audit-info');
      const actionFilter = document.getElementById('audit-action-filter');
      const searchInput = document.getElementById('audit-search');
      const filterBtn = document.getElementById('audit-filter-btn');
      const exportBtn = document.getElementById('audit-export-btn');
      const prevBtn = document.getElementById('audit-prev');
      const nextBtn = document.getElementById('audit-next');

      let auditPage = 1;
      const auditPerPage = 5;
      let filteredLogs = [...allLogs];

      const renderAuditRows = (logs) => {
        if (!tbody) return;
        tbody.innerHTML = logs.map(l => `
          <tr style="border-bottom: 1px solid var(--border-subtle);">
            <td style="padding: 10px 12px; font-family: var(--font-mono); font-size: 12px;">${l.created_at ? l.created_at.replace('T', ' ').substring(0, 19) : '-'}</td>
            <td style="padding: 10px 12px;"><strong>${l.user_name || '-'}</strong><br/><span style="font-family: var(--font-mono); font-size: 11px; color: var(--text-tertiary);">${l.user_matricule || '-'}</span></td>
            <td style="padding: 10px 12px;"><span class="badge ${l.action === 'DELETE' ? 'badge-orange' : l.action === 'CREATE' || l.action === 'LOGIN' ? 'badge-lime' : 'badge-dark'}">${l.action}</span></td>
            <td style="padding: 10px 12px; font-size: 12px;">${l.target_type || ''}${l.target_id ? ' #' + l.target_id : ''}</td>
            <td style="padding: 10px 12px; font-family: var(--font-mono); font-size: 11px;">${l.ip || '-'}</td>
            <td style="padding: 10px 12px; font-size: 12px; color: var(--text-secondary);">${l.metadata ? JSON.stringify(l.metadata) : '—'}</td>
          </tr>
        `).join('');
      };

      const applyAuditFilters = () => {
        const action = actionFilter ? actionFilter.value : '';
        const search = searchInput ? searchInput.value.trim().toLowerCase() : '';
        filteredLogs = allLogs.filter(l => {
          const matchAction = !action || l.action === action;
          const matchSearch = !search || (l.user_name && l.user_name.toLowerCase().includes(search)) || (l.user_matricule && l.user_matricule.toLowerCase().includes(search));
          return matchAction && matchSearch;
        });
        auditPage = 1;
        const start = 0;
        const end = auditPerPage;
        renderAuditRows(filteredLogs.slice(start, end));
        if (info) info.textContent = `Affichage 1-${Math.min(end, filteredLogs.length)} sur ${filteredLogs.length} logs`;
      };

      if (filterBtn) filterBtn.addEventListener('click', applyAuditFilters);
      if (searchInput) searchInput.addEventListener('keyup', e => { if (e.key === 'Enter') applyAuditFilters(); });

      if (exportBtn) {
        exportBtn.addEventListener('click', () => {
          const header = 'Horodatage,Utilisateur,Action,Cible,IP,Details\n';
          const rows = filteredLogs.map(l => `${l.created_at || ''},"${l.user_name || ''}","${l.action || ''}","${l.target_type || ''}${l.target_id ? ' #' + l.target_id : ''}","${l.ip || ''}","${l.metadata ? JSON.stringify(l.metadata) : ''}"`);
          const csv = header + rows.join('\n');
          const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = 'audit.csv';
          a.click();
          URL.revokeObjectURL(url);
          ClubHub.toast('Export CSV', 'Telechargement lance', 'success');
        });
      }

      if (prevBtn) {
        prevBtn.addEventListener('click', () => {
          if (auditPage > 1) {
            auditPage--;
            const start = (auditPage - 1) * auditPerPage;
            const end = start + auditPerPage;
            renderAuditRows(filteredLogs.slice(start, end));
            if (info) info.textContent = `Affichage ${start + 1}-${Math.min(end, filteredLogs.length)} sur ${filteredLogs.length} logs`;
          }
        });
      }

      if (nextBtn) {
        nextBtn.addEventListener('click', () => {
          const maxPage = Math.ceil(filteredLogs.length / auditPerPage);
          if (auditPage < maxPage) {
            auditPage++;
            const start = (auditPage - 1) * auditPerPage;
            const end = start + auditPerPage;
            renderAuditRows(filteredLogs.slice(start, end));
            if (info) info.textContent = `Affichage ${start + 1}-${Math.min(end, filteredLogs.length)} sur ${filteredLogs.length} logs`;
          }
        });
      }
    }

    function openCreateClubModal() {
      const overlay = document.createElement('div');
      overlay.className = 'modal-overlay open';
      overlay.innerHTML = `
        <div class="modal">
          <div class="modal-header">
            <h3 class="modal-title">Créer un club</h3>
            <button class="btn-icon" data-close>${ClubHub.icon('x', 16)}</button>
          </div>
          <div class="field" style="margin-bottom: var(--s-3);">
            <label class="label">Nom du club</label>
            <input class="input" id="cc-name" placeholder="Ex: Club Astronomie" />
          </div>
          <div class="field" style="margin-bottom: var(--s-3);">
            <label class="label">Catégorie</label>
            <select class="select" id="cc-category">
              ${CLUBHUB.CLUB_CATEGORIES.map(c => `<option value="${c.id}">${c.label}</option>`).join('')}
            </select>
          </div>
          <div class="field" style="margin-bottom: var(--s-3);">
            <label class="label">Description courte</label>
            <input class="input" id="cc-desc" placeholder="Une phrase de présentation" />
          </div>
          <div class="field" style="margin-bottom: var(--s-5);">
            <label class="label">Responsable</label>
            <input class="input" id="cc-president" placeholder="Nom du responsable" />
          </div>
          <div id="cc-err" class="text-orange" style="font-size: var(--fs-sm); margin-bottom: var(--s-3); display:none;"></div>
          <div style="display: flex; gap: var(--s-3); justify-content: flex-end;">
            <button class="btn btn-secondary" data-close>Annuler</button>
            <button class="btn btn-orange" id="cc-submit">Créer le club</button>
          </div>
        </div>
      `;
      document.body.appendChild(overlay);
      const close = () => overlay.remove();
      overlay.addEventListener('click', e => {
        if (e.target === overlay || e.target.hasAttribute('data-close')) close();
      });
      overlay.querySelector('#cc-submit').addEventListener('click', () => submitCreateClub(overlay));
    }

    async function handleAdminCSVImport(event) {
      const file = event.target.files[0];
      if (!file) return;
      try {
        const formData = new FormData();
        formData.append('file', file);
        formData.append('type', 'clubs');
        const res = await ClubHubAPI.importCSV('clubs', file);
        if (res.ok) {
          ClubHub.toast('Import rÃ©ussi', (res.data?.imported || 0) + ' clubs importÃ©s', 'success');
          setTimeout(() => location.reload(), 700);
        } else {
          throw new Error(res.error || 'Erreur d\'import');
        }
      } catch (e) {
        ClubHub.toast('Erreur', e.message, 'error');
      }
    }

    async function submitCreateClub(overlay) {
      const errBox = overlay.querySelector('#cc-err');
      errBox.style.display = 'none';
      const name = overlay.querySelector('#cc-name').value.trim();
      if (!name) {
        errBox.textContent = 'Le nom du club est requis.';
        errBox.style.display = 'block';
        return;
      }
      const body = {
        name,
        category: overlay.querySelector('#cc-category').value,
        short_desc: overlay.querySelector('#cc-desc').value.trim(),
        president: overlay.querySelector('#cc-president').value.trim(),
      };
      try {
        await ClubHubAPI.createClub(body);
        ClubHub.toast('Club créé', name, 'success');
        setTimeout(() => location.reload(), 700);
      } catch (e) {
        errBox.textContent = e.message;
        errBox.style.display = 'block';
      }
    }

    function exportUsersCSV() {
      const rows = apiUsers.map(u => [u.matricule, u.name, u.email, u.role, u.filiere || '', u.niveau || '', u.is_active ? 'Actif' : 'Inactif', u.last_login_at ? new Date(u.last_login_at).toLocaleDateString('fr-FR') : ''].join(','));
      const header = 'Matricule,Nom,Email,Rôle,Filière,Niveau,Statut,Dernière connexion\n';
      const csv = header + rows.join('\n');
      const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'utilisateurs.csv';
      a.click();
      URL.revokeObjectURL(url);
      ClubHub.toast('Export CSV', 'Téléchargement lancé', 'success');
    }

    function bulkArchiveClubs() {
      const checkboxes = document.querySelectorAll('#clubs-tbody .checkbox:checked');
      if (!checkboxes.length) { ClubHub.toast('Aucun club sélectionné', '', 'warning'); return; }
      ClubHub.confirm('Archiver les clubs', `Archiver ${checkboxes.length} club(s) ?`, async () => {
        try {
          const promises = Array.from(checkboxes).map(cb => {
            const row = cb.closest('tr');
            const id = row?.dataset?.clubId;
            return id ? ClubHubAPI.deleteClub(id).catch(() => null) : Promise.resolve(null);
          });
          await Promise.all(promises);
          ClubHub.toast('Clubs archivés', '', 'success');
          setTimeout(() => location.reload(), 600);
        } catch (e) {
          ClubHub.toast('Erreur', e.message, 'error');
        }
      });
    }


    function filterUsersTable() {
      const q = (document.getElementById('users-search')?.value || '').toLowerCase();
      const rows = document.querySelectorAll('#users-tbody tr');
      rows.forEach(row => {
        const text = row.dataset.search || '';
        row.style.display = text.includes(q) ? '' : 'none';
      });
    }

    async function toggleUserActive(id, next) {
      try {
        await ClubHubAPI.updateUser(id, { is_active: next });
        ClubHub.toast(next ? 'Compte réactivé' : 'Compte désactivé', '', 'success');
        setTimeout(() => location.reload(), 500);
      } catch (e) { ClubHub.toast('Erreur', e.message, 'error'); }
    }

    async function resetUserPassword(id) {
      try {
        const res = await ClubHubAPI.resetUserPassword(id);
        ClubHub.toast('Mot de passe temporaire', res.data?.temporary_password || '', 'success');
      } catch (e) { ClubHub.toast('Erreur', e.message, 'error'); }
    }

    function toggleAllClubs(master) {
      document.querySelectorAll('.club-checkbox').forEach(cb => cb.checked = master.checked);
    }

    function bulkArchiveClubs() {
      const checkboxes = document.querySelectorAll('.club-checkbox:checked');
      if (!checkboxes.length) { ClubHub.toast('Aucun club sélectionné', '', 'warning'); return; }
      ClubHub.confirm('Archiver les clubs', `Archiver ${checkboxes.length} club(s) ?`, async () => {
        try {
          const promises = Array.from(checkboxes).map(cb => {
            const id = cb.value;
            return id ? ClubHubAPI.deleteClub(id).catch(() => null) : Promise.resolve(null);
          });
          await Promise.all(promises);
          ClubHub.toast('Clubs archivés', '', 'success');
          setTimeout(() => location.reload(), 600);
        } catch (e) {
          ClubHub.toast('Erreur', e.message, 'error');
        }
      });
    }

  })();
