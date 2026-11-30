/**
 * ============================================================================
 * CUERPO OFICIAL BOMBEROS DE BOGOTÁ - APLICATIVO INTERACTIVO
 * Controlador Principal de Presentación, Fichas Técnicas B-1 a B-19,
 * Comando Central, Directorio Filtrable, Visor GIS, BIM 3D y Audio FX.
 * ============================================================================
 */

class BomberosApp {
  constructor() {
    this.currentSlideIndex = 0;
    this.totalSlides = 0;
    this.slides = [];
    this.gisViewer = null;

    // Estado de Autoplay
    this.isAutoplay = false;
    this.autoplayDuration = 7500;
    this.autoplayProgress = 0;
    this.autoplayProgressTimer = null;

    // Estado de Audio FX (persistente en localStorage)
    let savedSound = null;
    try {
      savedSound = localStorage.getItem('bomberos_sound_enabled');
    } catch (e) {}
    this.soundEnabled = savedSound !== null ? savedSound === 'true' : true;
    this.audioCtx = null;

    // Estado de Lightbox y Directorio
    this.lightboxGallery = [];
    this.currentLightboxIndex = 0;
    this.isLightboxOpen = false;
    this.gridFilter = 'all';
    this.toastTimer = null;

    this.init();
  }

  init() {
    this.setupAudio();
    this.setupLightboxGallery();
    this.renderSlides();
    this.renderScrubber();
    this.renderGridModal();
    this.bindEvents();
    this.syncSoundBtn();

    // Vista inicial (Portada)
    this.goToSlide(0, false);
  }

  setupLightboxGallery() {
    if (typeof STATIONS_DATA === 'undefined') return;
    this.lightboxGallery = STATIONS_DATA.map(st => ({
      src: st.photo,
      title: `${st.id}: ${st.name}`,
      subtitle: `${st.address} • ${st.localityName} (${st.company})`,
      stationId: st.id
    }));
  }

  syncSoundBtn() {
    const btn = document.getElementById('btn-sound-toggle');
    if (btn) {
      btn.classList.toggle('muted', !this.soundEnabled);
      btn.title = this.soundEnabled ? 'Silenciar Efectos de Audio (S)' : 'Activar Efectos de Audio (S)';
    }
  }

  /* --------------------------------------------------------------------------
     TOAST DE RETROALIMENTACIÓN Y COPIADO AL PORTAPAPELES
     -------------------------------------------------------------------------- */
  showToast(message) {
    const toast = document.getElementById('app-toast');
    const textEl = document.getElementById('app-toast-text');
    if (!toast || !textEl) return;

    textEl.textContent = message;
    toast.classList.add('visible');
    if (this.toastTimer) clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => {
      toast.classList.remove('visible');
    }, 2200);
  }

  copyText(text, label = 'Dato') {
    if (!text || text === 'N/A') return;
    this.playSound('click');
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(() => {
        this.showToast(`${label} copiado: ${text}`);
      }).catch(() => {
        this.fallbackCopy(text, label);
      });
    } else {
      this.fallbackCopy(text, label);
    }
  }

  fallbackCopy(text, label) {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand('copy');
      this.showToast(`${label} copiado: ${text}`);
    } catch (e) {}
    document.body.removeChild(ta);
  }

  escapeAttr(str) {
    return String(str || '').replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/"/g, '&quot;');
  }

  /* --------------------------------------------------------------------------
     EFECTOS DE AUDIO (Web Audio API - 100% Offline)
     -------------------------------------------------------------------------- */
  setupAudio() {
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (AudioContext) {
        this.audioCtx = new AudioContext();
      }
    } catch (e) {}
  }

  playSound(type = 'click') {
    if (!this.soundEnabled || !this.audioCtx) return;
    if (this.audioCtx.state === 'suspended') {
      this.audioCtx.resume();
    }

    const now = this.audioCtx.currentTime;
    const osc = this.audioCtx.createOscillator();
    const gain = this.audioCtx.createGain();
    osc.connect(gain);
    gain.connect(this.audioCtx.destination);

    if (type === 'slide') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(290, now);
      osc.frequency.exponentialRampToValueAtTime(140, now + 0.14);
      gain.gain.setValueAtTime(0.05, now);
      gain.gain.linearRampToValueAtTime(0.001, now + 0.14);
      osc.start(now);
      osc.stop(now + 0.14);
    } else if (type === 'click') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(760, now);
      osc.frequency.exponentialRampToValueAtTime(340, now + 0.045);
      gain.gain.setValueAtTime(0.04, now);
      gain.gain.linearRampToValueAtTime(0.001, now + 0.045);
      osc.start(now);
      osc.stop(now + 0.045);
    }
  }

  toggleSound() {
    this.soundEnabled = !this.soundEnabled;
    try {
      localStorage.setItem('bomberos_sound_enabled', this.soundEnabled ? 'true' : 'false');
    } catch (e) {}
    this.syncSoundBtn();
    if (this.soundEnabled) this.playSound('click');
  }

  /* --------------------------------------------------------------------------
     CONSTRUCCIÓN DE SLIDES
     -------------------------------------------------------------------------- */
  renderSlides() {
    const viewport = document.getElementById('presentation-viewport');
    if (!viewport) return;
    viewport.innerHTML = '';

    // Slide 0: Portada Ejecutiva
    viewport.appendChild(this.createCoverSlide());

    // Slides 1..20: Estaciones B-1 a B-19 + CO
    STATIONS_DATA.forEach((station, idx) => {
      viewport.appendChild(this.createStationSlide(station, idx + 1));
    });

    // Slide: Distribución Operativa
    viewport.appendChild(this.createDistributionSlide(STATIONS_DATA.length + 1));

    // Slide: Visor Geográfico GIS
    viewport.appendChild(this.createGisSlide(STATIONS_DATA.length + 2));

    this.slides = Array.from(viewport.querySelectorAll('.slide-view'));
    this.totalSlides = this.slides.length;
  }

  createCoverSlide() {
    const div = document.createElement('div');
    div.className = 'slide-view';
    div.id = 'slide-0';
    div.dataset.index = 0;
    div.dataset.title = 'Inicio / Portada';

    const bimStation = STATIONS_DATA.find(s => s.hasBim);
    const bimThumb = (bimStation && bimStation.bimThumb) ? encodeURI(bimStation.bimThumb) : 'BIM%20aplicacion/B8_Bosa_vista_general.jpg';

    div.innerHTML = `
      <div class="cover-hero-layout">
        <!-- Columna Izquierda: Identidad y Acciones -->
        <div class="cover-left-col">
          <div class="cover-institutional-strip">
            <div class="cover-logo-pill">
              <img src="FOTOS/logo_bogota.png" alt="Alcaldía Mayor de Bogotá" class="cover-logo-img">
            </div>
            <div class="cover-eyebrow-text">
              <span class="cover-eyebrow-main">Alcaldía Mayor de Bogotá</span>
              <span class="cover-eyebrow-sub">Secretaría Distrital de Seguridad, Convivencia y Justicia</span>
            </div>
          </div>

          <h1 class="cover-title">
            Cuerpo Oficial de
            <span>Bomberos Bogotá</span>
          </h1>

          <p class="cover-subtitle">
            Plataforma ejecutiva de infraestructura, despliegue operativo y caracterización predial.
            Consulta unificada de las <strong>19 estaciones activas (B-1 a B-19)</strong>, el
            <strong>Edificio de Comando Central (CO)</strong>, visor cartográfico GIS y modelado digital <strong>BIM 3D</strong>.
          </p>

          <div class="cover-cta-row">
            <button class="btn-primary-hero" onclick="window.appPresentation.nextSlide()">
              <span>Iniciar Recorrido Operativo</span>
              <svg width="17" height="17" viewBox="0 0 24 24" fill="currentColor">
                <path d="M5 13h11.86l-5.43 5.43 1.42 1.42L21.14 12l-8.29-8.29-1.42 1.42L16.86 11H5v2z"/>
              </svg>
            </button>
            <button class="btn-secondary-hero" onclick="window.appPresentation.goToSlide(window.appPresentation.totalSlides - 1)">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                <path d="M20.5 3l-.16.03L15 5.1 9 3 3.36 4.9c-.21.07-.36.25-.36.48V20.5c0 .28.22.5.5.5l.16-.03L9 18.9l6 2.1 5.64-1.9c.21-.07.36-.25.36-.48V3.5c0-.28-.22-.5-.5-.5zM15 19l-6-2.11V5l6 2.11V19z"/>
              </svg>
              <span>Visor GIS</span>
            </button>
            <button class="btn-bim-hero" onclick="window.appPresentation.openBimModal('B-8')">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                <path d="M19 3H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm-7 2.5l5 2.88v5.76l-5 2.88-5-2.88V8.38l5-2.88zM6.5 9.17l4.5 2.59v5.18l-4.5-2.59V9.17zm11 0v5.18l-4.5 2.59v-5.18l4.5-2.59zM12 7.23l3.5 2.02-3.5 2.02-3.5-2.02L12 7.23z"/>
              </svg>
              <span>BIM 3D</span>
            </button>
          </div>

          <div class="cover-meta-footer">
            <span class="cover-meta-item"><span class="cover-meta-dot"></span> Base Predial Oficial</span>
            <span>&bull;</span>
            <span>Cobertura en 20 Localidades</span>
            <span>&bull;</span>
            <span>Fotografía HD + Street View 360°</span>
          </div>
        </div>

        <!-- Columna Derecha: Bento Dashboard Institucional -->
        <div class="cover-bento-grid">
          <div class="cover-kpi-card" style="--kpi-accent: #dc2626;">
            <div class="cover-kpi-top">
              <span class="cover-kpi-label">Red Operativa</span>
            </div>
            <div class="cover-kpi-number">19 <span style="font-size:15px; color:var(--text-muted); font-weight:600;">+ CO</span></div>
            <div class="cover-kpi-sub">Estaciones activas y Comando Central</div>
          </div>

          <div class="cover-kpi-card" style="--kpi-accent: #f59e0b;">
            <div class="cover-kpi-top">
              <span class="cover-kpi-label">Compañías</span>
            </div>
            <div class="cover-kpi-number">05</div>
            <div class="cover-kpi-sub">2 Distritos (Norte y Sur)</div>
          </div>

          <div class="cover-kpi-card" style="--kpi-accent: #0284c7;">
            <div class="cover-kpi-top">
              <span class="cover-kpi-label">Predios Extra</span>
            </div>
            <div class="cover-kpi-number">04</div>
            <div class="cover-kpi-sub">B-20 El Otoño, La Alemana y Bodegas</div>
          </div>

          <div class="cover-kpi-card" style="--kpi-accent: #10b981;">
            <div class="cover-kpi-top">
              <span class="cover-kpi-label">Cobertura</span>
            </div>
            <div class="cover-kpi-number">100%</div>
            <div class="cover-kpi-sub">Jurisdicción urbana y rural de Bogotá</div>
          </div>

          <!-- Acceso Directo Destacado: Modelo BIM 3D B-8 -->
          <button type="button" class="cover-feature-card" onclick="window.appPresentation.openBimModal('B-8')">
            <div class="cover-feature-thumb">
              <img src="${bimThumb}" alt="Modelo BIM 3D Estación B-8 Bosa">
              <div class="cover-feature-play">
                <svg width="26" height="26" viewBox="0 0 24 24" fill="#fff"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 14.5v-9l6 4.5-6 4.5z"/></svg>
              </div>
            </div>
            <div class="cover-feature-info">
              <span class="cover-feature-eyebrow">
                <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor"><path d="M19 3H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm-7 2.5l5 2.88v5.76l-5 2.88-5-2.88V8.38l5-2.88z"/></svg>
                Modelo Digital BIM 3D &bull; Interactivo
              </span>
              <span class="cover-feature-title">Estación B-8 Bosa · Gemelo Preliminar</span>
              <span class="cover-feature-desc">Inspección tridimensional por pisos (P1/P2), patio de maniobras, portones animados y metadatos CAD/IFC.</span>
            </div>
          </button>

          <!-- Accesos Rápidos por Compañía -->
          <div class="cover-companies-card">
            <div class="cover-companies-header">
              <span>Acceso Rápido en Mapa GIS por Compañía</span>
              <button type="button" onclick="window.appPresentation.openGridModal()">Ver directorio completo &rarr;</button>
            </div>
            <div class="cover-companies-chips">
              <button type="button" class="cover-comp-chip" style="--chip-color:#0284c7;" onclick="window.appPresentation.viewCompanyOnMap('comp_1')">
                <span class="cover-comp-dot"></span> C-1 Norte
              </button>
              <button type="button" class="cover-comp-chip" style="--chip-color:#ea580c;" onclick="window.appPresentation.viewCompanyOnMap('comp_2')">
                <span class="cover-comp-dot"></span> C-2 Noroccidente
              </button>
              <button type="button" class="cover-comp-chip" style="--chip-color:#10b981;" onclick="window.appPresentation.viewCompanyOnMap('comp_3')">
                <span class="cover-comp-dot"></span> C-3 Centro
              </button>
              <button type="button" class="cover-comp-chip" style="--chip-color:#eab308;" onclick="window.appPresentation.viewCompanyOnMap('comp_4')">
                <span class="cover-comp-dot"></span> C-4 Suroriente
              </button>
              <button type="button" class="cover-comp-chip" style="--chip-color:#8b5cf6;" onclick="window.appPresentation.viewCompanyOnMap('comp_5')">
                <span class="cover-comp-dot"></span> C-5 Suroccidente
              </button>
              <button type="button" class="cover-comp-chip" style="--chip-color:#e11d48;" onclick="window.appPresentation.goToStation('CO')">
                <span class="cover-comp-dot"></span> Comando Central
              </button>
            </div>
          </div>
        </div>
      </div>
    `;

    return div;
  }

  createStationSlide(st, slideIdx) {
    const div = document.createElement('div');
    div.className = 'slide-view';
    div.id = `slide-${slideIdx}`;
    div.dataset.index = slideIdx;
    div.dataset.stationId = st.id;
    div.dataset.title = `${st.id} ${st.name}`;
    div.style.setProperty('--comp-color', st.companyColor || '#dc2626');

    const isB7 = st.id === 'B-7';
    const isCO = st.id === 'CO';
    const phonesDisplay = Array.isArray(st.phones) && st.phones.length > 0 ? st.phones.join(' · ') : 'Línea 123 / Central';
    const coordsStr = `${st.lat.toFixed(5)}, ${st.lon.toFixed(5)}`;
    const safeAddr = this.escapeAttr(st.address);
    const safeChip = this.escapeAttr(st.chip || '');
    const safeRupi = this.escapeAttr(st.rupi || '');
    const safeFmi = this.escapeAttr(st.fmi || '');
    const safeName = this.escapeAttr(st.name);
    const safeSub = this.escapeAttr(`${st.address} • ${st.localityName} (${st.company})`);

    div.innerHTML = `
      <div class="station-slide-container">
        <!-- Banner Superior -->
        <div class="station-header-bar">
          <div class="station-title-block">
            <div class="station-code-badge ${isCO ? 'special-co' : ''}">
              ${isCO ? 'CO' : st.id}
            </div>
            <div class="station-name-text">
              <div class="station-main-name">
                <span>${st.name}</span>
                ${isCO ? '<span class="station-status-tag tag-co">Sede Central</span>' : ''}
                ${st.hasBim ? `<button type="button" class="station-status-tag tag-bim" onclick="window.appPresentation.openBimModal('${st.id}')" title="Abrir Visor 3D">BIM 3D Disponible</button>` : ''}
              </div>
              <div class="station-subtitle-honor">${st.subtitle || ''}</div>
            </div>
          </div>

          <div class="station-header-pills">
            <div class="pill-company" style="--comp-color: ${st.companyColor};">
              <span class="pill-company-dot"></span>
              <span>${st.company} &bull; ${st.companyLeader}</span>
            </div>
            <div class="pill-district">${st.district}</div>
          </div>
        </div>

        <!-- Cuerpo Principal -->
        <div class="station-body-grid">
          <!-- Columna Izquierda: Fotografía / Street View -->
          <div class="station-photo-card">
            <div class="photo-card-top-bar">
              <div class="photo-mode-switcher">
                <button id="btn-mode-photo-${st.id}" class="photo-mode-btn active" onclick="window.appPresentation.setPhotoViewMode('${st.id}', 'photo')">
                  <svg viewBox="0 0 24 24"><path d="M21 19V5c0-1.1-.9-2-2-2H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2zM8.5 13.5l2.5 3.01L14.5 12l4.5 6H5l3.5-4.5z"/></svg>
                  <span>Fotografía HD</span>
                </button>
                <button id="btn-mode-street-${st.id}" class="photo-mode-btn" onclick="window.appPresentation.setPhotoViewMode('${st.id}', 'street')">
                  <svg viewBox="0 0 24 24"><path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z"/></svg>
                  <span>Street View 360°</span>
                </button>
                ${st.hasBim ? `
                  <button id="btn-mode-bim-${st.id}" class="photo-mode-btn bim-btn" onclick="window.appPresentation.openBimModal('${st.id}')" title="Abrir Modelo BIM 3D Interactivo">
                    <svg viewBox="0 0 24 24"><path d="M19 3H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm-7 2.5l5 2.88v5.76l-5 2.88-5-2.88V8.38l5-2.88zM6.5 9.17l4.5 2.59v5.18l-4.5-2.59V9.17zm11 0v5.18l-4.5 2.59v-5.18l4.5-2.59zM12 7.23l3.5 2.02-3.5 2.02-3.5-2.02L12 7.23z"/></svg>
                    <span>BIM 3D</span>
                  </button>
                ` : ''}
              </div>

              <div class="photo-top-actions">
                <span class="photo-locality-tag">${st.locality}</span>
                <button id="btn-photo-zoom-${st.id}" class="btn-zoom-photo" title="Ampliar Fotografía HD" onclick="window.appPresentation.openLightbox(document.getElementById('photo-img-${st.id}').src, '${st.id}: ${safeName}', '${safeSub}')">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M15.5 14h-.79l-.28-.27A6.471 6.471 0 0 0 16 9.5 6.5 6.5 0 1 0 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14zM10 7H9v2H7v1h2v2h1v-2h2V9h-2z"/>
                  </svg>
                </button>
                <a id="btn-street-external-${st.id}" class="btn-street-ext" href="https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${st.lat},${st.lon}" target="_blank" rel="noopener noreferrer" title="Abrir Street View 360° en Google Maps" style="display: none;">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M19 19H5V5h7V3H5c-1.11 0-2 .9-2 2v14c0 1.1.89 2 2 2h14c1.1 0 2-.9 2-2v-7h-2v7zM14 3v2h3.59l-9.83 9.83 1.41 1.41L19 6.41V10h2V3h-7z"/>
                  </svg>
                </a>
              </div>
            </div>

            <div class="photo-media-container">
              <img id="photo-bg-${st.id}" class="photo-ambient-backdrop" src="${encodeURI(st.photo)}" alt="" aria-hidden="true">
              <img
                id="photo-img-${st.id}"
                class="station-img-element photo-fg-image"
                src="${encodeURI(st.photo)}"
                alt="${st.name}"
                onclick="window.appPresentation.openLightbox(this.src, '${st.id}: ${safeName}', '${safeSub}')"
                title="Haga clic para ampliar fotografía"
              >

              <div id="street-container-${st.id}" class="photo-streetview-wrap" style="display: none;">
                <iframe
                  id="street-iframe-${st.id}"
                  class="photo-streetview-iframe"
                  data-lat="${st.lat}"
                  data-lon="${st.lon}"
                  data-src="https://maps.google.com/maps?q=&layer=c&cbll=${st.lat},${st.lon}&cbp=11,0,0,0,0&output=svembed"
                  allowfullscreen
                ></iframe>
                <div class="streetview-live-pill">
                  <span class="live-dot"></span>
                  <span>Google Street View 360° &bull; Arrastre para explorar</span>
                </div>
              </div>

              ${isB7 ? `
                <div class="dual-photo-selector">
                  <button id="b7-btn-antigua" class="dual-tab-btn active" onclick="window.appPresentation.switchB7Photo('antigua')">
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-1 14H9V8h2v8zm4 0h-2V8h2v8z"/></svg>
                    <span>Predio Antiguo / Proyecto</span>
                  </button>
                  <button id="b7-btn-actual" class="dual-tab-btn" onclick="window.appPresentation.switchB7Photo('actual')">
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor"><path d="M19 3H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm-5 14H7v-2h7v2zm3-4H7v-2h10v2zm0-4H7V7h10v2z"/></svg>
                    <span>Sede Actual Arrendada</span>
                  </button>
                </div>
              ` : ''}
            </div>

            <div class="photo-caption-bar">
              <span id="photo-caption-${st.id}" class="photo-caption-text">
                ${isB7 ? 'Predio Propio Histórico (KR 69J # 72-61) destinado a demolición y nueva construcción.' : (st.description || st.name)}
              </span>
            </div>

            ${st.specialNotice ? `
              <div class="special-alert-banner ${st.specialNotice.type === 'dual_predio' ? 'alert-dual' : st.specialNotice.type === 'reconstruction' ? 'alert-reconstruction' : st.specialNotice.type === 'hq' ? 'alert-hq' : st.specialNotice.type === 'comando_link' ? 'alert-hq' : 'alert-new'}">
                <div class="alert-icon-wrap">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-2h2v2zm0-4h-2V7h2v6z"/>
                  </svg>
                </div>
                <div class="alert-content-wrap" style="flex:1;">
                  <strong>${st.specialNotice.title}</strong>
                  <div>${st.specialNotice.text.replace(/\n/g, '<br/>')}</div>
                  ${isCO ? `
                    <div style="margin-top: 8px; display: flex; gap: 8px; flex-wrap: wrap;">
                      <button class="badge-station-tag" onclick="window.appPresentation.goToStation('B-4')" style="background: rgba(255,255,255,0.12); color: #fff;">
                        &larr; Volver a B-4 Puente Aranda
                      </button>
                      <button class="badge-station-tag" onclick="window.appPresentation.goToStation('B-5')" style="background: #dc2626; border-color: #ef4444; color: #fff;">
                        Continuar a B-5 Kennedy &rarr;
                      </button>
                    </div>
                  ` : ''}
                  ${st.id === 'B-4' ? `
                    <div style="margin-top: 8px;">
                      <button class="badge-station-tag" onclick="window.appPresentation.goToStation('CO')" style="background: #e11d48; border-color: #f43f5e; color: #fff; font-weight: 700;">
                        Ver Ficha del Edificio de Comando Central (CO) &rarr;
                      </button>
                    </div>
                  ` : ''}
                </div>
              </div>
            ` : ''}
          </div>

          <!-- Columna Derecha: Fichas Técnicas -->
          <div class="station-data-column">
            <!-- Ficha Operativa -->
            <div class="data-section-card">
              <div class="data-section-title">
                <svg viewBox="0 0 24 24"><path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z"/></svg>
                <span>Ficha Operativa y Jurisdicción</span>
              </div>
              <div class="attr-grid">
                <div class="attr-item full-width attr-copyable" onclick="window.appPresentation.copyText('${safeAddr}', 'Dirección')" title="Clic para copiar dirección">
                  <span class="attr-copy-hint">Copiar</span>
                  <span class="attr-label">Dirección Operativa</span>
                  <span id="data-address-${st.id}" class="attr-value highlight-address">${st.address}</span>
                </div>
                <div class="attr-item">
                  <span class="attr-label">Localidad</span>
                  <span class="attr-value">${st.locality}</span>
                </div>
                <div class="attr-item">
                  <span class="attr-label">Barrio</span>
                  <span class="attr-value">${st.neighborhood || 'Sector de Cobertura'}</span>
                </div>
                <div class="attr-item">
                  <span class="attr-label">Teléfonos Operativos</span>
                  <span class="attr-value mono">${phonesDisplay}</span>
                </div>
                <div class="attr-item">
                  <span class="attr-label">UPZ / UPL</span>
                  <span class="attr-value">${st.upz || 'N/A'} &bull; ${st.upl || 'N/A'}</span>
                </div>
              </div>
              ${Array.isArray(st.tags) && st.tags.length > 0 ? `
                <div class="station-tags-row">
                  ${st.tags.map(t => `<span class="station-tag-chip">${t}</span>`).join('')}
                </div>
              ` : ''}
            </div>

            <!-- Ficha Catastral y Predial -->
            <div class="data-section-card">
              <div class="data-section-title" style="color: #38bdf8;">
                <svg viewBox="0 0 24 24"><path d="M19 3H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm-5 14H7v-2h7v2zm3-4H7v-2h10v2zm0-4H7V7h10v2z"/></svg>
                <span>Información Catastral y Predial (Base Oficial)</span>
              </div>
              <div class="attr-grid">
                <div class="attr-item ${safeChip ? 'attr-copyable' : ''}" ${safeChip ? `onclick="window.appPresentation.copyText('${safeChip}', 'CHIP')" title="Clic para copiar CHIP"` : ''}>
                  ${safeChip ? '<span class="attr-copy-hint">Copiar</span>' : ''}
                  <span class="attr-label">Código CHIP</span>
                  <span class="attr-value mono">${st.chip || 'N/A'}</span>
                </div>
                <div class="attr-item ${safeRupi ? 'attr-copyable' : ''}" ${safeRupi ? `onclick="window.appPresentation.copyText('${safeRupi}', 'RUPI')" title="Clic para copiar RUPI"` : ''}>
                  ${safeRupi ? '<span class="attr-copy-hint">Copiar</span>' : ''}
                  <span class="attr-label">Código RUPI</span>
                  <span class="attr-value mono">${st.rupi || 'N/A'}</span>
                </div>
                <div class="attr-item ${safeFmi ? 'attr-copyable' : ''}" ${safeFmi ? `onclick="window.appPresentation.copyText('${safeFmi}', 'FMI')" title="Clic para copiar FMI"` : ''}>
                  ${safeFmi ? '<span class="attr-copy-hint">Copiar</span>' : ''}
                  <span class="attr-label">Folio Matrícula (FMI)</span>
                  <span class="attr-value mono">${st.fmi || 'N/A'}</span>
                </div>
                <div class="attr-item">
                  <span class="attr-label">Titular / Propietario</span>
                  <span class="attr-value">${st.owner || 'Distrito Capital'}</span>
                </div>
                <div class="attr-item">
                  <span class="attr-label">Área del Terreno</span>
                  <span class="attr-value highlight-area">${st.areaLot || 'N/A'}</span>
                </div>
                <div class="attr-item">
                  <span class="attr-label">Área Construida</span>
                  <span class="attr-value highlight-area">${st.areaBuilt || 'N/A'}</span>
                </div>
                <div class="attr-item full-width">
                  <span class="attr-label">Acto Administrativo / Entrega</span>
                  <span class="attr-value">${st.docType || 'Acta'}: ${st.docNumber || 'S/N'} (${st.docDate || 'Registrado'})</span>
                </div>
              </div>
            </div>

            ${st.hasBim ? `
              <!-- Ficha Modelo BIM 3D -->
              <div class="data-section-card bim-station-highlight-card">
                <div class="data-section-title" style="color: #fbbf24;">
                  <svg viewBox="0 0 24 24"><path d="M19 3H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm-7 2.5l5 2.88v5.76l-5 2.88-5-2.88V8.38l5-2.88zM6.5 9.17l4.5 2.59v5.18l-4.5-2.59V9.17zm11 0v5.18l-4.5 2.59v-5.18l4.5-2.59zM12 7.23l3.5 2.02-3.5 2.02-3.5-2.02L12 7.23z"/></svg>
                  <span>Modelo BIM 3D &bull; Levantamiento Arquitectónico</span>
                  <span class="badge-bim-status">3D Interactivo</span>
                </div>
                <div class="bim-card-content">
                  <div class="bim-card-thumb-wrap" onclick="window.appPresentation.openBimModal('${st.id}')" title="Abrir visor BIM 3D">
                    <img src="${encodeURI(st.bimThumb || 'BIM aplicacion/B8_Bosa_vista_general.jpg')}" alt="Vista 3D ${st.name}" class="bim-card-thumb">
                    <div class="bim-card-thumb-overlay">
                      <svg width="24" height="24" viewBox="0 0 24 24" fill="#fff"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 14.5v-9l6 4.5-6 4.5z"/></svg>
                    </div>
                  </div>
                  <div class="bim-card-desc">
                    <div class="bim-card-text">
                      Geometría 3D en dos plantas (P1 y P2): estructura, cerramientos, patio de maniobras, portones interactivos y clasificación IFC/CAD.
                    </div>
                    <div class="bim-card-actions">
                      <button class="btn-open-bim" onclick="window.appPresentation.openBimModal('${st.id}')">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
                          <path d="M19 3H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm-7 2.5l5 2.88v5.76l-5 2.88-5-2.88V8.38l5-2.88zM6.5 9.17l4.5 2.59v5.18l-4.5-2.59V9.17zm11 0v5.18l-4.5 2.59v-5.18l4.5-2.59zM12 7.23l3.5 2.02-3.5 2.02-3.5-2.02L12 7.23z"/>
                        </svg>
                        <span>Explorar Modelo BIM 3D</span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ` : ''}

            <!-- Barra de Localización Geográfica -->
            <div class="station-location-bar">
              <div class="station-coords-pill" onclick="window.appPresentation.copyText('${coordsStr}', 'Coordenadas WGS84')" title="Clic para copiar coordenadas">
                <svg width="14" height="14" viewBox="0 0 24 24"><path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z"/></svg>
                <span>WGS84: <b>${coordsStr}</b></span>
              </div>
              <div class="station-location-actions">
                <a class="btn-ext-maps" href="https://www.google.com/maps/search/?api=1&query=${st.lat},${st.lon}" target="_blank" rel="noopener noreferrer" title="Abrir ubicación en Google Maps">
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor"><path d="M19 19H5V5h7V3H5c-1.11 0-2 .9-2 2v14c0 1.1.89 2 2 2h14c1.1 0 2-.9 2-2v-7h-2v7zM14 3v2h3.59l-9.83 9.83 1.41 1.41L19 6.41V10h2V3h-7z"/></svg>
                  <span>Maps</span>
                </a>
                <button class="btn-goto-gis" onclick="window.appPresentation.viewStationOnMap('${st.id}')" title="Localizar en el Visor Geográfico Distrital">
                  <svg width="14" height="14" viewBox="0 0 24 24"><path d="M20.5 3l-.16.03L15 5.1 9 3 3.36 4.9c-.21.07-.36.25-.36.48V20.5c0 .28.22.5.5.5l.16-.03L9 18.9l6 2.1 5.64-1.9c.21-.07.36-.25.36-.48V3.5c0-.28-.22-.5-.5-.5zM15 19l-6-2.11V5l6 2.11V19z"/></svg>
                  <span>Ver en Visor GIS &rarr;</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    `;

    return div;
  }

  createDistributionSlide(slideIdx) {
    const div = document.createElement('div');
    div.className = 'slide-view';
    div.id = `slide-${slideIdx}`;
    div.dataset.index = slideIdx;
    div.dataset.title = 'Distribución Operativa';

    div.innerHTML = `
      <div class="station-slide-container">
        <div class="station-header-bar">
          <div class="station-title-block">
            <div class="station-code-badge" style="background: linear-gradient(135deg, #0284c7, #6d28d9); border-color: rgba(255,255,255,0.22);">
              DIST
            </div>
            <div class="station-name-text">
              <div class="station-main-name">DISTRIBUCIÓN OPERATIVA DE ESTACIONES</div>
              <div class="station-subtitle-honor">Organización territorial por Distritos, Compañías y Localidades de Bogotá</div>
            </div>
          </div>
          <div class="station-header-pills">
            <button class="btn-header" onclick="window.appPresentation.openLightbox('FOTOS/DISTRIBUCION OPERATIVA DE ESTACIONES DE BOMBEROS.jpeg', 'Mapa Oficial de Distribución Operativa', 'Cuerpo Oficial de Bomberos de Bogotá · Distritos y Compañías')">
              <svg width="14" height="14" viewBox="0 0 24 24"><path d="M15.5 14h-.79l-.28-.27A6.471 6.471 0 0 0 16 9.5 6.5 6.5 0 1 0 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5z"/></svg>
              <span>Ampliar Mapa Oficial</span>
            </button>
          </div>
        </div>

        <div class="distribution-slide-container">
          <div class="distribution-image-card">
            <div class="distribution-img-wrap" onclick="window.appPresentation.openLightbox('FOTOS/DISTRIBUCION OPERATIVA DE ESTACIONES DE BOMBEROS.jpeg', 'Distribución Operativa de Estaciones por Localidad', 'Haga clic en las tarjetas laterales para consultar cada estación')">
              <img src="FOTOS/DISTRIBUCION%20OPERATIVA%20DE%20ESTACIONES%20DE%20BOMBEROS.jpeg" alt="Distribución Operativa Bomberos Bogotá">
            </div>
            <div class="photo-caption-bar">
              <span class="photo-caption-text">
                Haga clic sobre el plano oficial para ampliarlo en alta definición, o seleccione cualquier estación para ir a su ficha técnica.
              </span>
            </div>
          </div>

          <div class="distribution-info-column">
            <div class="district-badge-label distrito-1-label">
              <span>DISTRITO 1 &bull; ZONA NORTE</span>
              <span>7 Estaciones</span>
            </div>

            <div class="company-card" style="--comp-border: var(--comp-1);">
              <div class="company-header-row">
                <div class="company-title-group">
                  <div class="company-title">Compañía 1</div>
                  <button class="company-map-link" onclick="window.appPresentation.viewCompanyOnMap('comp_1')">Ver en GIS</button>
                </div>
                <div class="company-leader-name">Teniente Fabio Sastoque</div>
              </div>
              <div style="font-size: 11.5px; color: var(--text-muted);">
                <b>Jurisdicción:</b> Usaquén, Chapinero, Suba (Oriental).
              </div>
              <div class="company-stations-pills">
                <button class="badge-station-tag" onclick="window.appPresentation.goToStation('B-1')">B-1 Chapinero</button>
                <button class="badge-station-tag" onclick="window.appPresentation.goToStation('B-13')">B-13 Caobos Salazar</button>
                <button class="badge-station-tag" onclick="window.appPresentation.goToStation('B-14')">B-14 Bicentenario</button>
              </div>
            </div>

            <div class="company-card" style="--comp-border: var(--comp-2);">
              <div class="company-header-row">
                <div class="company-title-group">
                  <div class="company-title">Compañía 2</div>
                  <button class="company-map-link" onclick="window.appPresentation.viewCompanyOnMap('comp_2')">Ver en GIS</button>
                </div>
                <div class="company-leader-name">Capitán Ciprián Bohórquez</div>
              </div>
              <div style="font-size: 11.5px; color: var(--text-muted);">
                <b>Jurisdicción:</b> Suba, Engativá, Fontibón, Barrios Unidos.
              </div>
              <div class="company-stations-pills">
                <button class="badge-station-tag" onclick="window.appPresentation.goToStation('B-6')">B-6 Fontibón</button>
                <button class="badge-station-tag" onclick="window.appPresentation.goToStation('B-7')">B-7 Ferias</button>
                <button class="badge-station-tag" onclick="window.appPresentation.goToStation('B-12')">B-12 Suba</button>
                <button class="badge-station-tag" onclick="window.appPresentation.goToStation('B-15')">B-15 Garcés Navas</button>
              </div>
            </div>

            <div class="district-badge-label distrito-2-label">
              <span>DISTRITO 2 &bull; ZONA SUR Y CENTRO</span>
              <span>12 Estaciones + CO</span>
            </div>

            <div class="company-card" style="--comp-border: var(--comp-3);">
              <div class="company-header-row">
                <div class="company-title-group">
                  <div class="company-title">Compañía 3</div>
                  <button class="company-map-link" onclick="window.appPresentation.viewCompanyOnMap('comp_3')">Ver en GIS</button>
                </div>
                <div class="company-leader-name">Capitán Rodolfo Barrera</div>
              </div>
              <div style="font-size: 11.5px; color: var(--text-muted);">
                <b>Jurisdicción:</b> Santa Fe, Candelaria, Los Mártires, Puente Aranda, Teusaquillo, Kennedy.
              </div>
              <div class="company-stations-pills">
                <button class="badge-station-tag" onclick="window.appPresentation.goToStation('B-2')">B-2 Central</button>
                <button class="badge-station-tag" onclick="window.appPresentation.goToStation('B-4')">B-4 Puente Aranda</button>
                <button class="badge-station-tag" style="background: rgba(225,29,72,0.22); border-color: rgba(244,63,94,0.55); color: #fff;" onclick="window.appPresentation.goToStation('CO')">CO Comando Central</button>
                <button class="badge-station-tag" onclick="window.appPresentation.goToStation('B-5')">B-5 Kennedy</button>
                <button class="badge-station-tag" onclick="window.appPresentation.goToStation('B-17')">B-17 Centro Histórico</button>
              </div>
            </div>

            <div class="company-card" style="--comp-border: var(--comp-4);">
              <div class="company-header-row">
                <div class="company-title-group">
                  <div class="company-title">Compañía 4</div>
                  <button class="company-map-link" onclick="window.appPresentation.viewCompanyOnMap('comp_4')">Ver en GIS</button>
                </div>
                <div class="company-leader-name">Capitán Jairo Bolaños</div>
              </div>
              <div style="font-size: 11.5px; color: var(--text-muted);">
                <b>Jurisdicción:</b> Antonio Nariño, Rafael Uribe Uribe, San Cristóbal, Usme.
              </div>
              <div class="company-stations-pills">
                <button class="badge-station-tag" onclick="window.appPresentation.goToStation('B-3')">B-3 Restrepo</button>
                <button class="badge-station-tag" onclick="window.appPresentation.goToStation('B-9')">B-9 Bellavista</button>
                <button class="badge-station-tag" onclick="window.appPresentation.goToStation('B-10')">B-10 Marichuela</button>
              </div>
            </div>

            <div class="company-card" style="--comp-border: var(--comp-5);">
              <div class="company-header-row">
                <div class="company-title-group">
                  <div class="company-title">Compañía 5</div>
                  <button class="company-map-link" onclick="window.appPresentation.viewCompanyOnMap('comp_5')">Ver en GIS</button>
                </div>
                <div class="company-leader-name">Capitán Edinson Panqueva</div>
              </div>
              <div style="font-size: 11.5px; color: var(--text-muted);">
                <b>Jurisdicción:</b> Bosa, Tunjuelito, Ciudad Bolívar, Sumapaz.
              </div>
              <div class="company-stations-pills">
                <button class="badge-station-tag" style="border-color: rgba(245,158,11,0.5);" onclick="window.appPresentation.goToStation('B-8')">B-8 Bosa <span style="color:#fbbf24; font-size:9.5px; font-weight:800;">BIM</span></button>
                <button class="badge-station-tag" onclick="window.appPresentation.goToStation('B-11')">B-11 Candelaria</button>
                <button class="badge-station-tag" onclick="window.appPresentation.goToStation('B-16')">B-16 Venecia</button>
                <button class="badge-station-tag" onclick="window.appPresentation.goToStation('B-18')">B-18 Casa de Teja</button>
                <button class="badge-station-tag" onclick="window.appPresentation.goToStation('B-19')">B-19 La Cabaña</button>
              </div>
            </div>
          </div>
        </div>
      </div>
    `;

    return div;
  }

  createGisSlide(slideIdx) {
    const div = document.createElement('div');
    div.className = 'slide-view';
    div.id = `slide-${slideIdx}`;
    div.dataset.index = slideIdx;
    div.dataset.title = 'Visor Geográfico GIS';

    div.innerHTML = `
      <div class="gis-viewer-container">
        <div class="gis-floating-toolbar">
          <div class="gis-filters-group" id="gis-filters-group">
            <button class="filter-btn active" data-filter="all" onclick="window.appPresentation.filterMap('all', this)" title="Mostrar todas las 19 estaciones + Comando Central">
              Todas (20)
            </button>
            <div class="filter-separator"></div>
            <button class="filter-btn" data-filter="distrito1" style="--filter-color: #0284c7;" onclick="window.appPresentation.filterMap('distrito1', this)" title="Distrito 1 - Norte (Compañías 1 y 2)">
              D-1 Norte
            </button>
            <button class="filter-btn" data-filter="distrito2" style="--filter-color: #8b5cf6;" onclick="window.appPresentation.filterMap('distrito2', this)" title="Distrito 2 - Sur (Compañías 3, 4 y 5)">
              D-2 Sur
            </button>
            <div class="filter-separator"></div>
            <button class="filter-btn comp-btn" data-filter="comp_1" style="--filter-color: #0284c7;" onclick="window.appPresentation.filterMap('comp_1', this)" title="Compañía 1 (Tte. Sastoque)">C-1</button>
            <button class="filter-btn comp-btn" data-filter="comp_2" style="--filter-color: #ea580c;" onclick="window.appPresentation.filterMap('comp_2', this)" title="Compañía 2 (Cap. Bohórquez)">C-2</button>
            <button class="filter-btn comp-btn" data-filter="comp_3" style="--filter-color: #10b981;" onclick="window.appPresentation.filterMap('comp_3', this)" title="Compañía 3 (Cap. Barrera)">C-3</button>
            <button class="filter-btn comp-btn" data-filter="comp_4" style="--filter-color: #eab308;" onclick="window.appPresentation.filterMap('comp_4', this)" title="Compañía 4 (Cap. Bolaños)">C-4</button>
            <button class="filter-btn comp-btn" data-filter="comp_5" style="--filter-color: #8b5cf6;" onclick="window.appPresentation.filterMap('comp_5', this)" title="Compañía 5 (Cap. Panqueva)">C-5</button>
          </div>

          <div class="gis-toolbar-controls">
            <div class="gis-search-box">
              <svg viewBox="0 0 24 24"><path d="M15.5 14h-.79l-.28-.27A6.471 6.471 0 0 0 16 9.5 6.5 6.5 0 1 0 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z"/></svg>
              <input type="text" id="gis-search-input" placeholder="Buscar estación..." oninput="window.appPresentation.searchMap(this.value)">
              <button id="gis-search-clear" class="btn-clear-search" onclick="window.appPresentation.clearGisSearch()" title="Limpiar búsqueda">&times;</button>
            </div>

            <button id="btn-gis-localities" class="btn-gis-layer-toggle" onclick="window.appPresentation.toggleLocalitiesLayer(this)" title="Mostrar u ocultar polígonos de localidades">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor"><path d="M11.99 18.54l-7.37-5.73L3 14.07l9 7 9-7-1.63-1.27-7.38 5.74zM12 16l7.36-5.73L21 9l-9-7-9 7 1.63 1.27L12 16z"/></svg>
              <span>Localidades</span>
            </button>

            <select id="gis-basemap-select" onchange="window.appPresentation.switchBasemap(this.value)" class="gis-basemap-select" title="Seleccionar mapa base">
              <option value="satellite" selected>Satélite</option>
              <option value="dark">Oscuro</option>
              <option value="streets">Calles (OSM)</option>
              <option value="esri_streets">Calles (Esri)</option>
            </select>

            <button class="btn-header btn-gis-center" onclick="window.appPresentation.resetMapView()" title="Centrar vista en Bogotá">
              <svg width="14" height="14" viewBox="0 0 24 24"><path d="M12 8c-2.21 0-4 1.79-4 4s1.79 4 4 4 4-1.79 4-4-1.79-4-4-4zm8.94 3A8.994 8.994 0 0 0 13 3.06V1h-2v2.06A8.994 8.994 0 0 0 3.06 11H1v2h2.06A8.994 8.994 0 0 0 11 20.94V23h2v-2.06A8.994 8.994 0 0 0 20.94 13H23v-2h-2.06zM12 19c-3.87 0-7-3.13-7-7s3.13-7 7-7 7 3.13 7 7-3.13 7-7 7z"/></svg>
            </button>
          </div>
        </div>

        <div id="gis-map-canvas" class="gis-map-canvas"></div>

        <div class="gis-legend-dock">
          <div class="gis-legend-title">Jurisdicción por Compañía</div>
          <div class="legend-item-row"><span class="legend-color-box" style="background: #0284c7;"></span><span>C-1 · Tte. Sastoque</span></div>
          <div class="legend-item-row"><span class="legend-color-box" style="background: #ea580c;"></span><span>C-2 · Cap. Bohórquez</span></div>
          <div class="legend-item-row"><span class="legend-color-box" style="background: #10b981;"></span><span>C-3 · Cap. Barrera</span></div>
          <div class="legend-item-row"><span class="legend-color-box" style="background: #eab308;"></span><span>C-4 · Cap. Bolaños</span></div>
          <div class="legend-item-row"><span class="legend-color-box" style="background: #8b5cf6;"></span><span>C-5 · Cap. Panqueva</span></div>
          <div class="legend-item-row"><span class="legend-color-box" style="background: #e11d48;"></span><span>Comando Central (CO)</span></div>
          <div id="gis-visible-counter" style="margin-top: 4px; padding-top: 5px; border-top: 1px solid var(--border-subtle); color: var(--emergency-gold-bright); font-weight: 700; font-family: var(--font-mono); font-size: 11px;">
            20 Estaciones visibles
          </div>
        </div>
      </div>
    `;

    return div;
  }

  /* --------------------------------------------------------------------------
     SCRUBBER INFERIOR Y TOOLTIP FLOTANTE CON CLAMPING DE BORDES
     -------------------------------------------------------------------------- */
  renderScrubber() {
    const wrapper = document.getElementById('stations-scrubber');
    if (!wrapper) return;
    wrapper.innerHTML = '';

    const homeBtn = document.createElement('button');
    homeBtn.className = 'scrubber-item scrubber-label-item';
    homeBtn.dataset.index = 0;
    homeBtn.innerHTML = `<span>Inicio</span>`;
    homeBtn.onclick = () => this.goToSlide(0);
    this.setupScrubberTooltip(homeBtn, 0);
    wrapper.appendChild(homeBtn);

    STATIONS_DATA.forEach((st, idx) => {
      const btn = document.createElement('button');
      btn.className = 'scrubber-item';
      btn.dataset.index = idx + 1;
      btn.dataset.stationId = st.id;
      btn.innerHTML = `
        <span class="scrubber-dot" style="background-color: ${st.companyColor || '#dc2626'};"></span>
        <span>${st.id}</span>
        ${st.hasBim ? '<span class="scrubber-bim-pip" title="Modelo BIM 3D disponible"></span>' : ''}
      `;
      btn.onclick = () => this.goToSlide(idx + 1);
      this.setupScrubberTooltip(btn, idx + 1);
      wrapper.appendChild(btn);
    });

    const distBtn = document.createElement('button');
    distBtn.className = 'scrubber-item scrubber-label-item';
    distBtn.dataset.index = STATIONS_DATA.length + 1;
    distBtn.innerHTML = `<span>Distribución</span>`;
    distBtn.onclick = () => this.goToSlide(STATIONS_DATA.length + 1);
    this.setupScrubberTooltip(distBtn, STATIONS_DATA.length + 1);
    wrapper.appendChild(distBtn);

    const gisBtn = document.createElement('button');
    gisBtn.className = 'scrubber-item scrubber-label-item';
    gisBtn.dataset.index = STATIONS_DATA.length + 2;
    gisBtn.innerHTML = `<span>Mapa GIS</span>`;
    gisBtn.onclick = () => this.goToSlide(STATIONS_DATA.length + 2);
    this.setupScrubberTooltip(gisBtn, STATIONS_DATA.length + 2);
    wrapper.appendChild(gisBtn);
  }

  setupScrubberTooltip(btn, idx) {
    const tooltip = document.getElementById('scrubber-floating-tooltip');
    if (!tooltip) return;

    btn.addEventListener('mouseenter', () => {
      let thumb = '', title = '', comp = '';
      if (idx === 0) {
        thumb = 'FOTOS/logo_bogota.png';
        title = 'Inicio / Portada';
        comp = 'Bomberos Bogotá &bull; Sede Distrital';
      } else if (idx <= STATIONS_DATA.length) {
        const st = STATIONS_DATA[idx - 1];
        thumb = encodeURI(st.photo);
        title = `${st.id} · ${st.name}`;
        comp = `<span style="display:inline-block; width:6px; height:6px; border-radius:50%; background:${st.companyColor || '#dc2626'};"></span> ${st.company} &bull; ${st.localityName}`;
      } else if (idx === STATIONS_DATA.length + 1) {
        thumb = 'FOTOS/DISTRIBUCION%20OPERATIVA%20DE%20ESTACIONES%20DE%20BOMBEROS.jpeg';
        title = 'Distribución Operativa';
        comp = 'Mapa Oficial por Compañías';
      } else {
        title = 'Visor Geográfico GIS';
        comp = 'Satélite + 20 Sedes Operativas';
      }

      tooltip.innerHTML = `
        ${thumb ? `<img class="scrubber-preview-thumb" src="${thumb}" alt="${title}" style="${idx === 0 ? 'object-fit:contain; padding:10px; background:#ffffff;' : ''}">` : '<div style="height:72px; background:linear-gradient(135deg,#0f172a,#1e293b); border-radius:8px; display:flex; align-items:center; justify-content:center; color:#38bdf8;"><svg width="28" height="28" viewBox="0 0 24 24" fill="currentColor"><path d="M20.5 3l-.16.03L15 5.1 9 3 3.36 4.9c-.21.07-.36.25-.36.48V20.5c0 .28.22.5.5.5l.16-.03L9 18.9l6 2.1 5.64-1.9c.21-.07.36-.25.36-.48V3.5c0-.28-.22-.5-.5-.5zM15 19l-6-2.11V5l6 2.11V19z"/></svg></div>'}
        <div class="scrubber-preview-title">${title}</div>
        <div class="scrubber-preview-comp">${comp}</div>
      `;

      const rect = btn.getBoundingClientRect();
      const halfTooltip = 104;
      const clampedX = Math.max(halfTooltip, Math.min(window.innerWidth - halfTooltip, rect.left + rect.width / 2));
      tooltip.style.left = `${clampedX}px`;
      tooltip.style.bottom = `${window.innerHeight - rect.top + 10}px`;
      tooltip.classList.add('visible');
    });

    btn.addEventListener('mouseleave', () => {
      tooltip.classList.remove('visible');
    });
  }

  /* --------------------------------------------------------------------------
     MODALES: DIRECTORIO FILTRABLE, LIGHTBOX, BIM, INFRA Y ATAJOS
     -------------------------------------------------------------------------- */
  setGridFilter(filterKey, btnEl) {
    this.playSound('click');
    this.gridFilter = filterKey;
    document.querySelectorAll('#grid-filter-pills .filter-btn').forEach(b => b.classList.remove('active'));
    if (btnEl) btnEl.classList.add('active');
    this.renderGridModal();
  }

  filterGridModal() {
    this.renderGridModal();
  }

  renderGridModal() {
    const gridContainer = document.getElementById('grid-modal-stations');
    if (!gridContainer) return;
    gridContainer.innerHTML = '';

    const searchInput = document.getElementById('grid-search-input');
    const query = (searchInput ? searchInput.value : '').toLowerCase().trim();

    let count = 0;
    STATIONS_DATA.forEach((st, idx) => {
      let matchFilter = true;
      if (this.gridFilter === 'd1') {
        matchFilter = (st.district && st.district.includes('Distrito 1')) || st.companyNum === 1 || st.companyNum === 2;
      } else if (this.gridFilter === 'd2') {
        matchFilter = (st.district && st.district.includes('Distrito 2')) || st.companyNum >= 3;
      } else if (this.gridFilter.startsWith('c')) {
        const compNum = parseInt(this.gridFilter.slice(1), 10);
        matchFilter = st.companyNum === compNum;
      } else if (this.gridFilter === 'bim') {
        matchFilter = !!st.hasBim;
      }

      let matchQuery = true;
      if (query) {
        const haystack = `${st.id} ${st.name} ${st.subtitle || ''} ${st.address} ${st.locality} ${st.neighborhood || ''} ${st.chip || ''} ${st.company}`.toLowerCase();
        matchQuery = haystack.includes(query);
      }

      if (!matchFilter || !matchQuery) return;
      count++;

      const card = document.createElement('div');
      card.className = 'grid-station-card';
      card.style.setProperty('--card-color', st.companyColor || '#dc2626');
      card.innerHTML = `
        <div class="grid-station-thumb-wrap">
          <img class="grid-station-thumb" src="${encodeURI(st.photo)}" alt="${st.name}" loading="lazy">
          <span class="grid-station-badge-overlay">${st.id}</span>
          ${st.hasBim ? '<span class="grid-station-bim-tag">BIM 3D</span>' : ''}
        </div>
        <div class="grid-station-info">
          <div class="grid-station-title">${st.name}</div>
          <div class="grid-station-loc">${st.localityName} &bull; ${st.neighborhood || 'Bogotá'}</div>
          <div class="grid-station-comp">${st.company} &bull; ${st.companyLeader}</div>
        </div>
      `;
      card.onclick = () => {
        this.closeModals();
        this.goToSlide(idx + 1);
      };
      gridContainer.appendChild(card);
    });

    if (count === 0) {
      gridContainer.innerHTML = `<div class="grid-empty-state">No se encontraron estaciones que coincidan con el filtro o búsqueda actual.</div>`;
    }
  }

  openLightbox(imgSrc, title, subtitle) {
    this.playSound('click');
    const overlay = document.getElementById('lightbox-modal');
    if (!overlay) return;

    this.isLightboxOpen = true;

    let foundIndex = this.lightboxGallery.findIndex(item => {
      if (!item.src || !imgSrc) return false;
      const norm = s => decodeURI(s).replace(/^.*[\\\/]/, '').toLowerCase();
      return norm(item.src) === norm(imgSrc);
    });

    if (foundIndex === -1 && title) {
      foundIndex = this.lightboxGallery.findIndex(item => item.title.includes(title) || title.includes(item.title));
    }

    this.currentLightboxIndex = foundIndex !== -1 ? foundIndex : -1;
    this.updateLightboxView(imgSrc, title, subtitle);
    overlay.classList.add('active');
  }

  nextLightbox() {
    if (this.lightboxGallery.length === 0) return;
    this.playSound('click');
    this.currentLightboxIndex = this.currentLightboxIndex >= 0
      ? (this.currentLightboxIndex + 1) % this.lightboxGallery.length
      : 0;
    const item = this.lightboxGallery[this.currentLightboxIndex];
    this.updateLightboxView(item.src, item.title, item.subtitle);
  }

  prevLightbox() {
    if (this.lightboxGallery.length === 0) return;
    this.playSound('click');
    this.currentLightboxIndex = this.currentLightboxIndex >= 0
      ? (this.currentLightboxIndex - 1 + this.lightboxGallery.length) % this.lightboxGallery.length
      : this.lightboxGallery.length - 1;
    const item = this.lightboxGallery[this.currentLightboxIndex];
    this.updateLightboxView(item.src, item.title, item.subtitle);
  }

  updateLightboxView(imgSrc, title, subtitle) {
    const img = document.getElementById('lightbox-image');
    const caption = document.getElementById('lightbox-caption');
    const subcaption = document.getElementById('lightbox-subcaption');
    const counterBadge = document.getElementById('lightbox-counter-badge');

    let currentSrc = imgSrc;
    let currentTitle = title;
    let currentSubtitle = subtitle;

    if (this.currentLightboxIndex >= 0 && this.lightboxGallery[this.currentLightboxIndex]) {
      const item = this.lightboxGallery[this.currentLightboxIndex];
      currentSrc = item.src;
      currentTitle = item.title;
      currentSubtitle = item.subtitle;
      if (counterBadge) {
        const pad = n => n.toString().padStart(2, '0');
        counterBadge.textContent = `Foto ${pad(this.currentLightboxIndex + 1)} / ${pad(this.lightboxGallery.length)}`;
      }
    } else if (counterBadge) {
      counterBadge.textContent = 'Mapa Oficial';
    }

    if (img) {
      img.style.opacity = '0.3';
      img.style.transform = 'scale(0.98)';
      img.src = encodeURI(currentSrc);
      setTimeout(() => {
        img.style.opacity = '1';
        img.style.transform = 'scale(1)';
      }, 90);
    }
    if (caption) caption.textContent = currentTitle || '';
    if (subcaption) subcaption.textContent = currentSubtitle || '';
  }

  openGridModal() {
    this.playSound('click');
    this.closeModals();
    const overlay = document.getElementById('grid-overview-modal');
    if (overlay) {
      overlay.classList.add('active');
      const input = document.getElementById('grid-search-input');
      if (input) setTimeout(() => input.focus(), 120);
    }
  }

  openInfraModal() {
    this.playSound('click');
    this.closeModals();
    const overlay = document.getElementById('infra-modal');
    if (overlay) overlay.classList.add('active');
  }

  openShortcutsModal() {
    this.playSound('click');
    this.closeModals();
    const overlay = document.getElementById('shortcuts-modal');
    if (overlay) overlay.classList.add('active');
  }

  openBimModal(stationId = 'B-8') {
    this.playSound('click');
    this.closeModals();
    const overlay = document.getElementById('bim-modal');
    const iframe = document.getElementById('bim-viewer-frame');
    if (iframe) {
      const targetSrc = 'BIM%20aplicacion/B8_Bosa_visor_3D.html?embed=1';
      if (!iframe.src || !iframe.src.includes('B8_Bosa_visor_3D.html')) {
        iframe.src = targetSrc;
      }
    }
    if (overlay) overlay.classList.add('active');
  }

  loadBimStation(stationId) {
    this.playSound('click');
    const iframe = document.getElementById('bim-viewer-frame');
    if (iframe && stationId === 'B-8') {
      iframe.src = 'BIM%20aplicacion/B8_Bosa_visor_3D.html?embed=1';
    }
  }

  hasActiveModal() {
    return !!document.querySelector('.modal-overlay.active');
  }

  closeModals() {
    this.isLightboxOpen = false;
    document.querySelectorAll('.modal-overlay').forEach(m => m.classList.remove('active'));
  }

  /* --------------------------------------------------------------------------
     CONTROLADOR DE FOTOGRAFÍA Y GOOGLE STREET VIEW 360°
     -------------------------------------------------------------------------- */
  setPhotoViewMode(stationId, mode) {
    this.playSound('click');
    const photoBg = document.getElementById(`photo-bg-${stationId}`);
    const photoImg = document.getElementById(`photo-img-${stationId}`);
    const streetWrap = document.getElementById(`street-container-${stationId}`);
    const streetIframe = document.getElementById(`street-iframe-${stationId}`);
    const btnPhoto = document.getElementById(`btn-mode-photo-${stationId}`);
    const btnStreet = document.getElementById(`btn-mode-street-${stationId}`);
    const btnZoom = document.getElementById(`btn-photo-zoom-${stationId}`);
    const btnExt = document.getElementById(`btn-street-external-${stationId}`);

    if (mode === 'street') {
      if (photoBg) photoBg.style.display = 'none';
      if (photoImg) photoImg.style.display = 'none';
      if (streetWrap) streetWrap.style.display = 'flex';

      if (streetIframe && (!streetIframe.src || streetIframe.src === '' || streetIframe.src === window.location.href)) {
        streetIframe.src = streetIframe.dataset.src;
      }

      if (btnPhoto) btnPhoto.classList.remove('active');
      if (btnStreet) btnStreet.classList.add('active');
      if (btnZoom) btnZoom.style.display = 'none';
      if (btnExt) btnExt.style.display = 'inline-flex';
    } else {
      if (photoBg) photoBg.style.display = 'block';
      if (photoImg) photoImg.style.display = 'block';
      if (streetWrap) streetWrap.style.display = 'none';

      if (btnPhoto) btnPhoto.classList.add('active');
      if (btnStreet) btnStreet.classList.remove('active');
      if (btnZoom) btnZoom.style.display = 'inline-flex';
      if (btnExt) btnExt.style.display = 'none';
    }
  }

  /* --------------------------------------------------------------------------
     SELECTOR DUAL B-7 FERIAS
     -------------------------------------------------------------------------- */
  switchB7Photo(type) {
    this.playSound('click');
    const img = document.getElementById('photo-img-B-7');
    const bg = document.getElementById('photo-bg-B-7');
    const caption = document.getElementById('photo-caption-B-7');
    const address = document.getElementById('data-address-B-7');
    const btnAntigua = document.getElementById('b7-btn-antigua');
    const btnActual = document.getElementById('b7-btn-actual');
    const streetIframe = document.getElementById('street-iframe-B-7');
    const btnExt = document.getElementById('btn-street-external-B-7');

    const st = STATIONS_DATA.find(s => s.id === 'B-7');
    const latAntigua = (st && st.latAntigua) || 4.67389;
    const lonAntigua = (st && st.lonAntigua) || -74.08861;
    const latActual = (st && st.latActual) || 4.696661;
    const lonActual = (st && st.lonActual) || -74.095638;

    if (type === 'antigua') {
      const src = encodeURI('FOTOS/B7 ANTIGUA FERIAS.jpg');
      if (img) img.src = src;
      if (bg) bg.src = src;
      if (caption) caption.textContent = 'Predio Histórico Propio (Carrera 69J # 72-61) destinado a demolición total para la construcción de la nueva Estación Ferias.';
      if (address) address.textContent = 'Carrera 69J No. 72 - 61 (Predio Histórico / Futura Nueva Sede)';
      if (btnAntigua) btnAntigua.classList.add('active');
      if (btnActual) btnActual.classList.remove('active');

      const streetSrc = `https://maps.google.com/maps?q=&layer=c&cbll=${latAntigua},${lonAntigua}&cbp=11,0,0,0,0&output=svembed`;
      if (streetIframe) {
        streetIframe.dataset.src = streetSrc;
        if (streetIframe.src && streetIframe.src !== '' && streetIframe.src !== window.location.href) {
          streetIframe.src = streetSrc;
        }
      }
      if (btnExt) {
        btnExt.href = `https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${latAntigua},${lonAntigua}`;
      }
    } else {
      const src = encodeURI('FOTOS/B7 FERIAS ACTUAL.jpeg');
      if (img) img.src = src;
      if (bg) bg.src = src;
      if (caption) caption.textContent = 'Sede Operativa Actual en Arrendamiento (Calle 77A # 77-36), donde opera el personal activo y las máquinas de Bomberos.';
      if (address) address.textContent = 'Calle 77A No. 77 - 36 (Sede Operativa en Arrendamiento)';
      if (btnAntigua) btnAntigua.classList.remove('active');
      if (btnActual) btnActual.classList.add('active');

      const streetSrc = `https://maps.google.com/maps?q=&layer=c&cbll=${latActual},${lonActual}&cbp=11,0,0,0,0&output=svembed`;
      if (streetIframe) {
        streetIframe.dataset.src = streetSrc;
        if (streetIframe.src && streetIframe.src !== '' && streetIframe.src !== window.location.href) {
          streetIframe.src = streetSrc;
        }
      }
      if (btnExt) {
        btnExt.href = `https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${latActual},${lonActual}`;
      }
    }
  }

  /* --------------------------------------------------------------------------
     NAVEGACIÓN Y TRANSICIONES
     -------------------------------------------------------------------------- */
  goToSlide(index, animate = true) {
    if (index < 0) index = 0;
    if (index >= this.totalSlides) index = this.totalSlides - 1;
    if (index === this.currentSlideIndex && animate) return;

    const previousIndex = this.currentSlideIndex;
    const direction = index > previousIndex ? 'right' : 'left';
    this.currentSlideIndex = index;

    if (animate) this.playSound('slide');

    this.slides.forEach((slide, idx) => {
      slide.classList.remove('active', 'slide-in-right', 'slide-in-left');
      if (idx === index) {
        slide.classList.add('active');
        if (animate && idx !== this.totalSlides - 1) {
          slide.classList.add(direction === 'right' ? 'slide-in-right' : 'slide-in-left');
        }
      }
    });

    const currentSlide = this.slides[index];
    const headerTitle = document.getElementById('header-slide-title');
    const headerCounter = document.getElementById('header-slide-counter');
    if (headerTitle) {
      headerTitle.textContent = currentSlide.dataset.title || 'Bomberos Bogotá';
    }
    if (headerCounter) {
      const pad = n => n.toString().padStart(2, '0');
      headerCounter.textContent = `${pad(index + 1)} / ${pad(this.totalSlides)}`;
    }

    document.querySelectorAll('.scrubber-item').forEach(btn => {
      const isCurrent = parseInt(btn.dataset.index, 10) === index;
      btn.classList.toggle('active', isCurrent);
      if (isCurrent) {
        btn.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
      }
    });

    if (index === this.totalSlides - 1) {
      this.initGisViewer();
    }

    if (this.isAutoplay) {
      this.resetAutoplayProgress();
    }
  }

  nextSlide() {
    if (this.currentSlideIndex < this.totalSlides - 1) {
      this.goToSlide(this.currentSlideIndex + 1);
    } else {
      this.goToSlide(0);
    }
  }

  prevSlide() {
    if (this.currentSlideIndex > 0) {
      this.goToSlide(this.currentSlideIndex - 1);
    }
  }

  goToStation(stationId) {
    const targetIdx = STATIONS_DATA.findIndex(s => s.id === stationId);
    if (targetIdx !== -1) {
      this.goToSlide(targetIdx + 1);
    }
  }

  viewStationOnMap(stationId) {
    this.goToSlide(this.totalSlides - 1);
    setTimeout(() => {
      if (this.gisViewer) {
        this.gisViewer.zoomToStation(stationId);
      }
    }, 360);
  }

  viewCompanyOnMap(companyFilterKey) {
    this.goToSlide(this.totalSlides - 1);
    setTimeout(() => {
      const btn = document.querySelector(`#gis-filters-group .filter-btn[data-filter="${companyFilterKey}"]`);
      this.filterMap(companyFilterKey, btn);
    }, 360);
  }

  /* --------------------------------------------------------------------------
     VISOR GIS
     -------------------------------------------------------------------------- */
  initGisViewer() {
    if (!this.gisViewer) {
      this.gisViewer = new BomberosMapViewer('gis-map-canvas');
      this.gisViewer.init();
    } else {
      setTimeout(() => {
        this.gisViewer.map.invalidateSize();
      }, 250);
    }
  }

  filterMap(criteria, buttonEl) {
    this.playSound('click');
    document.querySelectorAll('#gis-filters-group .filter-btn').forEach(btn => btn.classList.remove('active'));
    if (buttonEl) buttonEl.classList.add('active');
    if (this.gisViewer) {
      this.gisViewer.filterStations(criteria);
    }
  }

  searchMap(query) {
    const clearBtn = document.getElementById('gis-search-clear');
    if (clearBtn) {
      clearBtn.style.display = (query && query.trim().length > 0) ? 'inline-flex' : 'none';
    }
    if (this.gisViewer) {
      this.gisViewer.search(query);
    }
  }

  clearGisSearch() {
    this.playSound('click');
    const input = document.getElementById('gis-search-input');
    if (input) {
      input.value = '';
      input.focus();
    }
    this.searchMap('');
  }

  switchBasemap(type) {
    this.playSound('click');
    if (this.gisViewer) {
      this.gisViewer.switchBasemap(type);
    }
  }

  toggleLocalitiesLayer(btnEl) {
    this.playSound('click');
    if (this.gisViewer) {
      const visible = this.gisViewer.toggleLocalities();
      if (btnEl) btnEl.classList.toggle('off', !visible);
    }
  }

  resetMapView() {
    this.playSound('click');
    if (this.gisViewer) {
      this.gisViewer.resetView();
    }
  }

  /* --------------------------------------------------------------------------
     MODO PRESENTACIÓN AUTOMÁTICA (AUTOPLAY)
     -------------------------------------------------------------------------- */
  toggleAutoplay() {
    this.isAutoplay = !this.isAutoplay;
    this.playSound('click');
    const btn = document.getElementById('btn-autoplay-toggle');
    const bar = document.getElementById('autoplay-progress-bar');

    if (this.isAutoplay) {
      if (btn) {
        btn.classList.add('active');
        btn.innerHTML = `
          <svg viewBox="0 0 24 24"><path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z"/></svg>
          <span>Pausa</span>
        `;
        btn.title = 'Pausar Presentación Automática (P)';
      }
      this.startAutoplayTimer();
    } else {
      if (btn) {
        btn.classList.remove('active');
        btn.innerHTML = `
          <svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg>
          <span>Auto</span>
        `;
        btn.title = 'Reproducción Automática (P)';
      }
      this.stopAutoplayTimer();
      if (bar) bar.style.width = '0%';
    }
  }

  startAutoplayTimer() {
    this.stopAutoplayTimer();
    this.autoplayProgress = 0;
    const intervalStep = 100;
    const increment = (intervalStep / this.autoplayDuration) * 100;
    const bar = document.getElementById('autoplay-progress-bar');

    this.autoplayProgressTimer = setInterval(() => {
      if (this.hasActiveModal()) return; // Pausa silenciosa mientras hay un modal abierto
      this.autoplayProgress += increment;
      if (bar) bar.style.width = `${Math.min(this.autoplayProgress, 100)}%`;

      if (this.autoplayProgress >= 100) {
        this.nextSlide();
        this.autoplayProgress = 0;
      }
    }, intervalStep);
  }

  resetAutoplayProgress() {
    this.autoplayProgress = 0;
    const bar = document.getElementById('autoplay-progress-bar');
    if (bar) bar.style.width = '0%';
  }

  stopAutoplayTimer() {
    if (this.autoplayProgressTimer) {
      clearInterval(this.autoplayProgressTimer);
      this.autoplayProgressTimer = null;
    }
  }

  /* --------------------------------------------------------------------------
     PANTALLA COMPLETA
     -------------------------------------------------------------------------- */
  toggleFullscreen() {
    this.playSound('click');
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {});
    } else if (document.exitFullscreen) {
      document.exitFullscreen();
    }
  }

  /* --------------------------------------------------------------------------
     EVENTOS DE TECLADO, GESTOS TÁCTILES Y OVERLAYS
     -------------------------------------------------------------------------- */
  bindEvents() {
    window.addEventListener('keydown', (e) => {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT' || e.target.tagName === 'TEXTAREA') {
        if (e.key === 'Escape') {
          e.target.blur();
          this.closeModals();
        }
        return;
      }

      if (this.isLightboxOpen) {
        if (e.key === 'ArrowRight') {
          e.preventDefault();
          this.nextLightbox();
          return;
        }
        if (e.key === 'ArrowLeft') {
          e.preventDefault();
          this.prevLightbox();
          return;
        }
        if (e.key === 'Escape') {
          e.preventDefault();
          this.closeModals();
          return;
        }
      }

      // Si hay otro modal activo, solo permitir Escape
      if (this.hasActiveModal()) {
        if (e.key === 'Escape') {
          e.preventDefault();
          this.closeModals();
        }
        return;
      }

      switch (e.key) {
        case 'ArrowRight':
        case 'PageDown':
        case ' ':
          e.preventDefault();
          this.nextSlide();
          break;
        case 'ArrowLeft':
        case 'PageUp':
          e.preventDefault();
          this.prevSlide();
          break;
        case 'Home':
        case 'h':
        case 'H':
          this.goToSlide(0);
          break;
        case 'End':
          this.goToSlide(this.totalSlides - 1);
          break;
        case 'f':
        case 'F':
          this.toggleFullscreen();
          break;
        case 'g':
        case 'G':
          this.openGridModal();
          break;
        case 'b':
        case 'B':
          this.openBimModal('B-8');
          break;
        case 'i':
        case 'I':
          this.openInfraModal();
          break;
        case 'm':
        case 'M':
          this.goToSlide(this.totalSlides - 1);
          break;
        case 'd':
        case 'D':
          this.goToSlide(this.totalSlides - 2);
          break;
        case 'p':
        case 'P':
          this.toggleAutoplay();
          break;
        case 's':
        case 'S':
          this.toggleSound();
          break;
        case '?':
          this.openShortcutsModal();
          break;
        case 'Escape':
          this.closeModals();
          break;
      }
    });

    // Gestos táctiles en viewport
    let touchStartX = 0;
    let touchStartY = 0;
    const viewport = document.getElementById('presentation-viewport');
    if (viewport) {
      viewport.addEventListener('touchstart', (e) => {
        if (!e.touches || e.touches.length === 0) return;
        if (e.target.closest('#gis-map-canvas') || e.target.closest('input') || e.target.closest('select')) return;
        touchStartX = e.touches[0].clientX;
        touchStartY = e.touches[0].clientY;
      }, { passive: true });

      viewport.addEventListener('touchend', (e) => {
        if (!e.changedTouches || e.changedTouches.length === 0) return;
        if (e.target.closest('#gis-map-canvas') || e.target.closest('input') || e.target.closest('select')) return;
        const diffX = e.changedTouches[0].clientX - touchStartX;
        const diffY = e.changedTouches[0].clientY - touchStartY;

        if (Math.abs(diffX) > 50 && Math.abs(diffX) > Math.abs(diffY) * 1.4) {
          if (diffX < 0) this.nextSlide();
          else this.prevSlide();
        }
      }, { passive: true });
    }

    // Gestos táctiles en Lightbox
    const lightboxModal = document.getElementById('lightbox-modal');
    if (lightboxModal) {
      lightboxModal.addEventListener('touchstart', (e) => {
        if (!e.touches || e.touches.length === 0) return;
        touchStartX = e.touches[0].clientX;
        touchStartY = e.touches[0].clientY;
      }, { passive: true });

      lightboxModal.addEventListener('touchend', (e) => {
        if (!e.changedTouches || e.changedTouches.length === 0) return;
        const diffX = e.changedTouches[0].clientX - touchStartX;
        const diffY = e.changedTouches[0].clientY - touchStartY;

        if (Math.abs(diffX) > 40 && Math.abs(diffX) > Math.abs(diffY) * 1.3) {
          if (diffX < 0) this.nextLightbox();
          else this.prevLightbox();
        }
      }, { passive: true });
    }

    // Cerrar modales al hacer clic fuera
    document.querySelectorAll('.modal-overlay').forEach(overlay => {
      overlay.addEventListener('click', (e) => {
        if (e.target === overlay) {
          this.closeModals();
        }
      });
    });
  }
}

window.addEventListener('DOMContentLoaded', () => {
  window.appPresentation = new BomberosApp();
});
