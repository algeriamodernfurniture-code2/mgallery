import React, { useEffect, useState } from '../wp-element-react.js';
import { Archive, Database, FileArchive, FileJson, FileSpreadsheet, Moon, Sparkles, Sun, Type, Upload, RotateCcw, RefreshCw, ShieldCheck } from '../icons.js';
import { getWorkspaceRecoveryPoints } from '../services/wordpressApi.js';
import { analyzeImportArchiveOrJson, buildIndividualExportJson, buildWorkspaceExportBundle, CURRENT_SCHEMA_VERSION, executeWorkspaceImport, generateCompleteZipBackup, generateCsvExport, } from '../services/exportImportService.js';
export const SettingsAndBackupView = ({ workspace, activeTab, onSelectTab, onUpdateSettings, onReplaceWorkspaceState, onRecordBackup, onRestoreRecoveryPoint, }) => {
    const { settings } = workspace;
    const resolvedActiveTab = activeTab === 'import_prefs' || activeTab === 'ranking_prefs'
        ? 'preferences'
        : activeTab === 'export_import' || activeTab === 'backup_history'
            ? 'backup'
            : activeTab;
    // Export/Import state
    const [exportBusy, setExportBusy] = useState(false);
    const [restoreBusy, setRestoreBusy] = useState(false);
    const [exportNotice, setExportNotice] = useState(null);
    const [individualGalleryId, setIndividualGalleryId] = useState(workspace.galleries[0]?.id || '');
    const [individualRankingId, setIndividualRankingId] = useState(workspace.rankings[0]?.id || '');
    // Import Wizard State (Spec §19 10-step flow)
    const [importAnalysis, setImportAnalysis] = useState(null);
    const [importMode, setImportMode] = useState('merge');
    const [conflictStrategy, setConflictStrategy] = useState('keep_existing');
    const [selectiveGalIds, setSelectiveGalIds] = useState([]);
    const [selectiveRankIds, setSelectiveRankIds] = useState([]);
    const [confirmRestoreModal, setConfirmRestoreModal] = useState(false);
    const [importReport, setImportReport] = useState(null);
    const [recoveryPoints, setRecoveryPoints] = useState([]);
    const [recoveryLoading, setRecoveryLoading] = useState(false);
    const [recoveryError, setRecoveryError] = useState('');
    const [recoveryNotice, setRecoveryNotice] = useState('');
    const [recoveryBusyId, setRecoveryBusyId] = useState(null);
    const refreshRecoveryPoints = async () => {
        setRecoveryLoading(true);
        setRecoveryError('');
        try {
            const result = await getWorkspaceRecoveryPoints();
            setRecoveryPoints(Array.isArray(result.items) ? result.items : []);
        } catch (error) {
            setRecoveryError(error.message || 'Recovery history could not be loaded.');
        } finally {
            setRecoveryLoading(false);
        }
    };
    useEffect(() => {
        if (resolvedActiveTab === 'backup') refreshRecoveryPoints();
    }, [resolvedActiveTab]);
    const handleRestoreDeletedRecords = async (point) => {
        const confirmed = window.confirm(`Restore up to ${point.deletedRecordCount} deleted record(s) from ${new Date(point.createdAt).toLocaleString()}? Existing records will not be overwritten.`);
        if (!confirmed) return;
        setRecoveryBusyId(point.id);
        setRecoveryNotice('');
        setRecoveryError('');
        try {
            const result = await onRestoreRecoveryPoint(point.id);
            setRecoveryNotice(`Restored ${result.restored} record(s); skipped ${result.skipped} existing record(s). Media restored to WordPress Trash: ${result.mediaRestored || 0}; unavailable media files: ${result.mediaUnavailable || 0}. The workspace has been reloaded.`);
            await refreshRecoveryPoints();
        } catch (error) {
            setRecoveryError(error.message || 'Recovery could not be completed.');
        } finally {
            setRecoveryBusyId(null);
        }
    };
    const triggerBrowserDownload = (blob, filename) => {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    };
    const handleFullJsonExport = async (includeBinaries) => {
        setExportBusy(true);
        setExportNotice(null);
        try {
            const bundle = await buildWorkspaceExportBundle(workspace, includeBinaries, includeBinaries ? 'full_json' : 'metadata_only');
            const jsonString = JSON.stringify(bundle, null, 2);
            const blob = new Blob([jsonString], { type: 'application/json' });
            const dateStr = new Date().toISOString().slice(0, 10);
            const filename = includeBinaries
                ? `visual-library-complete-backup-${dateStr}.json`
                : `visual-library-metadata-only-${dateStr}.json`;
            triggerBrowserDownload(blob, filename);
            onRecordBackup({
                scope: includeBinaries ? 'full_json' : 'metadata_only',
                status: 'completed',
                assetCount: workspace.assets.length,
                recordCount: workspace.galleries.length +
                    workspace.assets.length +
                    workspace.rankings.length +
                    workspace.criteria.length,
                schemaVersion: CURRENT_SCHEMA_VERSION,
                checksum: bundle.manifest.integrityHash,
                notes: includeBinaries
                    ? 'Complete JSON workspace export with embedded plates'
                    : 'Lightweight metadata-only JSON export with WordPress media references & source URLs',
            });
            setExportNotice(`Downloaded ${filename}`);
        }
        catch (error) {
            setExportNotice(`JSON backup failed: ${error.message}`);
        }
        finally {
            setExportBusy(false);
        }
    };
    const handleFullZipExport = async (includeBinaries) => {
        setExportBusy(true);
        setExportNotice(includeBinaries ? 'Preparing image files from WordPress Media Library…' : null);
        try {
            const { blob, bundle } = await generateCompleteZipBackup(workspace, includeBinaries);
            const dateStr = new Date().toISOString().slice(0, 10);
            const filename = includeBinaries
                ? `visual-library-backup-${dateStr}.zip`
                : `visual-library-metadata-backup-${dateStr}.zip`;
            triggerBrowserDownload(blob, filename);
            onRecordBackup({
                scope: includeBinaries ? 'full_zip' : 'metadata_only',
                status: 'completed',
                assetCount: workspace.assets.length,
                recordCount: workspace.galleries.length +
                    workspace.assets.length +
                    workspace.rankings.length +
                    workspace.criteria.length,
                schemaVersion: CURRENT_SCHEMA_VERSION,
                checksum: bundle.manifest.integrityHash,
                notes: includeBinaries
                    ? 'Complete structured ZIP archive (visual-library-backup/)'
                    : 'Metadata-only structured ZIP archive',
            });
            setExportNotice(`Downloaded ${filename}`);
        }
        catch (error) {
            setExportNotice(`ZIP backup failed: ${error.message}`);
        }
        finally {
            setExportBusy(false);
        }
    };
    const handleCsvDownload = (csvType) => {
        const { filename, content } = generateCsvExport(workspace, csvType);
        const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
        triggerBrowserDownload(blob, filename);
        onRecordBackup({
            scope: 'csv_export',
            status: 'completed',
            assetCount: workspace.assets.length,
            recordCount: workspace.galleries.length + workspace.rankings.length,
            schemaVersion: CURRENT_SCHEMA_VERSION,
            checksum: `csv_${csvType}_${Date.now()}`,
            notes: `CSV spreadsheet export (${csvType})`,
        });
        setExportNotice(`Downloaded ${filename}`);
    };
    const handleMediaManifestDownload = () => {
        const manifest = {
            application: 'Visual Library & Ranking Studio',
            generatedAt: new Date().toISOString(),
            storage: 'WordPress Media Library (offloading plugin compatible)',
            totalAssets: workspace.assets.length,
            assets: workspace.assets.map((asset) => ({
                id: asset.id,
                attachmentId: asset.attachmentId || null,
                filename: asset.originalFilename,
                title: asset.title,
                mediaUrl: asset.imageUrl,
                originalImageUrl: asset.originalImageUrl,
                originalWebpageUrl: asset.originalWebpageUrl,
                contentHash: asset.contentHash,
                fileSize: asset.fileSize,
                fileType: asset.fileType,
                width: asset.width,
                height: asset.height,
            })),
        };
        const blob = new Blob([JSON.stringify(manifest, null, 2)], { type: 'application/json' });
        triggerBrowserDownload(blob, 'visual-library-media-manifest.json');
        onRecordBackup({
            scope: 'metadata_only',
            status: 'verified',
            assetCount: workspace.assets.length,
            recordCount: workspace.assets.length,
            schemaVersion: CURRENT_SCHEMA_VERSION,
            checksum: `media_manifest_${workspace.assets.length}`,
            notes: 'WordPress media attachment and source URL manifest',
        });
        setExportNotice('Downloaded visual-library-media-manifest.json');
    };
    const handleIndividualDownload = (targetType, targetId, subProfileId) => {
        const { filename, payload } = buildIndividualExportJson(workspace, targetType, targetId, subProfileId);
        const blob = new Blob([JSON.stringify(payload, null, 2)], {
            type: 'application/json',
        });
        triggerBrowserDownload(blob, filename);
        setExportNotice(`Downloaded individual export: ${filename}`);
    };
    const handleImportFileSelected = async (e) => {
        const file = e.target.files?.[0];
        if (!file)
            return;
        setImportReport(null);
        const analysis = await analyzeImportArchiveOrJson(file, workspace);
        setImportAnalysis(analysis);
        if (analysis.bundle) {
            setSelectiveGalIds((analysis.bundle.galleries || []).map((g) => g.id));
            setSelectiveRankIds((analysis.bundle.rankings || []).map((r) => r.id));
        }
    };
    const handleExecuteImport = async () => {
        if (!importAnalysis || !importAnalysis.valid || !importAnalysis.bundle || restoreBusy)
            return;
        const { nextState, report } = executeWorkspaceImport({
            currentState: workspace,
            bundle: importAnalysis.bundle,
            mode: importMode,
            conflictStrategy,
            selectedGalleryIds: importMode === 'selective' ? selectiveGalIds : undefined,
            selectedRankingIds: importMode === 'selective' ? selectiveRankIds : undefined,
        });
        setRestoreBusy(true);
        setExportNotice('Uploading restored image files into the WordPress Media Library…');
        try {
            await onReplaceWorkspaceState(nextState);
            setImportReport(report);
            setConfirmRestoreModal(false);
            setExportNotice('Workspace restore prepared. WordPress is saving the updated workspace.');
        }
        catch (error) {
            setExportNotice(`Restore failed: ${error.message}`);
        }
        finally {
            setRestoreBusy(false);
        }
    };
    const tabs = [
        { id: 'general', label: 'Overview' },
        { id: 'appearance', label: 'Appearance' },
        { id: 'preferences', label: 'Preferences' },
        { id: 'ai_settings', label: 'AI' },
        { id: 'backup', label: 'Backup & Restore' },
    ];
    return React.createElement("div", { className: "space-y-8 vlrs-settings-page" },
        React.createElement("div", { className: "pb-6 border-b border-zinc-200 dark:border-zinc-800 vlrs-settings-header" },
            React.createElement("p", { className: "text-xs font-mono uppercase tracking-widest text-zinc-500" }, "Workspace, Media Storage & Preferences"),
            React.createElement("h1", { className: "font-serif text-3xl sm:text-4xl font-normal tracking-tight text-zinc-900 dark:text-zinc-100 mt-1" }, "Settings")),
        React.createElement("nav", { className: "flex flex-wrap items-center gap-1.5 border-b border-zinc-200 dark:border-zinc-800 pb-3 vlrs-settings-nav", "aria-label": "Settings sections" }, tabs.map((t) => (React.createElement("button", { key: t.id, type: "button", onClick: () => onSelectTab(t.id), className: `px-3 py-1.5 text-xs font-medium border transition-colors ${resolvedActiveTab === t.id
                ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 border-zinc-900 dark:border-zinc-100'
                : 'bg-white dark:bg-zinc-950 text-zinc-600 dark:text-zinc-400 border-zinc-200 dark:border-zinc-800 hover:text-zinc-900'}` }, t.label)))),
        resolvedActiveTab === 'general' && (React.createElement("section", { className: "vlrs-settings-panel" },
            React.createElement("div", { className: "flex flex-col sm:flex-row sm:items-end justify-between gap-3" },
                React.createElement("div", null,
                    React.createElement("h2", { className: "text-lg font-semibold text-zinc-900 dark:text-zinc-100" }, "Workspace overview"),
                    React.createElement("p", { className: "text-sm text-zinc-500 mt-1" }, "A quick summary of the records stored in your private WordPress workspace.")),
                React.createElement("span", { className: "text-xs text-zinc-500" }, "Schema v", CURRENT_SCHEMA_VERSION)),
            React.createElement("div", { className: "grid grid-cols-2 xl:grid-cols-4 gap-3 mt-5" }, [
                { label: 'Images', value: workspace.assets.length },
                { label: 'Galleries', value: workspace.galleries.length },
                { label: 'Rankings', value: workspace.rankings.length },
                { label: 'Criteria', value: workspace.criteria.length },
            ].map((item) => React.createElement("div", { key: item.label, className: "vlrs-stat-card" },
                React.createElement("span", { className: "text-xs text-zinc-500" }, item.label),
                React.createElement("strong", { className: "text-2xl font-semibold tracking-tight tabular-nums text-zinc-900 dark:text-zinc-100" }, item.value)))),
            React.createElement("div", { className: "mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-zinc-100 dark:border-zinc-800 pt-4 text-xs text-zinc-500" },
                React.createElement("span", null, "Storage: WordPress database"),
                React.createElement("span", null, "Images: WordPress Media Library"),
                React.createElement("span", null, "Access: Activating administrator")))),
        resolvedActiveTab === 'appearance' && (React.createElement("div", { className: "grid grid-cols-1 md:grid-cols-2 gap-8" },
            React.createElement("div", { className: "p-6 bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 space-y-4" },
                React.createElement("h2", { className: "font-serif text-2xl text-zinc-900 dark:text-zinc-100" }, "Color Theme Polarity"),
                React.createElement("p", { className: "text-xs text-zinc-500" }, "Switch between Studio Light (cool slate surfaces) and Studio Dark (deep blue-slate surfaces)."),
                React.createElement("div", { className: "grid grid-cols-2 gap-3 pt-2" },
                    React.createElement("button", { type: "button", onClick: () => onUpdateSettings({
                            ...settings,
                            theme: 'light',
                            updatedAt: new Date().toISOString(),
                        }), className: `p-4 border flex items-center justify-center gap-2 text-xs font-medium ${settings.theme === 'light'
                            ? 'border-zinc-900 bg-zinc-900 text-white'
                            : 'border-zinc-200 dark:border-zinc-800'}` },
                        React.createElement(Sun, { className: "w-4 h-4" }),
                        "Light Mode (Slate)"),
                    React.createElement("button", { type: "button", onClick: () => onUpdateSettings({
                            ...settings,
                            theme: 'dark',
                            updatedAt: new Date().toISOString(),
                        }), className: `p-4 border flex items-center justify-center gap-2 text-xs font-medium ${settings.theme === 'dark'
                            ? 'border-zinc-100 bg-zinc-100 text-zinc-900'
                            : 'border-zinc-200 dark:border-zinc-800'}` },
                        React.createElement(Moon, { className: "w-4 h-4" }),
                        "Dark Mode (Midnight)"))),
            React.createElement("div", { className: "p-6 bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 space-y-4" },
                React.createElement("h2", { className: "font-serif text-2xl text-zinc-900 dark:text-zinc-100" }, "Studio Accent Color"),
                React.createElement("p", { className: "text-xs text-zinc-500" }, "Customize the primary accent indicator across active navigation and focal controls."),
                React.createElement("div", { className: "flex flex-wrap gap-3 pt-2" }, [
                    { hex: '#0f766e', label: 'Mineral Teal' },
                    { hex: '#315bce', label: 'Cobalt Blue' },
                    { hex: '#b45309', label: 'Warm Amber' },
                    { hex: '#7c3aed', label: 'Violet' },
                    { hex: '#be123c', label: 'Rose' },
                ].map((swatch) => (React.createElement("button", { key: swatch.hex, type: "button", onClick: () => onUpdateSettings({
                        ...settings,
                        accentColor: swatch.hex,
                        updatedAt: new Date().toISOString(),
                    }), className: `px-3 py-2 border text-xs flex items-center gap-2 ${settings.accentColor === swatch.hex
                        ? 'border-zinc-900 dark:border-zinc-100 font-semibold'
                        : 'border-zinc-200 dark:border-zinc-800'}` },
                    React.createElement("span", { className: "w-3.5 h-3.5 inline-block border border-zinc-400", style: { backgroundColor: swatch.hex } }),
                    swatch.label))))))),
        resolvedActiveTab === 'appearance' && (React.createElement("section", { className: "vlrs-settings-panel mt-4" },
            React.createElement("div", { className: "flex items-center gap-2" },
                React.createElement(Type, { className: "w-4 h-4 text-zinc-500" }),
                React.createElement("h2", { className: "text-lg font-semibold text-zinc-900 dark:text-zinc-100" }, "Typography")),
            React.createElement("p", { className: "text-sm text-zinc-500 mt-1" }, "Choose one type system for the whole application. Your choice is saved with this workspace."),
            React.createElement("div", { className: "grid grid-cols-1 sm:grid-cols-3 gap-3 mt-4" }, [
                { id: 'modern', label: 'Modern', sample: 'Clean sans-serif', description: 'Balanced, clear and contemporary' },
                { id: 'editorial', label: 'Editorial', sample: 'Serif headings', description: 'A little more character for titles' },
                { id: 'compact', label: 'Compact', sample: 'Tighter interface', description: 'Denser typography for focused work' },
            ].map((preset) => React.createElement("button", { key: preset.id, type: "button", onClick: () => onUpdateSettings({ ...settings, fontPreset: preset.id, updatedAt: new Date().toISOString() }), className: `vlrs-font-option text-left ${((settings.fontPreset || 'modern') === preset.id) ? 'is-active' : ''}`, 'aria-pressed': (settings.fontPreset || 'modern') === preset.id },
                React.createElement("span", { className: "text-sm font-semibold" }, preset.label),
                React.createElement("span", { className: "block text-xs text-zinc-500 mt-1" }, preset.sample),
                React.createElement("span", { className: "block text-[11px] text-zinc-400 mt-2" }, preset.description))))),
        resolvedActiveTab === 'preferences' && (React.createElement("div", { className: "p-6 bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 max-w-2xl space-y-4" },
            React.createElement("h2", { className: "font-serif text-2xl text-zinc-900 dark:text-zinc-100" }, "Image Import & Validation Rules"),
            React.createElement("div", { className: "grid grid-cols-1 sm:grid-cols-2 gap-4" },
                React.createElement("div", null,
                    React.createElement("label", { className: "block text-xs font-mono uppercase text-zinc-500 mb-1" }, "Max File Size Limit (MB)"),
                    React.createElement("input", { type: "number", min: 1, max: 50, value: settings.importPreferences.maxFileSizeMb, onChange: (e) => onUpdateSettings({
                            ...settings,
                            importPreferences: {
                                ...settings.importPreferences,
                                maxFileSizeMb: Number(e.target.value),
                            },
                        }), className: "w-full px-3 py-2 text-xs font-mono bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800" })),
                React.createElement("div", null,
                    React.createElement("label", { className: "block text-xs font-mono uppercase text-zinc-500 mb-1" }, "Max Dimension Warning (px)"),
                    React.createElement("input", { type: "number", min: 1000, max: 16000, value: settings.importPreferences.maxDimensionPx, onChange: (e) => onUpdateSettings({
                            ...settings,
                            importPreferences: {
                                ...settings.importPreferences,
                                maxDimensionPx: Number(e.target.value),
                            },
                        }), className: "w-full px-3 py-2 text-xs font-mono bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800" }))),
            React.createElement("label", { className: "flex items-center gap-2.5 text-xs pt-2" },
                React.createElement("input", { type: "checkbox", checked: settings.importPreferences.rejectDuplicatesByHash, onChange: (e) => onUpdateSettings({
                        ...settings,
                        importPreferences: {
                            ...settings.importPreferences,
                            rejectDuplicatesByHash: e.target.checked,
                        },
                    }) }),
                "Detect duplicate image imports using SHA-256 content hashes (never by filename alone)"),
            React.createElement("div", { className: "flex items-start gap-2.5 text-xs text-zinc-600 dark:text-zinc-400" },
                React.createElement("span", { className: "mt-0.5 inline-flex h-4 w-4 items-center justify-center rounded-full bg-emerald-100 text-emerald-700" }, "\u2713"),
                "Imported image files are stored in the WordPress Media Library. Compatible media offloading plugins can move the files to your configured object storage/CDN."))),
        resolvedActiveTab === 'preferences' && (React.createElement("div", { className: "p-6 bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 max-w-2xl space-y-4" },
            React.createElement("h2", { className: "font-serif text-2xl text-zinc-900 dark:text-zinc-100" }, "Ranking & Scoring Studio Preferences"),
            React.createElement("div", { className: "grid grid-cols-1 sm:grid-cols-2 gap-4" },
                React.createElement("div", null,
                    React.createElement("label", { className: "block text-xs font-mono uppercase text-zinc-500 mb-1" }, "Default Ranking Methodology"),
                    React.createElement("select", { value: settings.rankingPreferences.defaultMethodology, onChange: (e) => onUpdateSettings({
                            ...settings,
                            rankingPreferences: {
                                ...settings.rankingPreferences,
                                defaultMethodology: e.target.value,
                            },
                        }), className: "w-full px-3 py-2 text-xs bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800" },
                        React.createElement("option", { value: "hybrid" }, "Hybrid Mode (Scores + Manual Overrides)"),
                        React.createElement("option", { value: "score_based" }, "Score-Based Mode"),
                        React.createElement("option", { value: "manual" }, "Manual Ranking Mode"))),
                React.createElement("div", null,
                    React.createElement("label", { className: "block text-xs font-mono uppercase text-zinc-500 mb-1" }, "Default Criterion Scale"),
                    React.createElement("select", { value: settings.rankingPreferences.defaultScaleType, onChange: (e) => onUpdateSettings({
                            ...settings,
                            rankingPreferences: {
                                ...settings.rankingPreferences,
                                defaultScaleType: e.target.value,
                            },
                        }), className: "w-full px-3 py-2 text-xs bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800" },
                        React.createElement("option", { value: "1-10" }, "1\u201310 Scale"),
                        React.createElement("option", { value: "1-5" }, "1\u20135 Scale"),
                        React.createElement("option", { value: "0-100" }, "0\u2013100 Scale")))),
            React.createElement("label", { className: "flex items-center gap-2.5 text-xs pt-2" },
                React.createElement("input", { type: "checkbox", checked: settings.rankingPreferences.confirmBeforeResettingOverrides, onChange: (e) => onUpdateSettings({
                        ...settings,
                        rankingPreferences: {
                            ...settings.rankingPreferences,
                            confirmBeforeResettingOverrides: e.target.checked,
                        },
                    }) }),
                "Require explicit user confirmation before resetting Hybrid manual rank overrides"))),
        resolvedActiveTab === 'ai_settings' && (React.createElement("div", { className: "p-6 bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 max-w-2xl space-y-4" },
            React.createElement("div", { className: "flex items-center justify-between" },
                React.createElement("h2", { className: "font-serif text-2xl text-zinc-900 dark:text-zinc-100" }, "Optional Gemini AI Curatorial Assistant"),
                React.createElement(Sparkles, { className: "w-5 h-5 text-zinc-400" })),
            React.createElement("p", { className: "text-xs text-zinc-500 leading-relaxed" }, "The AI Assistant is strictly optional. The core application works without an API key. When enabled, suggestions never modify tags, categories, descriptions, criteria, or rankings without your explicit approval."),
            React.createElement("a", { href: `${window.VLRS_CONFIG?.adminUrl || '/wp-admin/'}admin.php?page=vlrs-settings`, className: "inline-flex items-center gap-2 text-xs font-medium underline underline-offset-4 text-zinc-700 dark:text-zinc-300" }, "Configure the Gemini API key in WordPress settings"),
            React.createElement("label", { className: "flex items-center gap-2.5 text-xs pt-2 font-medium" },
                React.createElement("input", { type: "checkbox", checked: settings.aiPreferences.enabled, onChange: (e) => onUpdateSettings({
                        ...settings,
                        aiPreferences: {
                            ...settings.aiPreferences,
                            enabled: e.target.checked,
                        },
                    }) }),
                "Enable Optional Gemini AI Assistant panels in Image Viewer and Pairwise Studio"),
            React.createElement("p", { className: "rounded-lg border border-emerald-200 dark:border-emerald-900/70 bg-emerald-50/70 dark:bg-emerald-950/25 px-3 py-2.5 text-xs leading-relaxed text-emerald-800 dark:text-emerald-200" },
                "AI suggestions are always reviewed by you before they can change library metadata or rankings."))),
        resolvedActiveTab === 'backup' && (React.createElement("div", { className: "space-y-10" },
            exportNotice && (React.createElement("div", { className: "p-3 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-800 text-xs font-mono text-emerald-900 dark:text-emerald-200" }, exportNotice)),
            React.createElement("div", { className: "grid grid-cols-1 lg:grid-cols-2 gap-6" },
                React.createElement("div", { className: "p-6 bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 space-y-4" },
                    React.createElement("h3", { className: "font-serif text-xl text-zinc-900 dark:text-zinc-100" }, "1. Complete Workspace & ZIP Archive Backups"),
                    React.createElement("p", { className: "text-xs text-zinc-500 leading-relaxed" }, "Generates portable backups of galleries, rankings, profiles, criteria and snapshots. Full backups retrieve each image from its WordPress Media Library attachment (including compatible offloaded storage) and embed the image bytes. Credentials and tokens are stripped."),
                    React.createElement("div", { className: "grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2" },
                        React.createElement("button", { type: "button", disabled: exportBusy, onClick: () => handleFullZipExport(true), className: "p-3 text-left bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 hover:opacity-90 space-y-1" },
                            React.createElement("div", { className: "flex items-center justify-between text-xs font-medium" },
                                React.createElement("span", null, "Complete ZIP Backup"),
                                React.createElement(FileArchive, { className: "w-4 h-4" })),
                            React.createElement("p", { className: "text-[11px] opacity-80 font-mono" }, "visual-library-backup/ + binaries")),
                        React.createElement("button", { type: "button", disabled: exportBusy, onClick: () => handleFullJsonExport(true), className: "p-3 text-left bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 hover:border-zinc-900 space-y-1" },
                            React.createElement("div", { className: "flex items-center justify-between text-xs font-medium" },
                                React.createElement("span", null, "Complete JSON Export"),
                                React.createElement(FileJson, { className: "w-4 h-4" })),
                            React.createElement("p", { className: "text-[11px] text-zinc-500 font-mono" }, "Single portable JSON bundle")),
                        React.createElement("button", { type: "button", disabled: exportBusy, onClick: () => handleFullZipExport(false), className: "p-3 text-left bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 hover:border-zinc-900 space-y-1" },
                            React.createElement("div", { className: "flex items-center justify-between text-xs font-medium" },
                                React.createElement("span", null, "Metadata-Only ZIP"),
                                React.createElement(Archive, { className: "w-4 h-4" })),
                            React.createElement("p", { className: "text-[11px] text-zinc-500 font-mono" }, "Lightweight (Media URLs + source URLs)")),
                        React.createElement("button", { type: "button", onClick: handleMediaManifestDownload, className: "p-3 text-left bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 hover:border-zinc-900 space-y-1" },
                            React.createElement("div", { className: "flex items-center justify-between text-xs font-medium" },
                                React.createElement("span", null, "Media Library Manifest"),
                                React.createElement(Database, { className: "w-4 h-4" })),
                            React.createElement("p", { className: "text-[11px] text-zinc-500 font-mono" }, "visual-library-media-manifest.json")))),
                React.createElement("div", { className: "p-6 bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 space-y-5" },
                    React.createElement("div", { className: "space-y-2" },
                        React.createElement("h3", { className: "font-serif text-xl text-zinc-900 dark:text-zinc-100" }, "2. CSV Spreadsheet Exports"),
                        React.createElement("div", { className: "grid grid-cols-2 sm:grid-cols-3 gap-2" }, [
                            { id: 'galleries', label: 'Galleries CSV' },
                            { id: 'assets', label: 'Image Assets CSV' },
                            { id: 'ranking_results', label: 'Ranking Results CSV' },
                            { id: 'ranking_scores', label: 'Criterion Scores CSV' },
                            { id: 'criteria', label: 'Criteria Rubric CSV' },
                            { id: 'gallery_relationships', label: 'Gallery Links CSV' },
                        ].map((item) => (React.createElement("button", { key: item.id, type: "button", onClick: () => handleCsvDownload(item.id), className: "px-2.5 py-2 text-xs font-mono bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 hover:border-zinc-900 flex items-center justify-between" },
                            React.createElement("span", { className: "truncate" }, item.label),
                            React.createElement(FileSpreadsheet, { className: "w-3.5 h-3.5 shrink-0 ml-1 text-zinc-400" })))))),
                    React.createElement("div", { className: "pt-4 border-t border-zinc-200 dark:border-zinc-800 space-y-3" },
                        React.createElement("h3", { className: "font-serif text-lg text-zinc-900 dark:text-zinc-100" }, "3. Individual Scoped JSON Exports"),
                        React.createElement("div", { className: "grid grid-cols-1 gap-2.5" },
                            React.createElement("div", { className: "flex items-center gap-2 min-w-0" },
                                React.createElement("select", { value: individualGalleryId, onChange: (e) => setIndividualGalleryId(e.target.value), className: "flex-1 min-w-0 truncate px-2.5 py-1.5 text-xs bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800" }, workspace.galleries.map((g) => (React.createElement("option", { key: g.id, value: g.id },
                                    "Gallery: ",
                                    g.title)))),
                                React.createElement("button", { type: "button", onClick: () => individualGalleryId &&
                                        handleIndividualDownload('gallery', individualGalleryId), className: "px-3 py-1.5 text-xs font-medium bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 shrink-0" }, "Export Gallery")),
                            React.createElement("div", { className: "flex items-center gap-2 min-w-0" },
                                React.createElement("select", { value: individualRankingId, onChange: (e) => setIndividualRankingId(e.target.value), className: "flex-1 min-w-0 truncate px-2.5 py-1.5 text-xs bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800" }, workspace.rankings.map((r) => (React.createElement("option", { key: r.id, value: r.id },
                                    "Ranking: ",
                                    r.title)))),
                                React.createElement("button", { type: "button", onClick: () => individualRankingId &&
                                        handleIndividualDownload('ranking', individualRankingId), className: "px-3 py-1.5 text-xs font-medium bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 shrink-0" }, "Export Ranking")))))),
            React.createElement("div", { className: "p-6 bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 space-y-6" },
                React.createElement("div", { className: "border-b border-zinc-200 dark:border-zinc-800 pb-4" },
                    React.createElement("h3", { className: "font-serif text-2xl text-zinc-900 dark:text-zinc-100" }, "Workspace Import, Restore & Content-Hash Merge Wizard"),
                    React.createElement("p", { className: "text-xs text-zinc-500 mt-0.5" },
                        "Upload a Complete ZIP Archive (",
                        React.createElement("code", { className: "font-mono" }, ".zip"),
                        "), Complete or Individual JSON Export (",
                        React.createElement("code", { className: "font-mono" }, ".json"),
                        "), or a legacy media manifest (",
                        React.createElement("code", { className: "font-mono" }, "visual-library-media-manifest.json"),
                        ").")),
                React.createElement("div", { className: "flex flex-col sm:flex-row sm:items-center gap-4" },
                    React.createElement("label", { className: "px-4 py-2.5 text-xs font-medium bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 cursor-pointer inline-flex items-center gap-2" },
                        React.createElement(Upload, { className: "w-4 h-4" }),
                        "Select Backup File (.ZIP or .JSON)",
                        React.createElement("input", { type: "file", accept: ".zip,.json,application/json,application/zip", onChange: handleImportFileSelected, className: "hidden" })),
                    React.createElement("span", { className: "text-xs font-mono text-zinc-500" }, "Validates schema version, checks SHA-256 content hashes, and previews conflicts before modifying any data.")),
                importAnalysis && (React.createElement("div", { className: "p-5 bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 space-y-5" }, !importAnalysis.valid ? (React.createElement("div", { className: "text-xs text-rose-600 font-mono" },
                    "Validation Failed: ",
                    importAnalysis.errorReason)) : (React.createElement(React.Fragment, null,
                    React.createElement("div", { className: "flex flex-wrap items-center justify-between gap-2 border-b border-zinc-200 dark:border-zinc-800 pb-3" },
                        React.createElement("div", null,
                            React.createElement("span", { className: "text-xs font-mono uppercase text-emerald-600 dark:text-emerald-400 font-semibold" }, "\u2713 Backup File Verified"),
                            React.createElement("p", { className: "text-xs font-mono text-zinc-500 mt-0.5" },
                                "Schema v",
                                importAnalysis.schemaVersion,
                                " \u00B7 Scope:",
                                ' ',
                                importAnalysis.exportScope,
                                " \u00B7 Exported",
                                ' ',
                                new Date(importAnalysis.exportDate).toLocaleString())),
                        React.createElement("div", { className: "text-xs font-mono text-zinc-700 dark:text-zinc-300 tabular-nums" },
                            importAnalysis.counts.galleries,
                            " galleries \u00B7 ",
                            importAnalysis.counts.assets,
                            ' ',
                            "assets \u00B7 ",
                            importAnalysis.counts.rankings,
                            " rankings \u00B7",
                            ' ',
                            importAnalysis.counts.criteria,
                            " criteria")),
                    React.createElement("div", { className: "grid grid-cols-1 md:grid-cols-2 gap-4 text-xs" },
                        React.createElement("div", { className: "p-3 bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 space-y-1" },
                            React.createElement("span", { className: "font-mono uppercase text-zinc-500 block" }, "SHA-256 Content Hash Deduplication"),
                            React.createElement("p", { className: "text-zinc-700 dark:text-zinc-300" },
                                importAnalysis.duplicateContentHashes.length,
                                " incoming assets match existing library content hashes. In Merge mode, existing assets will be reused automatically without creating duplicate records.")),
                        React.createElement("div", { className: "p-3 bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 space-y-1" },
                            React.createElement("span", { className: "font-mono uppercase text-zinc-500 block" }, "UUID Conflict Inspection"),
                            React.createElement("p", { className: "text-zinc-700 dark:text-zinc-300" },
                                importAnalysis.idConflicts.length,
                                " UUID overlaps detected with current workspace records."))),
                    React.createElement("div", { className: "grid grid-cols-1 sm:grid-cols-2 gap-4" },
                        React.createElement("div", null,
                            React.createElement("label", { className: "block text-xs font-mono uppercase text-zinc-500 mb-1" }, "Import Operation Mode"),
                            React.createElement("select", { value: importMode, onChange: (e) => setImportMode(e.target.value), className: "w-full px-3 py-2 text-xs bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800" },
                                React.createElement("option", { value: "merge" }, "Merge into Existing Workspace (Non-destructive, reuses content hashes)"),
                                React.createElement("option", { value: "selective" }, "Selective Import (Choose specific galleries & rankings)"),
                                React.createElement("option", { value: "restore" }, "Complete Workspace Restore (Replaces current workspace after confirmation)"))),
                        importMode !== 'restore' && (React.createElement("div", null,
                            React.createElement("label", { className: "block text-xs font-mono uppercase text-zinc-500 mb-1" }, "UUID Conflict Strategy"),
                            React.createElement("select", { value: conflictStrategy, onChange: (e) => setConflictStrategy(e.target.value), className: "w-full px-3 py-2 text-xs bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800" },
                                React.createElement("option", { value: "keep_existing" }, "Keep Existing Record When UUID Matches"),
                                React.createElement("option", { value: "remap_new_id" }, "Import as New Copy with Remapped UUID"),
                                React.createElement("option", { value: "overwrite" }, "Update / Overwrite Existing Record with Imported Version"))))),
                    importMode === 'selective' && importAnalysis.bundle && (React.createElement("div", { className: "grid grid-cols-1 sm:grid-cols-2 gap-4 p-3 bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-xs" },
                        React.createElement("div", null,
                            React.createElement("span", { className: "font-mono uppercase text-zinc-500 block mb-1.5" }, "Select Galleries to Import"),
                            (importAnalysis.bundle.galleries || []).map((g) => (React.createElement("label", { key: g.id, className: "flex items-center gap-2 py-0.5" },
                                React.createElement("input", { type: "checkbox", checked: selectiveGalIds.includes(g.id), onChange: (e) => setSelectiveGalIds((prev) => e.target.checked
                                        ? [...prev, g.id]
                                        : prev.filter((id) => id !== g.id)) }),
                                React.createElement("span", null, g.title))))),
                        React.createElement("div", null,
                            React.createElement("span", { className: "font-mono uppercase text-zinc-500 block mb-1.5" }, "Select Rankings to Import"),
                            (importAnalysis.bundle.rankings || []).map((r) => (React.createElement("label", { key: r.id, className: "flex items-center gap-2 py-0.5" },
                                React.createElement("input", { type: "checkbox", checked: selectiveRankIds.includes(r.id), onChange: (e) => setSelectiveRankIds((prev) => e.target.checked
                                        ? [...prev, r.id]
                                        : prev.filter((id) => id !== r.id)) }),
                                React.createElement("span", null, r.title))))))),
                    React.createElement("div", null, importMode === 'restore' && !confirmRestoreModal ? (React.createElement("button", { type: "button", onClick: () => setConfirmRestoreModal(true), className: "px-5 py-2.5 text-xs font-medium bg-amber-700 text-white" }, "Proceed to Complete Restore Confirmation...")) : importMode === 'restore' && confirmRestoreModal ? (React.createElement("div", { className: "p-4 bg-amber-50 dark:bg-amber-950/50 border border-amber-400 space-y-3" },
                        React.createElement("p", { className: "text-xs text-amber-900 dark:text-amber-200 font-medium" }, "Complete Restore will replace all current workspace galleries, assets, and rankings with the backup contents. Are you sure?"),
                        React.createElement("div", { className: "flex gap-2" },
                            React.createElement("button", { type: "button", onClick: handleExecuteImport, disabled: restoreBusy, className: "px-4 py-2 text-xs font-medium bg-amber-700 text-white" }, restoreBusy ? 'Uploading & Restoring…' : 'Confirm Complete Workspace Restore'),
                            React.createElement("button", { type: "button", onClick: () => setConfirmRestoreModal(false), className: "px-4 py-2 text-xs border border-zinc-300 dark:border-zinc-700" }, "Cancel")))) : (React.createElement("button", { type: "button", onClick: handleExecuteImport, disabled: restoreBusy, className: "px-5 py-2.5 text-xs font-medium bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900" }, restoreBusy ? 'Importing…' : `Execute ${importMode === 'merge' ? 'Workspace Merge' : 'Selective Import'}`))))))),
                importReport && (React.createElement("div", { className: "p-4 bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-300 dark:border-emerald-800 space-y-2 text-xs font-mono" },
                    React.createElement("span", { className: "font-semibold text-emerald-900 dark:text-emerald-200 block" },
                        "\u2713 Import Completed (",
                        importReport.mode.toUpperCase(),
                        ")"),
                    React.createElement("p", null,
                        "Galleries Imported: ",
                        importReport.galleriesImported,
                        " \u00B7 Assets Imported:",
                        ' ',
                        importReport.assetsImported,
                        " \u00B7 Duplicate Hashes Reused Without Duplication:",
                        ' ',
                        importReport.duplicatesReusedByHash,
                        " \u00B7 Rankings Imported:",
                        ' ',
                        importReport.rankingsImported,
                        " \u00B7 Criteria Imported:",
                        ' ',
                        importReport.criteriaImported,
                        " \u00B7 Relationships Verified:",
                        ' ',
                        importReport.relationshipsVerified)))))),
        resolvedActiveTab === 'backup' && (React.createElement("div", { className: "space-y-8" },
            React.createElement("section", { className: "rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-4 sm:p-5 space-y-3" },
                React.createElement("div", { className: "flex flex-wrap items-center justify-between gap-3" },
                    React.createElement("div", { className: "flex items-center gap-2" }, React.createElement(ShieldCheck, { className: "w-5 h-5 text-teal-700" }), React.createElement("div", null, React.createElement("h2", { className: "font-semibold" }, "Deleted-record recovery"), React.createElement("p", { className: "text-xs text-zinc-500 mt-0.5" }, "Restore records removed by a saved workspace change. Existing records are never overwritten."))),
                    React.createElement("button", { type: "button", onClick: refreshRecoveryPoints, disabled: recoveryLoading, className: "inline-flex items-center gap-2 rounded-lg border border-zinc-200 dark:border-zinc-700 px-3 py-2 text-xs font-medium disabled:opacity-50" }, React.createElement(RefreshCw, { className: "w-3.5 h-3.5" }), recoveryLoading ? "Refreshing…" : "Refresh history")),
                recoveryError && React.createElement("p", { role: "alert", className: "rounded-lg bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 p-3 text-xs text-rose-800 dark:text-rose-200" }, recoveryError),
                recoveryNotice && React.createElement("p", { role: "status", className: "rounded-lg bg-teal-50 dark:bg-teal-950/30 border border-teal-200 dark:border-teal-900 p-3 text-xs text-teal-800 dark:text-teal-200" }, recoveryNotice),
                recoveryPoints.length === 0 && !recoveryLoading ? React.createElement("div", { className: "rounded-xl border border-dashed border-zinc-200 dark:border-zinc-800 p-5 text-center text-xs text-zinc-500" }, "No deleted-record recovery points are available yet. Recovery points are created when saved changes delete records.") :
                    React.createElement("div", { className: "divide-y divide-zinc-100 dark:divide-zinc-800" }, recoveryPoints.map((point) => React.createElement("div", { key: point.id, className: "flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-3" },
                        React.createElement("div", { className: "min-w-0" },
                            React.createElement("div", { className: "flex flex-wrap items-center gap-2" }, React.createElement("strong", { className: "text-sm" }, `${point.deletedRecordCount} deleted record(s)`), point.restored ? React.createElement("span", { className: "rounded-full bg-teal-50 dark:bg-teal-950/40 px-2 py-0.5 text-[10px] text-teal-700 dark:text-teal-300" }, "Restored") : React.createElement("span", { className: "rounded-full bg-amber-50 dark:bg-amber-950/40 px-2 py-0.5 text-[10px] text-amber-700 dark:text-amber-300" }, "Available")),
                            React.createElement("p", { className: "mt-1 text-xs text-zinc-500" }, `${new Date(point.createdAt + (point.createdAt.endsWith('Z') ? '' : 'Z')).toLocaleString()} · revision ${point.revision} · ${(point.collections || []).join(', ') || 'records'}`)),
                        React.createElement("button", { type: "button", disabled: point.restored || recoveryBusyId === point.id || !onRestoreRecoveryPoint, onClick: () => handleRestoreDeletedRecords(point), className: "inline-flex shrink-0 items-center justify-center gap-2 rounded-lg border border-teal-200 dark:border-teal-900 px-3 py-2 text-xs font-medium text-teal-800 dark:text-teal-300 disabled:opacity-40" }, React.createElement(RotateCcw, { className: "w-3.5 h-3.5" }), recoveryBusyId === point.id ? "Restoring…" : "Restore records"))))))),
            React.createElement("div", { className: "p-6 bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 space-y-4" },
                React.createElement("div", { className: "flex flex-col sm:flex-row sm:items-center justify-between gap-3" },
                    React.createElement("div", null,
                        React.createElement("h2", { className: "font-serif text-2xl text-zinc-900 dark:text-zinc-100" },
                            "Verified Backup Ledger (",
                            workspace.backupRecords.length,
                            ")"),
                        React.createElement("p", { className: "text-xs text-zinc-500" }, "Every export and recovery index operation is logged with its schema version and SHA-256 integrity checksum.")),
                    React.createElement("button", { type: "button", onClick: () => handleFullZipExport(true), className: "px-4 py-2 text-xs font-medium bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900" }, "Create Manual ZIP Backup Now")),
                React.createElement("div", { className: "overflow-x-auto border border-zinc-200 dark:border-zinc-800" },
                    React.createElement("table", { className: "w-full text-left text-xs" },
                        React.createElement("thead", { className: "bg-zinc-50 dark:bg-zinc-900 font-mono uppercase text-zinc-500 border-b border-zinc-200 dark:border-zinc-800" },
                            React.createElement("tr", null,
                                React.createElement("th", { className: "p-3" }, "Date"),
                                React.createElement("th", { className: "p-3" }, "Scope"),
                                React.createElement("th", { className: "p-3" }, "Schema"),
                                React.createElement("th", { className: "p-3" }, "Assets / Records"),
                                React.createElement("th", { className: "p-3" }, "Checksum"),
                                React.createElement("th", { className: "p-3" }, "Notes"))),
                        React.createElement("tbody", { className: "divide-y divide-zinc-200 dark:divide-zinc-800 font-mono" }, workspace.backupRecords.map((rec) => (React.createElement("tr", { key: rec.id },
                            React.createElement("td", { className: "p-3 tabular-nums" }, new Date(rec.createdAt).toLocaleString()),
                            React.createElement("td", { className: "p-3" }, rec.scope),
                            React.createElement("td", { className: "p-3" }, rec.schemaVersion),
                            React.createElement("td", { className: "p-3 tabular-nums" },
                                rec.assetCount,
                                " / ",
                                rec.recordCount),
                            React.createElement("td", { className: "p-3 truncate max-w-[160px]" }, rec.checksum),
                            React.createElement("td", { className: "p-3 font-sans text-zinc-600 dark:text-zinc-400" }, rec.notes)))))))),
            React.createElement("div", { className: "p-6 bg-zinc-50 dark:bg-zinc-900/60 border border-zinc-200 dark:border-zinc-800 space-y-4" },
                React.createElement("h3", { className: "font-serif text-xl text-zinc-900 dark:text-zinc-100" }, "Data Portability & Disaster Recovery Guide"),
                React.createElement("div", { className: "grid grid-cols-1 md:grid-cols-3 gap-4 text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed" },
                    React.createElement("div", { className: "p-4 bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 space-y-1.5" },
                        React.createElement("span", { className: "font-mono uppercase text-zinc-900 dark:text-zinc-100 font-semibold block" }, "1. Migrating to Another WordPress Site"),
                        React.createElement("p", null,
                            "Because all entities use provider-independent UUIDs (`gal_*`, `asset_*`, `rank_*`), download a ",
                            React.createElement("strong", null, "Complete ZIP Backup"),
                            " or ",
                            React.createElement("strong", null, "Complete JSON Export"),
                            ", install the plugin on the new WordPress site, and run ",
                            React.createElement("strong", null, "Complete Workspace Restore"),
                            ".")),
                    React.createElement("div", { className: "p-4 bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 space-y-1.5" },
                        React.createElement("span", { className: "font-mono uppercase text-zinc-900 dark:text-zinc-100 font-semibold block" }, "2. Reconstructing from the Media Library"),
                        React.createElement("p", null, "If your database is lost, restore your independent ZIP or JSON workspace backup. The WordPress Media Library and your configured offloading plugin continue to manage the image files.")),
                    React.createElement("div", { className: "p-4 bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 space-y-1.5" },
                        React.createElement("span", { className: "font-mono uppercase text-zinc-900 dark:text-zinc-100 font-semibold block" }, "3. Inspecting Media Attachments"),
                        React.createElement("p", null, "Open an attachment in WordPress Media Library to inspect its title, URL, and attachment metadata. Original image and webpage source URLs are also retained in the asset record and backup exports."))))));
};
