/* =========================================================================
   ClubHub v3 - App logic
   ========================================================================= */

(function () {
  'use strict';

    // Constantes d'interface (icones, categories, stockage) — aucune donnee metier ici :
    // tout le contenu vient de l'API.
  const CLUB_CATEGORIES = [
    { id: 'tech', label: 'Technologie', icon: '◈', color: '#ff4502' },
    { id: 'culture', label: 'Culture & Arts', icon: '◇', color: '#dcb8ff' },
    { id: 'sport', label: 'Sport', icon: '△', color: '#c2ff01' },
    { id: 'entrepreneuriat', label: 'Entrepreneuriat', icon: '◊', color: '#0044ff' },
    { id: 'environnement', label: 'Environnement', icon: '◉', color: '#10ffa1' },
    { id: 'debats', label: 'Débats & Société', icon: '◆', color: '#dcb8ff' },
    { id: 'benevolat', label: 'Bénévolat', icon: '○', color: '#0044ff' },
    { id: 'langues', label: 'Langues', icon: '◯', color: '#ff4502' },];

  const STORAGE = {
    get(key, fallback = null) {
      try { const v = localStorage.getItem('orbit_' + key) || localStorage.getItem('clubhub_' + key); return v ? JSON.parse(v) : fallback; } catch (e) { return fallback; }
    },
    set(key, value) { try { localStorage.setItem('orbit_' + key, JSON.stringify(value)); return true; } catch (e) { return false; } },
    remove(key) { localStorage.removeItem('orbit_' + key); localStorage.removeItem('clubhub_' + key); }};

  const ICONS = {
    search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/></svg>',
    bell: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M18 8A6 6 0 006 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 01-3.46 0"/></svg>',
    settings: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 01-2.83 2.83l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 01-4 0v-.09A1.65 1.65 0 009 19.4a1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 01-2.83-2.83l.06-.06a1.65 1.65 0 00.33-1.82 1.65 1.65 0 00-1.51-1H3a2 2 0 010-4h.09A1.65 1.65 0 004.6 9a1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 012.83-2.83l.06.06a1.65 1.65 0 001.82.33H9a1.65 1.65 0 001-1.51V3a2 2 0 014 0v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 012.83 2.83l-.06.06a1.65 1.65 0 00-.33 1.82V9a1.65 1.65 0 001.51 1H21a2 2 0 010 4h-.09a1.65 1.65 0 00-1.51 1z"/></svg>',
    user: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>',
    users: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 00-3-3.87"/><path d="M16 3.13a4 4 0 010 7.75"/></svg>',
    calendar: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>',
    chart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg>',
    logout: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>',
    menu: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="18" x2="21" y2="18"/></svg>',
    x: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>',
    check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><polyline points="20 6 9 17 4 12"/></svg>',
    plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>',
    arrow: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/></svg>',
    arrowUp: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="12" y1="19" x2="12" y2="5"/><polyline points="5 12 12 5 19 12"/></svg>',
    arrowRight: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/></svg>',
    mail: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22,6 12,13 2,6"/></svg>',
    lock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0110 0v4"/></svg>',
    map: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0118 0z"/><circle cx="12" cy="10" r="3"/></svg>',
    clock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>',
    download: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>',
    upload: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>',
    edit: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>',
    trash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6m3 0V4a2 2 0 012-2h4a2 2 0 012 2v2"/></svg>',
    list: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><line x1="3" y1="6" x2="3.01" y2="6"/><line x1="3" y1="12" x2="3.01" y2="12"/><line x1="3" y1="18" x2="3.01" y2="18"/></svg>',
    grid: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/></svg>',
    alert: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>',
    shield: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>',
    zap: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>',
    home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M3 9l9-7 9 7v11a2 2 0 01-2 2H5a2 2 0 01-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>',
    refresh: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="23 4 23 10 17 10"/><polyline points="1 20 1 14 7 14"/><path d="M3.51 9a9 9 0 0114.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0020.49 15"/></svg>',
    layers: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/></svg>',
    award: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><circle cx="12" cy="8" r="7"/><polyline points="8.21 13.89 7 23 12 20 17 23 15.79 13.88"/></svg>',
    eye: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>',
    sparkles: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M12 3l1.9 5.8L20 11l-5.8 1.9L12 19l-2.2-6.1L4 11l6.1-2.2L12 3z"/></svg>',
    folder: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M22 19a2 2 0 01-2 2H4a2 2 0 01-2-2V5a2 2 0 012-2h5l2 3h9a2 2 0 012 2z"/></svg>',};
  const $ = (sel, ctx = document) => ctx.querySelector(sel);
  const $$ = (sel, ctx = document) => Array.from(ctx.querySelectorAll(sel));

  const icon = (name, size = 18) => {
    const svg = ICONS[name] || '';
    return svg.replace('<svg ', `<svg width="${size}" height="${size}" `);
  };

  // Echappe les valeurs issues de l'API/BDD avant interpolation dans innerHTML (anti-XSS stocke).
  const escapeHtml = (v) => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  // Initiales d'un nom (Club Informatique -> CI) plutot que les 2 premieres lettres.
  const initials = (name) => String(name || '?').trim().split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]).join('').toUpperCase() || '?';

  const hideLoader = () => {
    const loader = $('.page-loader');
    if (loader) setTimeout(() => loader.classList.add('hidden'), 200);
  };

  const toast = (title, message = '', type = 'info', duration = 3500) => {
    let container = $('.toast-container');
    if (!container) {
      container = document.createElement('div');
      container.className = 'toast-container';
      document.body.appendChild(container);
    }
    const t = document.createElement('div');
    t.className = 'toast';
    const icons = { success: '✓', error: '!', warning: '!', info: 'i' };
    t.innerHTML = `
      <div class="toast-icon">${icons[type] || 'i'}</div>
      <div>
        <div class="toast-title">${escapeHtml(title)}</div>
        ${message ? `<div class="toast-message">${escapeHtml(message)}</div>` : ''}
      </div>
    `;
    container.appendChild(t);
    setTimeout(() => {
      t.style.opacity = '0';
      t.style.transform = 'translateX(20px)';
      setTimeout(() => t.remove(), 300);
    }, duration);
  };

  const confirm = (title, message, onConfirm) => {
    const overlay = document.createElement('div');
    overlay.className = 'modal-overlay open';
    overlay.innerHTML = `
      <div class="modal">
        <div class="modal-header">
          <h3 class="modal-title">${title}</h3>
          <button class="btn-icon" data-close>${icon('x', 16)}</button>
        </div>
        <p style="color: var(--text-secondary); margin-bottom: var(--s-6);">${message}</p>
        <div style="display: flex; gap: var(--s-3); justify-content: flex-end;">
          <button class="btn btn-secondary" data-close>Annuler</button>
          <button class="btn btn-orange" data-confirm>Confirmer</button>
        </div>
      </div>
    `;
    document.body.appendChild(overlay);
    const close = () => overlay.remove();
    overlay.addEventListener('click', e => {
      if (e.target === overlay || e.target.hasAttribute('data-close')) close();
    });
    overlay.querySelector('[data-confirm]').addEventListener('click', () => {
      onConfirm();
      close();
    });
  };

  const formatDate = (iso, opts = {}) => {
    const d = new Date(iso);
    const day = d.getDate();
    const month = d.toLocaleDateString('fr-FR', { month: 'short' });
    if (opts.short) return { day, month };
    return d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  };

  const Auth = {
    current() { return STORAGE.get('current_user'); },
    isAuthenticated() { return !!this.current(); },
    logout() {
      localStorage.removeItem('orbit_token');
      sessionStorage.removeItem('orbit_token');
      localStorage.removeItem('clubhub_token');
      sessionStorage.removeItem('clubhub_token');
      STORAGE.remove('current_user');
      window.location.href = 'index.html';
    },
    require(role = null) {
      const u = this.current();
      if (!u) { window.location.href = 'login.html'; return null; }
      if (role && u.role !== role) { toast('Accès refusé', '', 'error'); return null; }
      return u;
    }
  };

  // Navbar style Webflow (logo + 4 links + 2 icons)
  const renderNavbar = (active = '') => {
    const u = Auth.current();
    return `
      <nav class="navbar">
        <div class="container" style="padding: 0;">
          <div class="navbar-inner">
            <a href="index.html" class="brand">
              <div class="brand-mark">
                <svg viewBox="0 0 32 32" width="22" height="22" fill="none" xmlns="http://www.w3.org/2000/svg">
                  <rect width="32" height="32" rx="6" fill="#FF4502"/>
                  <circle cx="16" cy="16" r="4" fill="#FFFFFF"/>
                  <ellipse cx="16" cy="16" rx="13" ry="5" stroke="#FFFFFF" stroke-width="2" transform="rotate(-30 16 16)"/>
                  <circle cx="6" cy="9" r="1.5" fill="#C2FF01"/>
                </svg>
              </div>
              <span class="brand-name">Orbit<span>.</span></span>
            </a>
            <div class="nav-links">
              <a href="index.html" class="nav-link ${active === 'home' ? 'active' : ''}">Accueil</a>
              <a href="clubs.html" class="nav-link ${active === 'clubs' ? 'active' : ''}">Annuaire</a>
              <a href="events.html" class="nav-link ${active === 'events' ? 'active' : ''}">Événements</a>
              <a href="agenda.html" class="nav-link ${active === 'agenda' ? 'active' : ''}">Agenda</a>
              <a href="leaderboard.html" class="nav-link ${active === 'leaderboard' ? 'active' : ''}">Classement</a>
              <a href="map.html" class="nav-link ${active === 'map' ? 'active' : ''}">Carte</a>
            </div>
            <div class="nav-actions">
              <button class="nav-icon-btn" id="theme-toggle" title="Basculer theme clair/sombre" onclick="ClubHub.Theme.toggle()">
                <svg id="theme-icon" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.5">
                  <circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41"/>
                </svg>
              </button>
              <button class="nav-icon-btn" title="Notifications" onclick="window.location.href='notifications.html'">${icon('bell', 18)}<span class="dot" id="notif-dot"></span></button>
              ${u ? `
                <a href="${u.role === 'admin' ? 'admin.html' : u.role === 'manager' ? 'manager.html' : 'dashboard.html'}" class="nav-avatar" title="${u.name}">
                  <div class="avatar avatar-orange">${u.avatar}</div>
                </a>
              ` : `
                <a href="login.html" class="nav-avatar" style="background: var(--black);">
                  <span style="color: var(--white); font-size: 12px; font-weight: 700;">Go</span>
                </a>
              `}
            </div>
          </div>
        </div>
      </nav>
    `;
  };

  const renderSidebar = (active = '', role = 'student') => {
    const links = {
      student: [
        { section: 'PRINCIPALE' },
        { id: 'dashboard', label: 'Tableau de bord', icon: 'home', href: 'dashboard.html' },
        { id: 'clubs', label: 'Mes clubs', icon: 'layers', href: 'dashboard.html?tab=clubs' },
        { id: 'events', label: 'Mes événements', icon: 'calendar', href: 'dashboard.html?tab=events' },
        { id: 'agenda', label: 'Mon agenda', icon: 'clock', href: 'agenda.html' },
        { id: 'notifications', label: 'Notifications', icon: 'bell', href: 'notifications.html' },
        { section: 'COMPTE' },
        { id: 'profile', label: 'Mon profil', icon: 'user', href: 'profile.html' },
        { id: 'settings', label: 'Paramètres', icon: 'settings', href: 'settings.html' },
      ],
      manager: [
        { section: 'GESTION' },
        { id: 'overview', label: 'Vue d\'ensemble', icon: 'home', href: 'manager.html' },
        { id: 'members', label: 'Membres', icon: 'users', href: 'manager.html?tab=members' },
        { id: 'events', label: 'Événements', icon: 'calendar', href: 'manager.html?tab=events' },
        { id: 'attendance', label: 'Présences', icon: 'check', href: 'manager.html?tab=attendance' },
        { id: 'comms', label: 'Communications', icon: 'mail', href: 'manager.html?tab=comms' },
        { section: 'DONNÉES' },
        { id: 'stats', label: 'Statistiques', icon: 'chart', href: 'manager.html?tab=stats' },
        { id: 'export', label: 'Exports', icon: 'download', href: 'manager.html?tab=export' },
        { section: 'COMPTE' },
        { id: 'settings', label: 'Paramètres', icon: 'settings', href: 'settings.html' },
      ],
      admin: [
        { section: 'PILOTAGE' },
        { id: 'overview', label: 'Vue d\'ensemble', icon: 'home', href: 'admin.html' },
        { id: 'clubs', label: 'Tous les clubs', icon: 'layers', href: 'admin.html?tab=clubs' },
        { id: 'users', label: 'Utilisateurs', icon: 'users', href: 'admin.html?tab=users' },
        { id: 'events', label: 'Événements', icon: 'calendar', href: 'admin.html?tab=events' },
        { section: 'GOUVERNANCE' },
        { id: 'stats', label: 'Statistiques', icon: 'chart', href: 'admin.html?tab=stats' },
        { id: 'settings', label: 'Paramètres', icon: 'settings', href: 'settings.html' },
      ],
    };

    const roleLinks = links[role] || links.student;
    const groups = [];
    let current = null;
    roleLinks.forEach(l => {
      if (l.section) { current = { label: l.section, items: [] }; groups.push(current); }
      else if (current) current.items.push(l);
    });

    return `
      <aside class="sidebar">
        ${groups.map(g => `
          <div class="sidebar-section">
            <div class="sidebar-label">${g.label}</div>
            ${g.items.map(i => `
              <a href="${i.href}" class="sidebar-link ${active === i.id ? 'active' : ''}">
                ${icon(i.icon, 18)}
                <span>${i.label}</span>
                ${i.count ? `<span class="count">${i.count}</span>` : ''}
              </a>
            `).join('')}
          </div>
        `).join('')}
        <div class="sidebar-section">
          <button class="sidebar-link" onclick="ClubHub.Auth.logout()" style="width:100%;">
            ${icon('logout', 18)}<span>Déconnexion</span>
          </button>
        </div>
      </aside>
    `;
  };

  const renderShell = (options) => {
    const { active, role, content, pageTitle, pageSubtitle } = options;
    const main = $('.app-shell-mount');
    if (!main) return;
    main.innerHTML = `
      ${renderNavbar(active)}
      <div class="app-shell">
        ${renderSidebar(active, role)}
        <main class="main-content">
          ${pageTitle ? `
            <div class="page-header">
              <h1 class="page-title">${pageTitle}</h1>
              ${pageSubtitle ? `<p class="page-subtitle">${pageSubtitle}</p>` : ''}
            </div>
          ` : ''}
          ${content}
        </main>
      </div>
    `;
    setTimeout(() => enhanceCheckboxes(main), 0);
  };

  const setupReveal = () => {
    const items = $$('.reveal');
    if (!items.length) return;
    const obs = new IntersectionObserver(entries => {
      entries.forEach(e => {
        if (e.isIntersecting) { e.target.classList.add('visible'); obs.unobserve(e.target); }
      });
    }, { threshold: 0.1 });
    items.forEach(i => obs.observe(i));
  };

  // Theme toggle (dark / light / system)
  const Theme = {
    get() { return localStorage.getItem('orbit_theme') || 'system'; },
    set(theme) {
      localStorage.setItem('orbit_theme', theme);
      this.apply();
    },
    apply() {
      const theme = this.get();
      const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
      const effective = theme === 'system' ? (prefersDark ? 'dark' : 'light') : theme;
      document.documentElement.setAttribute('data-theme', effective);
      this._updateIcon();
    },
    toggle() {
      const cur = this.get();
      const next = cur === 'light' ? 'dark' : cur === 'dark' ? 'system' : 'light';
      this.set(next);
      ClubHub.toast(`Thème : ${next === 'system' ? 'Auto' : next === 'dark' ? 'Sombre' : 'Clair'}`, '', 'info', 2000);
    },
    _updateIcon() {
      const ico = document.getElementById('theme-icon');
      if (!ico) return;
      const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
      ico.innerHTML = isDark
        ? '<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>'
        : '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41"/>';
    },
    init() {
      this.apply();
      // Écoute les changements système si en mode auto
      window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
        if (this.get() === 'system') this.apply();
      });
      setTimeout(() => this._updateIcon(), 100);
    }
  };

  // Notifications badge (compte non-lus en live)
  const NotifBadge = {
    init() {
      if (!localStorage.getItem('orbit_token') && !localStorage.getItem('clubhub_token') && !sessionStorage.getItem('orbit_token')) return;
      const update = async () => {
        try {
          const res = await window.ClubHubAPI.notifications();
          const unread = (res.data || []).filter(n => !n.is_read).length;
          const dot = document.getElementById('notif-dot');
          if (dot) dot.style.display = unread > 0 ? 'block' : 'none';
        } catch (e) { /* badge masque si backend indisponible */ }
      };
      update();
      setInterval(update, 30000);
    }
  };


  // Rafraichit le cache utilisateur depuis /api/me (role/points/lang a jour)
  const refreshSession = async () => {
    if (!window.ClubHubAPI) return;
    if (!localStorage.getItem('orbit_token') && !sessionStorage.getItem('orbit_token') && !localStorage.getItem('clubhub_token')) return;
    try {
      const res = await ClubHubAPI.me();
      if (res.data && res.data.matricule) {
        STORAGE.set('current_user', res.data);
        applyChromeLang(res.data.lang);
      }
    } catch (e) { /* session expiree : les pages protegees gerent la redirection */ }
  };

  // Traduction de la coque (navigation + barre laterale) selon la langue du profil.
  // Les contenus de page restent en francais (traduction complete hors perimetre).
  const CHROME_EN = {
    'Accueil': 'Home', 'Annuaire': 'Directory', 'Événements': 'Events', 'Agenda': 'Agenda',
    'Classement': 'Leaderboard', 'Carte': 'Map', 'Tableau de bord': 'Dashboard',
    'Mes clubs': 'My clubs', 'Mes événements': 'My events', 'Mon agenda': 'My agenda',
    'Notifications': 'Notifications', 'Mon profil': 'My profile', 'Paramètres': 'Settings',
    'Vue d’ensemble': 'Overview', 'Membres': 'Members', 'Présences': 'Attendance',
    'Communications': 'Communications', 'Statistiques': 'Statistics', 'Exports': 'Exports',
    'Tous les clubs': 'All clubs', 'Utilisateurs': 'Users', 'Déconnexion': 'Log out',
    'PRINCIPALE': 'MAIN', 'COMPTE': 'ACCOUNT', 'GESTION': 'MANAGEMENT', 'DONNÉES': 'DATA', 'PILOTAGE': 'STEERING', 'GOUVERNANCE': 'GOVERNANCE',
  };
  const applyChromeLang = (lang) => {
    if (lang !== 'en') return;
    document.querySelectorAll('.nav-link, .sidebar-label, .sidebar-link span').forEach(el => {
      const en = CHROME_EN[el.textContent.trim()];
      if (en) el.textContent = en;
    });
  };

  // Accessibilite : les cases .checkbox pilotables au clavier
  const enhanceCheckboxes = (rootEl = document) => {
    rootEl.querySelectorAll('.checkbox').forEach(cb => {
      cb.setAttribute('tabindex', '0');
      cb.setAttribute('role', 'checkbox');
      cb.setAttribute('aria-checked', cb.classList.contains('checked') ? 'true' : 'false');
    });
  };
  document.addEventListener('keydown', (e) => {
    if ((e.key === 'Enter' || e.key === ' ') && e.target.classList && e.target.classList.contains('checkbox')) {
      e.preventDefault();
      e.target.click();
    }
  });

  window.CLUBHUB = window.ClubHub = Object.assign(window.ClubHub || {}, {
    $, $$, icon, hideLoader, toast, confirm, formatDate, Auth, escapeHtml,
    renderNavbar, renderSidebar, renderShell, setupReveal,
    Theme, NotifBadge, ICONS, STORAGE, CLUB_CATEGORIES, refreshSession, applyChromeLang, enhanceCheckboxes, initials,
  });

  // init theme au plus tot
  Theme.init();
  document.addEventListener('DOMContentLoaded', () => { NotifBadge.init(); refreshSession(); const u = Auth.current(); if (u && u.lang) applyChromeLang(u.lang); enhanceCheckboxes(); });
})();
