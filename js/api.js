/* ============================================================
 * Orbit - API client
 * Toutes les donnees viennent du backend PHP (api/*.php).
 * ============================================================ */

(function () {
  'use strict';

  const token = () => {
    const t = localStorage.getItem('orbit_token') || sessionStorage.getItem('orbit_token');
    if (t) return t;
    const legacy = localStorage.getItem('clubhub_token') || sessionStorage.getItem('clubhub_token');
    if (legacy) { // migration douce vers orbit_token
      localStorage.setItem('orbit_token', legacy);
      localStorage.removeItem('clubhub_token'); sessionStorage.removeItem('clubhub_token');
      return legacy;
    }
    return '';
  };

  const headers = () => {
    const h = { 'Content-Type': 'application/json', 'X-Requested-With': 'fetch' };
    if (token()) h['Authorization'] = 'Bearer ' + token();
    return h;
  };

  async function request(method, path, body) {
    const opts = { method, headers: headers() };
    if (body) opts.body = JSON.stringify(body);
    const r = await fetch('api/' + path, opts);
    if (!r.ok) {
      const text = await r.text();
      let msg;
      try { msg = JSON.parse(text).error; } catch { msg = text || ('HTTP ' + r.status); }
      throw new Error(msg);
    }
    const text = await r.text();
    try { return JSON.parse(text); } catch { throw new Error('Reponse serveur invalide (non-JSON).'); }
  }

  window.ClubHubAPI = {
    login:    (matricule, password)            => request('POST', 'login.php', { matricule, password }),
    register: (data)                           => request('POST', 'register.php', data),
    logout:   ()                                => request('POST', 'logout.php'),
    requestPasswordReset: (matricule, email)    => request('POST', 'password_reset.php', { matricule, email }),
    resetPassword: (token, new_password)        => request('POST', 'password_reset.php', { token, new_password }),
    me:       ()                                => request('GET', 'me.php'),
    updateMe: (data)                            => request('PUT', 'me.php', data),
    deleteMe: ()                                => request('DELETE', 'me.php'),

    clubs:    (params = {})                     => {
      const qs = new URLSearchParams(params).toString();
      return request('GET', 'clubs.php' + (qs ? '?' + qs : ''));
    },
    club:     (id)                              => request('GET', 'clubs.php?id=' + id),
    createClub:  (data)                         => request('POST', 'clubs.php', data),
    updateClub:  (id, data)                     => request('PUT', 'clubs.php?id=' + id, data),
    deleteClub:  (id)                           => request('DELETE', 'clubs.php?id=' + id),

    events:   (params = {})                     => {
      const qs = new URLSearchParams(params).toString();
      return request('GET', 'events.php' + (qs ? '?' + qs : ''));
    },
    createEvent: (data)                         => request('POST', 'events.php', data),
    updateEvent: (id, data)                     => request('PUT', 'events.php?id=' + id, data),
    deleteEvent: (id)                           => request('DELETE', 'events.php?id=' + id),

    myClubs:    ()                              => request('GET', 'inscriptions.php'),
    joinClub:   (club_id)                       => request('POST', 'inscriptions.php', { club_id }),
    addMember:  (club_id, matricule)           => request('POST', 'inscriptions.php', { club_id, matricule }),
    leaveClub:  (club_id)                       => request('DELETE', 'inscriptions.php', { club_id }),

    myEvents:        ()                         => request('GET', 'presences.php?my=1'),
    eventMembers:    (eventId)                  => request('GET', 'presences.php?event_id=' + eventId),
    registerEvent:   (event_id)                 => request('POST', 'presences.php', { event_id }),
    unregisterEvent: (presenceId)               => request('DELETE', 'presences.php?id=' + presenceId),
    markPresence:    (data)                     => request('PUT', 'presences.php', data),
    eventCodes:      (eventId)                  => request('GET', 'presences.php?event_id=' + eventId + '&codes=1'),
    markPresenceByCode: (data)                  => request('POST', 'presences.php?action=validate_code', data),

    notifications:    ()                        => request('GET', 'notifications.php'),
    markAllRead:      ()                        => request('POST', 'notifications.php?read_all=1'),
    markRead:         (id)                      => request('POST', 'notifications.php?id=' + id + '&read=1'),
    broadcastNotification: (data)               => request('POST', 'notifications.php?broadcast=1', data),

    stats:    ()                                => request('GET', 'stats.php'),

    search:   (q)                              => request('GET', 'search.php?q=' + encodeURIComponent(q)),
    audit:    ()                                => request('GET', 'audit.php'),
    recommend: (userId = null)                 => {
      const qs = userId ? '?user_id=' + userId : '';
      return request('GET', 'recommend.php' + qs);
    },
    clubMembers: (clubId)                      => request('GET', 'club_members.php?club_id=' + clubId),

    users:    (params = {})                     => {
      const qs = new URLSearchParams(params).toString();
      return request('GET', 'users.php' + (qs ? '?' + qs : ''));
    },
    updateUser: (id, data)                      => request('PUT', 'users.php?id=' + id, data),
    resetUserPassword: (id)                     => request('POST', 'users.php?action=reset_password&id=' + id),

    exportCsv: (type, params = '')             => {
      const url = 'api/export.php?type=' + type + (params ? '&' + params : '');
      window.open(url, '_blank');
    },
    exportIcs: ()                              => window.open('api/export.php?format=ics', '_blank'),

    upload:   (type, id, fileData)               => {
      const form = new FormData();
      form.append('file', fileData);
      form.append('type', type);
      form.append('id', id);
      const opts = { method: 'POST', headers: { 'Authorization': 'Bearer ' + token(), 'X-Requested-With': 'fetch' }, body: form };
      return fetch('api/upload.php', opts).then(r => r.json());
    },

    importCSV: (type, fileData)                  => {
      const form = new FormData();
      form.append('file', fileData);
      form.append('type', type);
      const opts = { method: 'POST', headers: { 'Authorization': 'Bearer ' + token(), 'X-Requested-With': 'fetch' }, body: form };
      return fetch('api/import.php', opts).then(r => r.json());
    },
  };
})();
