import React from './wp-element-react.js';
import { createRoot } from './wp-element-dom.js';
import App from './App.js';

if (typeof window !== 'undefined') {
    window.addEventListener('unhandledrejection', (event) => {
        const msg = event?.reason?.message || String(event?.reason || '');
        if (msg.includes('WebSocket closed without opened') ||
            msg.includes('failed to connect to websocket')) {
            event.preventDefault();
        }
    }, true);
}

// Each WordPress shortcode gets an independent React mount but uses the same
// administrator-owned database workspace and REST API.
if (typeof document !== 'undefined') {
    document.querySelectorAll('.vlrs-app-root[data-vlrs-app]').forEach((node) => {
        if (node.dataset.vlrsMounted === '1') return;
        node.dataset.vlrsMounted = '1';
        const allowedSections = ['dashboard', 'galleries', 'library', 'taxonomy', 'rankings', 'tournaments', 'criteria', 'favorites', 'settings'];
        const requestedSection = node.dataset.vlrsSection || 'dashboard';
        const initialSection = allowedSections.includes(requestedSection) ? requestedSection : 'dashboard';
        const allowedSettingsTabs = ['general', 'appearance', 'preferences', 'ai_settings', 'backup', 'import_prefs', 'ranking_prefs', 'export_import', 'backup_history'];
        const requestedSettingsTab = node.dataset.vlrsSettingsTab || 'general';
        const initialSettingsTab = allowedSettingsTabs.includes(requestedSettingsTab) ? requestedSettingsTab : 'general';
        const importTab = node.dataset.vlrsImportTab || 'direct_upload';
        try {
            createRoot(node).render(React.createElement(App, {
                appRoot: node,
                initialSection,
                focusMode: node.dataset.vlrsFocus === '1',
                initialSettingsTab,
                autoOpenImport: node.dataset.vlrsAutoOpenImport === '1',
                initialImportTab: importTab,
            }));
        } catch (error) {
            console.error('VLRS could not mount the application:', error);
            node.dataset.vlrsMounted = 'error';
            node.innerHTML = '<div class="vlrs-loading-fallback" role="alert"><strong>Visual Library could not start.</strong><br>Refresh this page. If the problem continues, open your browser console and share the VLRS error with your site administrator.</div>';
        }
    });
}
