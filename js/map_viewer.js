/**
 * ============================================================================
 * MAP VIEWER - CUERPO OFICIAL BOMBEROS DE BOGOTÁ
 * Módulo GIS Interactivo basado en Leaflet para visualización de estaciones,
 * polígonos de localidades y áreas operativas por compañía.
 * 100% Open Basemaps (Sin requerimiento de API Key).
 * ============================================================================
 */

class BomberosMapViewer {
  constructor(mapContainerId) {
    this.mapContainerId = mapContainerId;
    this.map = null;
    this.localitiesLayer = null;
    this.localitiesVisible = true;
    this.stationsLayerGroup = null;
    this.markersMap = new Map();
    this.currentFilter = 'all';
    this.searchQuery = '';
    this.baseLayers = {};
    this.activeBasemapKey = 'satellite';
    this.isInitialized = false;

    this.bogotaBounds = L.latLngBounds(
      [4.4900, -74.2400],
      [4.7700, -74.0100]
    );
  }

  init() {
    if (this.isInitialized) return;
    const container = document.getElementById(this.mapContainerId);
    if (!container) return;

    this.map = L.map(this.mapContainerId, {
      center: [4.6350, -74.1100],
      zoom: 11,
      minZoom: 9,
      maxZoom: 18,
      zoomControl: false
    });

    L.control.zoom({ position: 'bottomleft' }).addTo(this.map);

    // 1. Capas base gratuitas (sin API Key)
    const esriDark = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}', {
      attribution: 'Esri, HERE, DeLorme &copy; OpenStreetMap',
      maxZoom: 16
    });

    const esriDarkLabels = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}', {
      maxZoom: 16,
      pane: 'shadowPane'
    });

    const osmTiles = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      maxZoom: 19
    });

    const esriSatellite = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {
      attribution: 'Esri, Maxar, Earthstar Geographics',
      maxZoom: 18
    });

    const esriSatelliteLabels = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}', {
      maxZoom: 18,
      pane: 'shadowPane'
    });

    const esriStreets = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}', {
      attribution: 'Esri, DeLorme, NAVTEQ, USGS',
      maxZoom: 18
    });

    this.baseLayers = {
      satellite: L.layerGroup([esriSatellite, esriSatelliteLabels]),
      dark: L.layerGroup([esriDark, esriDarkLabels]),
      streets: osmTiles,
      esri_streets: esriStreets
    };

    // Agregar satélite predeterminado a través del LayerGroup para conmutación limpia
    this.baseLayers.satellite.addTo(this.map);
    this.activeBasemapKey = 'satellite';

    // 2. Polígonos de Localidades
    this.setupLocalitiesLayer();

    // 3. Marcadores de Estaciones
    this.setupStationsLayer();

    // 4. Encuadre inicial de Bogotá urbana
    this.map.fitBounds(this.bogotaBounds, { padding: [25, 25] });
    this.isInitialized = true;

    setTimeout(() => {
      this.map.invalidateSize();
      this.map.fitBounds(this.bogotaBounds, { padding: [25, 25] });
    }, 320);
  }

  setupLocalitiesLayer() {
    if (typeof LOCALIDADES_GEOJSON === 'undefined') return;

    this.localitiesLayer = L.geoJSON(LOCALIDADES_GEOJSON, {
      style: (feature) => {
        const props = feature.properties || {};
        const color = props.color || '#3b82f6';
        return {
          fillColor: color,
          fillOpacity: 0.28,
          color: '#ffffff',
          weight: 1.5,
          opacity: 0.8
        };
      },
      onEachFeature: (feature, layer) => {
        const p = feature.properties || {};
        const tooltipHtml = `
          <div style="font-size: 11.5px; color: #f8fafc; min-width: 185px; line-height: 1.45;">
            <div style="font-size: 13px; font-weight: 800; color: #fbbf24; border-bottom: 1px solid rgba(148,163,184,0.25); padding-bottom: 4px; margin-bottom: 5px;">
              ${p.nombre || 'Localidad'}
            </div>
            <div><span style="color:#94a3b8;">Distrito:</span> ${p.distrito || 'N/A'}</div>
            <div><span style="color:#94a3b8;">Compañía:</span> <span style="color:${p.color || '#fff'}; font-weight:700;">${p.compania || 'N/A'}</span></div>
            <div><span style="color:#94a3b8;">Comandante:</span> ${p.lider || 'N/A'}</div>
            <div style="margin-top: 3px;"><span style="color:#94a3b8;">Estaciones:</span> <b>${p.estaciones || 'N/A'}</b></div>
          </div>
        `;
        layer.bindTooltip(tooltipHtml, {
          sticky: true,
          className: 'custom-gis-tooltip',
          direction: 'auto'
        });

        layer.on({
          mouseover: (e) => {
            const l = e.target;
            l.setStyle({
              fillOpacity: 0.5,
              weight: 2.5,
              color: '#ffffff'
            });
            if (!L.Browser.ie && !L.Browser.opera && !L.Browser.edge) {
              l.bringToFront();
            }
          },
          mouseout: () => {
            this.updateLayerStyles();
          }
        });
      }
    }).addTo(this.map);
  }

  toggleLocalities() {
    if (!this.localitiesLayer) return false;
    this.localitiesVisible = !this.localitiesVisible;
    if (this.localitiesVisible) {
      this.localitiesLayer.addTo(this.map);
    } else {
      this.map.removeLayer(this.localitiesLayer);
    }
    return this.localitiesVisible;
  }

  setupStationsLayer() {
    if (typeof STATIONS_DATA === 'undefined') return;

    this.stationsLayerGroup = L.layerGroup().addTo(this.map);

    STATIONS_DATA.forEach((st) => {
      const isCO = st.id === 'CO';
      const markerColor = st.companyColor || '#dc2626';

      const customIcon = L.divIcon({
        className: 'fire-custom-marker',
        html: `
          <div class="marker-inner-shield" style="background: ${markerColor}; ${isCO ? 'box-shadow: 0 0 14px #e11d48; border-color: #fde047;' : ''}${st.hasBim ? 'box-shadow: 0 0 14px rgba(245,158,11,0.75); border-color: #fbbf24;' : ''}">
            <span>${st.id}</span>
          </div>
        `,
        iconSize: [36, 36],
        iconAnchor: [18, 18],
        popupAnchor: [0, -20]
      });

      const marker = L.marker([st.lat, st.lon], {
        icon: customIcon,
        zIndexOffset: isCO ? 350 : (st.hasBim ? 200 : 0)
      });

      const popupContent = `
        <div class="gis-popup-card">
          <div class="gis-popup-media">
            <img src="${encodeURI(st.photo)}" alt="${st.name}">
            <span class="gis-popup-id">${st.id}</span>
            <span class="gis-popup-comp" style="background: ${markerColor};">${st.company}</span>
          </div>
          <div class="gis-popup-body">
            <h4 class="gis-popup-title">${st.name}</h4>
            ${st.subtitle ? `<div class="gis-popup-sub">${st.subtitle}</div>` : ''}
            <div class="gis-popup-meta">
              <div><b>Dirección:</b> ${st.address}</div>
              <div><b>Localidad:</b> ${st.locality}</div>
              <div><b>Comandante:</b> ${st.companyLeader}</div>
            </div>
            <div class="gis-popup-actions">
              <button class="gis-popup-btn" onclick="window.appPresentation.goToStation('${st.id}')">
                <span>Ver Ficha Técnica Completa</span> &rarr;
              </button>
              ${st.hasBim ? `
                <button class="gis-popup-btn gis-popup-btn-bim" onclick="window.appPresentation.openBimModal('${st.id}')">
                  <span>Explorar Modelo BIM 3D</span>
                </button>
              ` : ''}
            </div>
          </div>
        </div>
      `;

      marker.bindPopup(popupContent, {
        maxWidth: 285,
        closeButton: true,
        autoPan: true,
        autoPanPaddingTopLeft: L.point(20, 78),
        autoPanPaddingBottomRight: L.point(230, 32)
      });
      marker.stationData = st;

      this.stationsLayerGroup.addLayer(marker);
      this.markersMap.set(st.id, marker);
    });
  }

  filterStations(criteria) {
    this.currentFilter = criteria;
    this.applyFilters();
  }

  search(query) {
    this.searchQuery = (query || '').toLowerCase().trim();
    this.applyFilters();
  }

  updateLayerStyles() {
    if (!this.localitiesLayer) return;

    this.localitiesLayer.eachLayer((layer) => {
      const p = layer.feature.properties || {};
      let isDimmed = false;

      if (this.currentFilter === 'distrito1') {
        isDimmed = p.distritoId !== 'distrito1';
      } else if (this.currentFilter === 'distrito2') {
        isDimmed = p.distritoId !== 'distrito2';
      } else if (this.currentFilter.startsWith('comp_')) {
        const compNum = parseInt(this.currentFilter.replace('comp_', ''), 10);
        isDimmed = p.companiaNum !== compNum;
      }

      layer.setStyle({
        fillColor: p.color || '#3b82f6',
        fillOpacity: isDimmed ? 0.07 : 0.3,
        color: isDimmed ? 'rgba(255,255,255,0.2)' : '#ffffff',
        weight: isDimmed ? 1 : 1.6,
        opacity: isDimmed ? 0.3 : 0.85
      });
    });
  }

  applyFilters() {
    if (!this.stationsLayerGroup) return;

    let visibleCount = 0;
    const bounds = L.latLngBounds([]);

    this.markersMap.forEach((marker) => {
      const st = marker.stationData;
      let matchesFilter = true;

      if (this.currentFilter === 'distrito1') {
        matchesFilter = (st.district && st.district.includes('Distrito 1')) || (st.companyNum === 1 || st.companyNum === 2);
      } else if (this.currentFilter === 'distrito2') {
        matchesFilter = (st.district && st.district.includes('Distrito 2')) || (st.companyNum >= 3);
      } else if (this.currentFilter.startsWith('comp_')) {
        const compNum = parseInt(this.currentFilter.replace('comp_', ''), 10);
        matchesFilter = st.companyNum === compNum;
      }

      let matchesSearch = true;
      if (this.searchQuery) {
        const text = `${st.id} ${st.name} ${st.subtitle || ''} ${st.address} ${st.locality} ${st.neighborhood || ''}`.toLowerCase();
        matchesSearch = text.includes(this.searchQuery);
      }

      if (matchesFilter && matchesSearch) {
        if (!this.stationsLayerGroup.hasLayer(marker)) {
          this.stationsLayerGroup.addLayer(marker);
        }
        bounds.extend(marker.getLatLng());
        visibleCount++;
      } else {
        if (this.stationsLayerGroup.hasLayer(marker)) {
          this.stationsLayerGroup.removeLayer(marker);
        }
      }
    });

    this.updateLayerStyles();

    const counterEl = document.getElementById('gis-visible-counter');
    if (counterEl) {
      if (visibleCount === 1) {
        counterEl.textContent = '1 Estación activa';
      } else if (visibleCount === 0) {
        counterEl.textContent = '0 Estaciones (sin coincidencias)';
      } else {
        counterEl.textContent = `${visibleCount} Estaciones visibles`;
      }
    }

    if ((this.currentFilter !== 'all' || this.searchQuery) && visibleCount > 0 && bounds.isValid()) {
      this.map.fitBounds(bounds, { padding: [60, 60], maxZoom: 14, animate: true });
    } else if (this.currentFilter === 'all' && !this.searchQuery) {
      this.resetView();
    }
  }

  switchBasemap(type) {
    if (!this.baseLayers[type]) return;
    Object.keys(this.baseLayers).forEach(k => {
      if (this.map.hasLayer(this.baseLayers[k])) {
        this.map.removeLayer(this.baseLayers[k]);
      }
    });
    this.baseLayers[type].addTo(this.map);
    this.activeBasemapKey = type;
  }

  zoomToStation(stationId) {
    const marker = this.markersMap.get(stationId);
    if (marker) {
      this.map.invalidateSize();
      this.map.setView(marker.getLatLng(), 15, { animate: true });
      setTimeout(() => {
        marker.openPopup();
      }, 350);
    }
  }

  resetView() {
    this.map.invalidateSize();
    this.map.fitBounds(this.bogotaBounds, { padding: [25, 25], animate: true });
  }
}

window.BomberosMapViewer = BomberosMapViewer;
