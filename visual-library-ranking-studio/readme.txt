=== Visual Library & Ranking Studio ===
Contributors: openai
Tags: images, galleries, ranking, visual-library, media-library
Requires at least: 6.4
Tested up to: 7.1
Requires PHP: 7.4
Stable tag: 1.7.6
License: GPLv2 or later
License URI: https://www.gnu.org/licenses/gpl-2.0.html

A private visual asset library, gallery manager, criteria studio and ranking workspace for WordPress administrators.

== Description ==

Visual Library & Ranking Studio turns the original React-based AI Studio application into a WordPress plugin. It provides:

* A dashboard, image library, taxonomies, galleries and favorites.
* Ranking lists, weighted criteria, comparison tools and snapshots.
* Import from local files, direct image URLs, webpage image extraction, CSV and published Google Sheets CSV URLs.
* Optional Gemini AI assistance, configured server-side.
* JSON, ZIP and CSV exports, recovery journal restore, gallery contact sheets and tournament reports.
* WordPress database persistence, revision protection and native Media Library attachments.
* Exact and perceptual duplicate review, Smart Collections, freeform moodboards, round-robin and knockout tournaments, Elo history, and local-first natural-language search with optional Gemini interpretation.

The application is private and locked to the administrator who activates the plugin. Both the WordPress Admin page and frontend shortcode require that owner account and the `manage_options` capability.

== Installation ==

1. In WordPress Admin, go to Plugins → Add New → Upload Plugin.
2. Upload `visual-library-ranking-studio.zip` and activate it.
3. Open Visual Library in the WordPress admin menu.
4. To show the full application on a frontend page, add `[visual_library_ranking_studio]`. For focused module pages, use `[vlrs_dashboard]`, `[vlrs_library]`, `[vlrs_galleries]`, `[vlrs_rankings]`, `[vlrs_tournaments]`, `[vlrs_criteria]`, `[vlrs_taxonomy]`, `[vlrs_favorites]`, `[vlrs_settings]`, `[vlrs_backup]` or `[vlrs_import]`. Only the activating administrator can view these areas.
5. Optionally open Visual Library → Settings to add a Gemini API key.

== Shortcodes ==

* `[visual_library_ranking_studio]` — full application with navigation.
* `[visual_library_ranking_studio view="library"]` — focused view of a selected module; supports `dashboard`, `galleries`, `library`, `taxonomy`, `rankings`, `tournaments`, `criteria`, `favorites`, `settings`, `backup` and `import`.
* `[vlrs_dashboard]` — dashboard.
* `[vlrs_library]` or `[vlrs_image_library]` — image library.
* `[vlrs_galleries]` — galleries.
* `[vlrs_rankings]` — ranking studio.
* `[vlrs_tournaments]` — tournament and Elo ranking studio.
* `[vlrs_criteria]` — criteria studio.
* `[vlrs_taxonomy]` or `[vlrs_categories]` — categories and tags.
* `[vlrs_favorites]` — favorites.
* `[vlrs_settings tab="appearance"]` — settings; tabs include `general`, `appearance`, `ai_settings`, `import_prefs`, `ranking_prefs`, `export_import` and `backup_history`.
* `[vlrs_backup]` — backup and export.
* `[vlrs_import]` — opens the import center; optionally choose `import_tab="image_url"`, `import_tab="webpage_url"` or `import_tab="bulk_url"`.

Each shortcode connects to the same owner-only workspace. Use one app shortcode per page so focused views do not compete to save separate in-memory copies of the workspace.

== Storage and offloading ==

* Galleries, assets, tags, criteria, rankings, relationships, snapshots, favorites, backup history and workspace settings are stored in dedicated WordPress database tables.
* Uploaded images become native WordPress Media Library attachments.
* A compatible media offloading plugin can offload those attachments through the standard WordPress attachment lifecycle. Configure and test your chosen offloader separately; this plugin does not include an object-storage account or offloading credentials.
* The database and the image objects are separate backup domains. Back up both the WordPress database and the offloaded media bucket/files.
* Remote URL image import is validated by WordPress and sideloaded directly into the Media Library after the user accepts the candidate; the browser does not receive the full image as a Base64 data URL.
* Exact duplicates use content hashes. Perceptual duplicates use a 64-bit image hash computed in the browser, with a server-side GD/Imagick fallback for owned Media Library attachments when CDN CORS prevents canvas access. The fallback uses the local original or the attachment URL exposed through WordPress; the offloading provider must make the object readable to the site server.
* The plugin does not connect to Firebase, Firestore or Google Drive.

== Importing existing app data ==

Use Settings → Export & Import inside the application to import an existing full JSON or ZIP archive from the original Visual Library & Ranking Studio app.

* Full JSON exports that contain image data can be restored into the Media Library.
* ZIP archives with `visual-library-backup/assets/` binaries are supported; the app restores those binaries to Media Library attachments.
* Metadata-only exports preserve metadata and available source URLs, but do not contain the original image bytes.
* A legacy Drive recovery-index/manifest contains references and metadata only. It cannot recreate image bytes that were stored exclusively in Google Drive. For a complete migration, use a full backup that actually includes the image files, or keep the original files available to import again.
* Existing Media Library attachment IDs are verified before reuse. IDs from another WordPress installation are not trusted.

== AI features ==

Gemini is optional. Without an API key, the application works without AI. Add your key under Visual Library → Settings. The key is kept in the WordPress options table and is used by the server to call Google Gemini when an administrator invokes an AI feature. Image content and prompts sent to Gemini are subject to Google's API terms and privacy practices.

== External browser assets ==

The React runtime is supplied by WordPress (`wp-element`) and JSZip is bundled locally. The interface uses system font stacks without a Google Fonts request. Icons are supplied by a small plugin-local React/SVG module. The app no longer requires an external icon CDN or runtime import map.

== Requirements ==

* WordPress 6.4 or newer.
* PHP 7.4 or newer (compatibility floor). A currently supported PHP release is strongly recommended for production.
* A modern browser with JavaScript module support.

== Important notes ==

* Deleted VLRS-owned attachments are moved to WordPress Trash rather than permanently deleted. Recovery can untrash a matching attachment; the behavior of remote object cleanup depends on the configured offloading plugin. Test restore with your provider before production.
* Moodboard pointer dragging supports mouse, pen and touch; contact sheets and tournament reports open a print-ready browser document that can be saved as PDF.

* Only the activating administrator can open the app, call its REST API or view it through the shortcode. Other administrator accounts are denied.
* The initial workspace is empty; sample/demo records are not silently inserted.
* Keep separate backups of your WordPress database and media objects. A portable app backup is an additional recovery option, not a replacement for host-level backups.
* The current build has not been exercised against your live WordPress theme, plugins, PHP handler or offloading provider. Test on a staging site before using it with production data.

== Changelog ==

= 1.7.6 =
* Rebuilt the Image Library controls into horizontal filter, preset and view-control bars instead of a tall vertical stack.
* Kept presets and layout controls side-by-side on wide panels; narrow panels use two compact horizontal scroll rows rather than a vertical list.
* Reworked Layout & Display into two horizontally arranged setting panels: frame/layout controls and card metadata. Narrow panels scroll horizontally instead of collapsing into a long column.
* Made aspect-ratio choices and display options horizontal, compact control groups with consistent button heights and no character-level wrapping.
* Added container-width-aware behavior so the Library responds to the actual WordPress content panel width, not just the browser viewport.
* Versioned frontend assets under `client-v176` to avoid stale cached CSS and JavaScript.

= 1.7.3 =
* Fixed Image Library Fit/Cover and Card Display settings layout at intermediate viewport widths.
* Removed character-by-character wrapping from buttons while preserving natural line wrapping at spaces.
* Reworked display settings into container-width-aware responsive sections so controls use the available panel width.
* Versioned frontend assets under `client-v173` to avoid stale cached styles and scripts.
* Retained strict ES-module syntax fixes and local frontend dependency loading from v1.7.2.

= 1.7.1 =
* Fixed app boot failures caused by the conditional import map and external lucide-react CDN dependency.
* Replaced bare React, React DOM, JSZip and icon package specifiers with plugin-local relative modules.
* Enqueued admin assets during `admin_enqueue_scripts` before the admin header/footer render lifecycle.
* Added frontend pre-enqueue detection for normal shortcode content and common page-builder metadata, while retaining shortcode-time footer enqueue as a fallback.
* Added visible loading fallback markup and removed duplicate inline JSZip script injection.

= 1.7.0 =
* Added a deleted-record recovery interface and revision-checked restore endpoint; matching VLRS-owned Media Library attachments are untrashed when available.
* Changed app-requested attachment deletion from permanent deletion to WordPress Trash to improve recoverability.
* Added server-side remote image sideloading after URL validation, MIME/dimension/size checks and SHA-256 revalidation, avoiding large Base64 responses for direct URL imports.
* Added server-side 64-bit perceptual-hash calculation as a CORS fallback for owned Media Library attachments when WordPress can read the original file through GD or Imagick.
* Added touch/pen pointer-based movement for moodboard image cards and notes, alongside the existing resize controls and zoom/grid controls.
* Added print-ready gallery contact sheets and tournament ranking reports that can be saved as PDF by the browser.
* Added Elo rating progression visualization and exported result summaries.
* Expanded saved Smart Collection filters to include aspect ratio, resolution and dominant color filters.
* Exposed local recovery export during both connection errors and revision conflicts.
* Preserved existing v1.5 and v1.6 data through additive schema migration and backward-compatible collection handling.

= 1.6.0 =
* Added revision-checked workspace saves, first-save locking, database read/write error checks, stale-tab conflict protection, record validation, and deletion recovery journals.
* Preserved v1.6 feature collections when a v1.5 client sends a save payload that does not include the newer fields.
* Added round-robin scheduling with unique pairings and per-matchup Elo updates; added merge/selective import support for tournament and smart-collection data.
* Added Smart Library duplicate review with exact SHA-256 and 64-bit perceptual image hashing.
* Added freeform Moodboard layout with draggable and resizable cards.
* Added round-robin tournaments and Elo preference ratings, separate from criteria scoring.
* Added optional Gemini query interpretation for local natural-language library search.
* Preserved v1.5 workspaces and older backup imports through additive schema changes.
* Reworked typography with Modern, Editorial and Compact font presets and a cleaner system-font stack.
* Refined the main workspace, compacted buttons and inputs, corrected flex/grid sizing, and added responsive table and dialog overflow handling.
* Added independent sidebar hide/show and icon-rail collapse controls with remembered display preferences and hover labels in collapsed mode.
* Moved typography and light/dark appearance controls into Settings → Appearance, persisted with the workspace.
* Consolidated Settings into Overview, Appearance, Preferences, AI and Backup & Restore; removed a non-interactive AI confirmation checkbox.
* Combined import and ranking preferences on one page, and backup history with backup/restore tools.
* Removed the redundant sidebar theme/font toggles and the destructive sample-workspace reset panel.
* Removed the external Google Fonts stylesheet dependency.

= 1.4.0 =
* Added dedicated shortcodes for dashboard, library, galleries, taxonomy, rankings, criteria, favorites, settings, backup and import.
* Added focused module layouts and multi-container React mounting.
* Updated the interface to a slate and mineral-teal palette and refreshed accent color choices.

= 1.3.0 =
* Lock the private workspace and REST API to the activating administrator.
* Keep Gemini API keys out of rendered settings HTML; add opt-in enable/disable and model selection.
* Parse text from the raw Gemini Interactions REST response.
* Restrict media deletion and portable media export to attachments created by this plugin.
* Scope app theme and typography to the embedded application root.
* Wait for successful database hydration before enabling edits or autosave.

= 1.2.0 =
* Migrates optional Gemini requests to the current Interactions API and a stable multimodal model.
* Disables provider-side interaction storage for one-shot AI requests.
* Improves Media Library attachment verification and full-media backup portability.
* Continues to support legacy JSON/ZIP workspace imports.

= 1.1.0 =
* Replaced Firebase/Firestore persistence with dedicated WordPress database tables.
* Replaced Google Drive upload flow with native WordPress Media Library uploads.
* Added admin-only REST API and shortcode rendering.
* Added optional server-side Gemini configuration.
* Added legacy JSON/ZIP restore support with Media Library migration.
* Improved save sequencing, offline fallback safety, navigation and mobile header behavior.



= 1.7.4 =

* Redesigned Settings as a compact navigation rail with a responsive content panel.
* Reduced oversized controls, slide navigation arrows, image indicators and counters.
* Reorganized Galleries controls into separate display, search and filter groups.
* Improved text wrapping and icon alignment to prevent crowded or mushy controls.
* Versioned frontend assets under `client-v174` for cache-safe updates.

= 1.7.5 =
* Rebuilt Image Library filters into a responsive 5-column / 4-column / 2-column filter grid.
* Removed duplicate tag-chip filter controls; the Tag dropdown is now the single source of truth.
* Split saved filter presets and display controls into independent full-width rows.
* Replaced the previous container-query display panel layout with a robust responsive two-column desktop layout.
* Compact, consistent control sizing and clearer spacing for Layout & Display settings.
* Versioned frontend assets under `client-v175` to avoid stale cached files.
