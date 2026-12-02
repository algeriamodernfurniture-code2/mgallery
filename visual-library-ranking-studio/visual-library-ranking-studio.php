<?php
/**
 * Plugin Name: Visual Library & Ranking Studio
 * Description: A private visual asset library, gallery manager and ranking studio powered by the WordPress database and Media Library.
 * Version: 1.7.6
 * Requires at least: 6.4
 * Requires PHP: 7.4
 * Author: OpenAI
 * Text Domain: visual-library-ranking-studio
 */

if ( ! defined( 'ABSPATH' ) ) {
    exit;
}

define( 'VLRS_VERSION', '1.7.6' );
define( 'VLRS_FILE', __FILE__ );
define( 'VLRS_DIR', plugin_dir_path( __FILE__ ) );
define( 'VLRS_URL', plugin_dir_url( __FILE__ ) );

/** Return the current admin user's storage table suffix. */
function vlrs_current_user_id() {
    return (int) get_current_user_id();
}

/** Database schema: one table per entity type; records stay independently addressable. */
function vlrs_create_tables() {
    global $wpdb;
    require_once ABSPATH . 'wp-admin/includes/upgrade.php';

    $charset = $wpdb->get_charset_collate();
    $tables  = array(
        'workspaces'             => "CREATE TABLE {$wpdb->prefix}vlrs_workspaces (
            user_id bigint(20) unsigned NOT NULL,
            settings_json longtext NOT NULL,
            revision bigint(20) unsigned NOT NULL DEFAULT 0,
            updated_at datetime NOT NULL,
            PRIMARY KEY  (user_id)
        ) $charset;",
        'galleries'              => 'galleries',
        'assets'                 => 'assets',
        'gallery_assets'         => 'galleryAssets',
        'categories'             => 'categories',
        'tags'                   => 'tags',
        'rankings'               => 'rankings',
        'ranking_entries'        => 'rankingEntries',
        'criteria_categories'    => 'criteriaCategories',
        'criteria'               => 'criteria',
        'criteria_templates'     => 'criteriaTemplates',
        'pairwise_comparisons'   => 'pairwiseComparisons',
        'snapshots'              => 'snapshots',
        'favorites'              => 'favorites',
        'backup_records'         => 'backupRecords',
        'tournaments'            => 'tournaments',
        'tournament_matchups'    => 'tournamentMatchups',
        'elo_ratings'            => 'eloRatings',
        'elo_rating_history'     => 'eloRatingHistory',
        'smart_collections'      => 'smartCollections',
    );

    foreach ( $tables as $suffix => $collection ) {
        if ( 'workspaces' === $suffix ) {
            dbDelta( $collection );
            continue;
        }
        $table = $wpdb->prefix . 'vlrs_' . $suffix;
        $sql   = "CREATE TABLE $table (
            record_id varchar(191) NOT NULL,
            user_id bigint(20) unsigned NOT NULL,
            data longtext NOT NULL,
            updated_at datetime NOT NULL,
            PRIMARY KEY  (user_id,record_id),
            KEY user_updated (user_id,updated_at)
        ) $charset;";
        dbDelta( $sql );
    }
    $recovery_table = $wpdb->prefix . 'vlrs_recovery';
    $recovery_sql = "CREATE TABLE $recovery_table (
        id bigint(20) unsigned NOT NULL AUTO_INCREMENT,
        user_id bigint(20) unsigned NOT NULL,
        revision bigint(20) unsigned NOT NULL DEFAULT 0,
        snapshot_json longtext NOT NULL,
        created_at datetime NOT NULL,
        restored_at datetime NULL,
        PRIMARY KEY  (id),
        KEY user_created (user_id,created_at)
    ) $charset;";
    dbDelta( $recovery_sql );
    update_option( 'vlrs_db_version', VLRS_VERSION, false );
}
function vlrs_activate_plugin() {
    vlrs_create_tables();
    // Claim the installation for the administrator who activates the plugin.
    // If activation runs without a logged-in administrator context, the first
    // administrator to open the plugin claims it through vlrs_can_manage().
    if ( get_current_user_id() && current_user_can( 'manage_options' ) && ! get_option( 'vlrs_owner_user_id' ) ) {
        add_option( 'vlrs_owner_user_id', (int) get_current_user_id(), '', false );
    }
}
register_activation_hook( VLRS_FILE, 'vlrs_activate_plugin' );

function vlrs_maybe_upgrade_schema() {
    if ( get_option( 'vlrs_db_version' ) !== VLRS_VERSION ) {
        vlrs_create_tables();
    }
}
add_action( 'admin_init', 'vlrs_maybe_upgrade_schema' );
add_action( 'init', 'vlrs_maybe_upgrade_schema', 2 );

/** Claim legacy installations once, before capability checks hide the plugin menu. */
function vlrs_claim_owner_if_unset() {
    if ( get_option( 'vlrs_owner_user_id' ) || ! is_user_logged_in() || ! current_user_can( 'manage_options' ) ) {
        return;
    }
    add_option( 'vlrs_owner_user_id', (int) get_current_user_id(), '', false );
}
add_action( 'init', 'vlrs_claim_owner_if_unset', 1 );

/** The activating administrator owns this private, single-user workspace. */
function vlrs_can_manage() {
    if ( ! is_user_logged_in() || ! current_user_can( 'manage_options' ) ) {
        return false;
    }

    $owner_id = (int) get_option( 'vlrs_owner_user_id', 0 );
    if ( ! $owner_id ) {
        // One-time claim for installations activated by a system process.
        $candidate = (int) get_current_user_id();
        if ( $candidate > 0 ) {
            add_option( 'vlrs_owner_user_id', $candidate, '', false );
            $owner_id = (int) get_option( 'vlrs_owner_user_id', 0 );
        }
    }

    return $owner_id > 0 && $owner_id === (int) get_current_user_id();
}

/** Return REST payload errors consistently. */
function vlrs_error( $message, $status = 400, $code = 'vlrs_error' ) {
    return new WP_Error( $code, $message, array( 'status' => $status ) );
}

/** Maps workspace arrays to normalized storage tables. */
function vlrs_entity_tables() {
    return array(
        'galleries'            => 'galleries',
        'assets'               => 'assets',
        'galleryAssets'        => 'gallery_assets',
        'categories'           => 'categories',
        'tags'                 => 'tags',
        'rankings'             => 'rankings',
        'rankingEntries'       => 'ranking_entries',
        'criteriaCategories'   => 'criteria_categories',
        'criteria'             => 'criteria',
        'criteriaTemplates'    => 'criteria_templates',
        'pairwiseComparisons'  => 'pairwise_comparisons',
        'snapshots'            => 'snapshots',
        'favorites'            => 'favorites',
        'backupRecords'        => 'backup_records',
        'tournaments'           => 'tournaments',
        'tournamentMatchups'    => 'tournament_matchups',
        'eloRatings'            => 'elo_ratings',
        'eloRatingHistory'      => 'elo_rating_history',
        'smartCollections'      => 'smart_collections',
    );
}

function vlrs_get_workspace( WP_REST_Request $request ) {
    global $wpdb;
    $user_id = vlrs_current_user_id();
    $meta_table = $wpdb->prefix . 'vlrs_workspaces';
    $meta = $wpdb->get_row( $wpdb->prepare( "SELECT settings_json, revision FROM $meta_table WHERE user_id = %d", $user_id ), ARRAY_A );
    if ( $wpdb->last_error ) {
        return vlrs_error( 'The workspace metadata could not be read. No empty workspace was returned.', 500, 'vlrs_workspace_read_failed' );
    }
    if ( ! $meta ) {
        return rest_ensure_response( array( 'workspace' => null, 'revision' => 0 ) );
    }

    $settings = json_decode( $meta['settings_json'], true );
    if ( ! is_array( $settings ) ) {
        $settings = array();
    }
    $workspace = array( 'settings' => $settings );
    $revision = isset( $meta['revision'] ) ? (int) $meta['revision'] : 0;
    foreach ( vlrs_entity_tables() as $key => $suffix ) {
        $table = $wpdb->prefix . 'vlrs_' . $suffix;
        $rows  = $wpdb->get_results( $wpdb->prepare( "SELECT data FROM $table WHERE user_id = %d ORDER BY updated_at DESC", $user_id ), ARRAY_A );
        if ( $wpdb->last_error ) {
            return vlrs_error( 'The ' . $key . ' collection could not be read. No partial workspace was returned.', 500, 'vlrs_collection_read_failed' );
        }
        $items = array();
        foreach ( $rows as $row ) {
            $decoded = json_decode( $row['data'], true );
            if ( is_array( $decoded ) ) {
                $items[] = $decoded;
            }
        }
        $workspace[ $key ] = $items;
    }

    return rest_ensure_response( array( 'workspace' => $workspace, 'revision' => $revision ) );
}

function vlrs_save_workspace( WP_REST_Request $request ) {
    global $wpdb;
    $params = $request->get_json_params();
    $data = isset( $params['workspace'] ) && is_array( $params['workspace'] ) ? $params['workspace'] : null;
    if ( ! $data || ! isset( $data['settings'] ) || ! is_array( $data['settings'] ) ) {
        return vlrs_error( 'The workspace payload is incomplete.' );
    }

    $user_id = vlrs_current_user_id();
    $v16_collections = array( 'tournaments', 'tournamentMatchups', 'eloRatings', 'eloRatingHistory', 'smartCollections' );
    foreach ( vlrs_entity_tables() as $collection_key => $table_suffix ) {
        // v1.5 clients do not know about these collections. Preserve their server-side
        // data instead of interpreting an omitted property as an intentional deletion.
        if ( ! isset( $data[ $collection_key ] ) && in_array( $collection_key, $v16_collections, true ) ) {
            global $wpdb;
            $compat_table = $wpdb->prefix . 'vlrs_' . $table_suffix;
            $compat_rows = $wpdb->get_results( $wpdb->prepare( "SELECT data FROM $compat_table WHERE user_id = %d", $user_id ), ARRAY_A );
            if ( $wpdb->last_error ) {
                return vlrs_error( 'The existing ' . $collection_key . ' data could not be read safely. No changes were saved.', 500, 'vlrs_compatibility_read_failed' );
            }
            $data[ $collection_key ] = array();
            foreach ( $compat_rows as $compat_row ) {
                $compat_record = json_decode( $compat_row['data'], true );
                if ( is_array( $compat_record ) ) {
                    $data[ $collection_key ][] = $compat_record;
                }
            }
        }
        if ( ! isset( $data[ $collection_key ] ) || ! is_array( $data[ $collection_key ] ) ) {
            return vlrs_error( 'The workspace payload is missing the ' . $collection_key . ' collection.', 422 );
        }
    }

    foreach ( vlrs_entity_tables() as $collection_key => $table_suffix ) {
        if ( count( $data[ $collection_key ] ) > 20000 ) {
            return vlrs_error( 'The ' . $collection_key . ' collection exceeds the maximum record count.', 413, 'vlrs_collection_too_large' );
        }
        $seen_ids = array();
        foreach ( $data[ $collection_key ] as $record ) {
            if ( ! is_array( $record ) || empty( $record['id'] ) ) {
                return vlrs_error( 'The ' . $collection_key . ' collection contains a record without a valid ID. No changes were saved.', 422, 'vlrs_invalid_record' );
            }
            $record_id = sanitize_text_field( (string) $record['id'] );
            if ( '' === $record_id || strlen( $record_id ) > 191 || isset( $seen_ids[ $record_id ] ) ) {
                return vlrs_error( 'The ' . $collection_key . ' collection contains an invalid or duplicate record ID. No changes were saved.', 422, 'vlrs_invalid_record_id' );
            }
            $seen_ids[ $record_id ] = true;
        }
    }

    $owner_id = 'wp_user_' . $user_id;
    $expected_revision = isset( $params['revision'] ) ? max( 0, (int) $params['revision'] ) : null;
    $now = current_time( 'mysql', true );
    $meta_table = $wpdb->prefix . 'vlrs_workspaces';
    $settings = $data['settings'];
    // The authenticated WordPress account is the owner; client-supplied IDs are never trusted.
    $settings['ownerId'] = $owner_id;
    $settings['id'] = $owner_id;
    $settings_json = wp_json_encode( $settings );
    if ( ! is_string( $settings_json ) ) {
        return vlrs_error( 'Workspace settings could not be encoded as JSON.', 422 );
    }

    if ( false === $wpdb->query( 'START TRANSACTION' ) ) {
        return vlrs_error( 'The database could not begin a safe workspace transaction.', 500, 'vlrs_transaction_unavailable' );
    }
    // On a brand-new installation there is no row to lock. INSERT IGNORE creates
    // the unique row first, so two simultaneous first saves cannot race each other.
    $seed_result = $wpdb->query( $wpdb->prepare( "INSERT IGNORE INTO $meta_table (user_id, settings_json, revision, updated_at) VALUES (%d, %s, 0, %s)", $user_id, '{}', $now ) );
    if ( false === $seed_result ) {
        $wpdb->query( 'ROLLBACK' );
        return vlrs_error( 'The workspace could not be initialized safely.', 500, 'vlrs_workspace_seed_failed' );
    }
    $revision_value = $wpdb->get_var( $wpdb->prepare( "SELECT revision FROM $meta_table WHERE user_id = %d FOR UPDATE", $user_id ) );
    if ( $wpdb->last_error || null === $revision_value ) {
        $wpdb->query( 'ROLLBACK' );
        return vlrs_error( 'The current workspace revision could not be locked.', 500, 'vlrs_revision_lock_failed' );
    }
    $current_revision = (int) $revision_value;
    if ( null !== $expected_revision && $expected_revision !== $current_revision ) {
        $wpdb->query( 'ROLLBACK' );
        return vlrs_error( 'This workspace changed in another tab or session. Reload the latest version before saving your changes.', 409, 'vlrs_revision_conflict' );
    }
    $ok = true;
    $deletion_journal = array();

    // Upsert changed records and delete only records removed by the client. This avoids
    // rewriting the full image library every time a title or ranking score changes.
    foreach ( vlrs_entity_tables() as $key => $suffix ) {
        if ( ! $ok ) {
            break;
        }
        $table = $wpdb->prefix . 'vlrs_' . $suffix;
        $existing_rows = $wpdb->get_results(
            $wpdb->prepare( "SELECT record_id, data FROM $table WHERE user_id = %d", $user_id ),
            ARRAY_A
        );
        if ( $wpdb->last_error ) {
            $ok = false;
            break;
        }
        $existing = array();
        foreach ( $existing_rows as $row ) {
            $existing[ $row['record_id'] ] = $row['data'];
        }

        $items = isset( $data[ $key ] ) && is_array( $data[ $key ] ) ? $data[ $key ] : array();
        $seen = array();
        foreach ( $items as $item ) {
            if ( ! is_array( $item ) || empty( $item['id'] ) ) {
                continue;
            }
            $record_id = sanitize_text_field( (string) $item['id'] );
            if ( '' === $record_id || strlen( $record_id ) > 191 ) {
                continue;
            }
            $item['ownerId'] = $owner_id;
            $json = wp_json_encode( $item );
            if ( ! is_string( $json ) ) {
                $ok = false;
                break;
            }
            $seen[ $record_id ] = true;
            if ( ! array_key_exists( $record_id, $existing ) ) {
                $result = $wpdb->insert(
                    $table,
                    array(
                        'record_id' => $record_id,
                        'user_id'   => $user_id,
                        'data'      => $json,
                        'updated_at'=> $now,
                    ),
                    array( '%s', '%d', '%s', '%s' )
                );
                if ( false === $result ) {
                    $ok = false;
                    break;
                }
            } elseif ( $existing[ $record_id ] !== $json ) {
                $result = $wpdb->update(
                    $table,
                    array( 'data' => $json, 'updated_at' => $now ),
                    array( 'user_id' => $user_id, 'record_id' => $record_id ),
                    array( '%s', '%s' ),
                    array( '%d', '%s' )
                );
                if ( false === $result ) {
                    $ok = false;
                    break;
                }
            }
        }

        if ( $ok ) {
            foreach ( $existing as $record_id => $unused_json ) {
                if ( ! isset( $seen[ $record_id ] ) ) {
                    $deletion_journal[ $key ][ $record_id ] = isset( $existing[ $record_id ] ) ? $existing[ $record_id ] : null;
                    $deleted = $wpdb->delete(
                        $table,
                        array( 'user_id' => $user_id, 'record_id' => $record_id ),
                        array( '%d', '%s' )
                    );
                    if ( false === $deleted ) {
                        $ok = false;
                        break;
                    }
                }
            }
        }
    }

    if ( ! $ok ) {
        $wpdb->query( 'ROLLBACK' );
        return vlrs_error( 'The workspace could not be saved. Check the database and server error log.', 500, 'vlrs_save_failed' );
    }
    $next_revision = $current_revision + 1;
    $meta_result = $wpdb->replace(
        $meta_table,
        array(
            'user_id'       => $user_id,
            'settings_json' => $settings_json,
            'revision'      => $next_revision,
            'updated_at'    => $now,
        ),
        array( '%d', '%s', '%d', '%s' )
    );
    if ( false === $meta_result ) {
        $wpdb->query( 'ROLLBACK' );
        return vlrs_error( 'The workspace revision could not be committed.', 500, 'vlrs_revision_commit_failed' );
    }
    if ( ! empty( $deletion_journal ) ) {
        $recovery_table = $wpdb->prefix . 'vlrs_recovery';
        $snapshot_json = wp_json_encode( array( 'reason' => 'record_deletion', 'records' => $deletion_journal ) );
        if ( ! is_string( $snapshot_json ) || false === $wpdb->insert( $recovery_table, array( 'user_id' => $user_id, 'revision' => $current_revision, 'snapshot_json' => $snapshot_json, 'created_at' => $now ), array( '%d', '%d', '%s', '%s' ) ) ) {
            $wpdb->query( 'ROLLBACK' );
            return vlrs_error( 'Deletion recovery data could not be recorded. No records were removed.', 500, 'vlrs_recovery_journal_failed' );
        }
        $wpdb->query( $wpdb->prepare( "DELETE FROM $recovery_table WHERE user_id = %d AND id NOT IN (SELECT id FROM (SELECT id FROM $recovery_table WHERE user_id = %d ORDER BY id DESC LIMIT 10) keep_rows)", $user_id, $user_id ) );
    }
    if ( false === $wpdb->query( 'COMMIT' ) ) {
        $wpdb->query( 'ROLLBACK' );
        return vlrs_error( 'The workspace transaction could not be committed.', 500, 'vlrs_commit_failed' );
    }
    return rest_ensure_response( array( 'saved' => true, 'revision' => $next_revision, 'updatedAt' => gmdate( 'c' ) ) );
}

/** Uploads a file into the native Media Library; offloading plugins hook into this pipeline. */
function vlrs_upload_media( WP_REST_Request $request ) {
    if ( empty( $_FILES['file'] ) || ! is_array( $_FILES['file'] ) ) {
        return vlrs_error( 'Choose an image file to upload.' );
    }
    require_once ABSPATH . 'wp-admin/includes/file.php';
    require_once ABSPATH . 'wp-admin/includes/media.php';
    require_once ABSPATH . 'wp-admin/includes/image.php';

    $file = $_FILES['file'];
    if ( ! empty( $file['size'] ) && (int) $file['size'] > 26214400 ) {
        return vlrs_error( 'Images must be 25 MB or smaller.', 413 );
    }
    $image_info = ! empty( $file['tmp_name'] ) ? @getimagesize( $file['tmp_name'] ) : false;
    $supported_mimes = array( 'image/jpeg', 'image/png', 'image/gif', 'image/webp', 'image/avif', 'image/bmp' );
    if ( ! $image_info || empty( $image_info['mime'] ) || ! in_array( strtolower( $image_info['mime'] ), $supported_mimes, true ) ) {
        return vlrs_error( 'The upload must be a supported raster image (JPEG, PNG, GIF, WebP, AVIF or BMP). SVG and non-image files are not accepted.', 415 );
    }
    $checked_file = wp_check_filetype_and_ext( $file['tmp_name'], $file['name'] );
    if ( empty( $checked_file['type'] ) || ! in_array( strtolower( $checked_file['type'] ), $supported_mimes, true ) ) {
        return vlrs_error( 'WordPress could not verify this image file type.', 415, 'vlrs_media_type_invalid' );
    }
    if ( isset( $image_info[0], $image_info[1] ) && ( $image_info[0] > 12000 || $image_info[1] > 12000 ) ) {
        return vlrs_error( 'Image dimensions must not exceed 12,000 pixels on either side.', 413, 'vlrs_image_dimensions_exceeded' );
    }
    $attachment_id = media_handle_upload( 'file', 0, array(), array( 'test_form' => false ) );
    if ( is_wp_error( $attachment_id ) ) {
        return vlrs_error( $attachment_id->get_error_message(), 422, 'vlrs_media_upload_failed' );
    }

    $title = sanitize_text_field( $request->get_param( 'title' ) );
    if ( $title ) {
        wp_update_post( array( 'ID' => $attachment_id, 'post_title' => $title ) );
        update_post_meta( $attachment_id, '_wp_attachment_image_alt', $title );
    }
    update_post_meta( $attachment_id, '_vlrs_asset_id', sanitize_text_field( $request->get_param( 'asset_id' ) ) );
    update_post_meta( $attachment_id, '_vlrs_owner_user_id', vlrs_current_user_id() );
    update_post_meta( $attachment_id, '_vlrs_content_hash', sanitize_text_field( $request->get_param( 'content_hash' ) ) );
    update_post_meta( $attachment_id, '_vlrs_source_image_url', esc_url_raw( $request->get_param( 'original_source_url' ) ) );
    update_post_meta( $attachment_id, '_vlrs_source_webpage_url', esc_url_raw( $request->get_param( 'original_webpage_url' ) ) );

    $metadata = wp_get_attachment_metadata( $attachment_id );
    return rest_ensure_response(
        array(
            'id'       => (int) $attachment_id,
            'url'      => wp_get_attachment_url( $attachment_id ),
            'mime'     => get_post_mime_type( $attachment_id ),
            'fileSize' => isset( $file['size'] ) ? (int) $file['size'] : 0,
            'width'    => isset( $metadata['width'] ) ? (int) $metadata['width'] : 0,
            'height'   => isset( $metadata['height'] ) ? (int) $metadata['height'] : 0,
        )
    );
}

function vlrs_delete_media( WP_REST_Request $request ) {
    $attachment_id = (int) $request['id'];
    $post = get_post( $attachment_id );
    if ( ! $post || 'attachment' !== $post->post_type || ! wp_attachment_is_image( $attachment_id ) ) {
        return vlrs_error( 'Image attachment not found.', 404 );
    }
    if ( ! current_user_can( 'delete_post', $attachment_id ) ) {
        return vlrs_error( 'You are not allowed to delete this media attachment.', 403 );
    }
    if ( '' === (string) get_post_meta( $attachment_id, '_vlrs_asset_id', true ) || (int) get_post_meta( $attachment_id, '_vlrs_owner_user_id', true ) !== vlrs_current_user_id() ) {
        return vlrs_error( 'This image is not owned by the active Visual Library workspace and will not be deleted.', 403, 'vlrs_media_not_owned' );
    }
    // Move to the WordPress Media Trash instead of permanent deletion so the VLRS recovery journal can restore it.
    $deleted = wp_trash_post( $attachment_id );
    if ( ! $deleted ) {
        return vlrs_error( 'The media attachment could not be deleted.', 500 );
    }
    return rest_ensure_response( array( 'deleted' => true ) );
}

/** Fetch external URLs with WordPress URL validation and safe redirect handling. */
function vlrs_safe_remote_get( $url, $timeout = 15, $max_bytes = 26214400 ) {
    $url = esc_url_raw( trim( (string) $url ) );
    if ( ! $url || ! wp_http_validate_url( $url ) ) {
        return new WP_Error( 'vlrs_invalid_url', 'The URL is invalid or points to a private/internal address.' );
    }
    $response = wp_safe_remote_get(
        $url,
        array(
            'timeout'             => $timeout,
            'redirection'         => 4,
            'limit_response_size' => $max_bytes + 1,
            'reject_unsafe_urls'  => true,
            'user-agent'          => 'VisualLibraryRankingStudio/' . VLRS_VERSION . ' WordPress',
            'headers'             => array( 'Accept' => 'image/avif,image/webp,image/png,image/jpeg,text/html,text/csv,*/*;q=0.8' ),
        )
    );
    if ( is_wp_error( $response ) ) {
        return $response;
    }
    $code = (int) wp_remote_retrieve_response_code( $response );
    if ( $code < 200 || $code >= 300 ) {
        return new WP_Error( 'vlrs_remote_http', sprintf( 'Remote server returned HTTP %d.', $code ), array( 'status' => $code ) );
    }
    $body = wp_remote_retrieve_body( $response );
    if ( strlen( $body ) > $max_bytes ) {
        return new WP_Error( 'vlrs_remote_too_large', 'The remote file exceeds the configured size limit.', array( 'status' => 413 ) );
    }
    return array(
        'body'        => $body,
        'contentType' => strtolower( (string) wp_remote_retrieve_header( $response, 'content-type' ) ),
        'finalUrl'    => isset( $response['http_response'] ) ? $url : $url,
    );
}

function vlrs_import_image_url( WP_REST_Request $request ) {
    $url = $request->get_param( 'url' );
    if ( ! is_string( $url ) || '' === trim( $url ) ) {
        return vlrs_error( 'A valid image URL is required.' );
    }
    $max_mb = max( 1, min( 25, (int) $request->get_param( 'maxFileSizeMb' ) ) );
    $remote = vlrs_safe_remote_get( $url, 20, $max_mb * 1024 * 1024 );
    if ( is_wp_error( $remote ) ) {
        return vlrs_error( $remote->get_error_message(), 422, $remote->get_error_code() );
    }
    if ( false !== strpos( $remote['contentType'], 'text/html' ) || false !== strpos( $remote['contentType'], 'xhtml' ) ) {
        return new WP_REST_Response( array( 'error' => 'This URL returned a webpage, not an image. Use Webpage Extraction instead.', 'isHtmlWebpage' => true ), 415 );
    }
    $image_info = function_exists( 'getimagesizefromstring' ) ? @getimagesizefromstring( $remote['body'] ) : false;
    if ( ! $image_info || empty( $image_info['mime'] ) || 0 !== strpos( $image_info['mime'], 'image/' ) || 'image/svg+xml' === $image_info['mime'] ) {
        return new WP_REST_Response( array( 'error' => 'The remote file is not a supported raster image.', 'isHtmlWebpage' => false ), 415 );
    }
    $mime = strtolower( $image_info['mime'] );
    $extensions = array( 'image/jpeg' => 'jpg', 'image/png' => 'png', 'image/gif' => 'gif', 'image/webp' => 'webp', 'image/avif' => 'avif', 'image/bmp' => 'bmp' );
    if ( ! isset( $extensions[ $mime ] ) ) {
        return new WP_REST_Response( array( 'error' => 'This image format is not supported by the importer.' ), 415 );
    }
    $path = wp_parse_url( $url, PHP_URL_PATH );
    $filename = $path ? basename( $path ) : '';
    if ( ! $filename || false === strpos( $filename, '.' ) ) {
        $filename = 'imported-image.' . $extensions[ $mime ];
    }
    return rest_ensure_response(
        array(
            'sourceUrl' => $url,
            'finalUrl'  => $remote['finalUrl'],
            'filename'  => sanitize_file_name( $filename ),
            'mimeType'  => $mime,
            'fileSize'  => strlen( $remote['body'] ),
            'width'     => isset( $image_info[0] ) ? (int) $image_info[0] : 1200,
            'height'    => isset( $image_info[1] ) ? (int) $image_info[1] : 900,
            'contentHash' => hash( 'sha256', $remote['body'] ),
        )
    );
}

/** Download a validated remote image directly into the WordPress Media Library. */
function vlrs_attach_remote_image( WP_REST_Request $request ) {
    $url = $request->get_param( 'url' );
    if ( ! is_string( $url ) || '' === trim( $url ) ) {
        return vlrs_error( 'A valid image URL is required.' );
    }
    $max_mb = max( 1, min( 25, (int) $request->get_param( 'maxFileSizeMb' ) ) );
    $remote = vlrs_safe_remote_get( $url, 25, $max_mb * 1024 * 1024 );
    if ( is_wp_error( $remote ) ) {
        return vlrs_error( $remote->get_error_message(), 422, $remote->get_error_code() );
    }
    $image_info = function_exists( 'getimagesizefromstring' ) ? @getimagesizefromstring( $remote['body'] ) : false;
    if ( ! $image_info || empty( $image_info['mime'] ) || ! in_array( strtolower( $image_info['mime'] ), array( 'image/jpeg', 'image/png', 'image/gif', 'image/webp', 'image/avif', 'image/bmp' ), true ) ) {
        return vlrs_error( 'The remote file is not a supported raster image.', 415, 'vlrs_remote_image_type_invalid' );
    }
    if ( isset( $image_info[0], $image_info[1] ) && ( $image_info[0] > 12000 || $image_info[1] > 12000 ) ) {
        return vlrs_error( 'Image dimensions must not exceed 12,000 pixels on either side.', 413, 'vlrs_image_dimensions_exceeded' );
    }
    $actual_hash = hash( 'sha256', $remote['body'] );
    $submitted_hash = sanitize_text_field( (string) $request->get_param( 'contentHash' ) );
    if ( preg_match( '/^sha256_([a-f0-9]{64})$/i', $submitted_hash, $hash_match ) && ! hash_equals( strtolower( $hash_match[1] ), $actual_hash ) ) {
        return vlrs_error( 'The remote image changed after it was reviewed. Verify the image again before importing.', 409, 'vlrs_remote_image_changed' );
    }
    $asset_id = sanitize_text_field( (string) $request->get_param( 'assetId' ) );
    if ( '' === $asset_id || strlen( $asset_id ) > 191 ) {
        return vlrs_error( 'A valid VLRS asset ID is required for this Media Library import.', 422, 'vlrs_asset_id_required' );
    }
    $target_hash = $submitted_hash ? $submitted_hash : 'sha256_' . $actual_hash;
    $existing_attachment_ids = get_posts( array(
        'post_type' => 'attachment',
        'post_status' => array( 'inherit', 'trash' ),
        'posts_per_page' => 2,
        'fields' => 'ids',
        'no_found_rows' => true,
        'meta_query' => array(
            array( 'key' => '_vlrs_asset_id', 'value' => $asset_id ),
            array( 'key' => '_vlrs_owner_user_id', 'value' => vlrs_current_user_id() ),
        ),
    ) );
    if ( ! empty( $existing_attachment_ids ) ) {
        $existing_id = (int) $existing_attachment_ids[0];
        $existing_hash = (string) get_post_meta( $existing_id, '_vlrs_content_hash', true );
        if ( $existing_hash !== $target_hash ) {
            return vlrs_error( 'This VLRS asset ID is already linked to a different Media Library file. No duplicate attachment was created.', 409, 'vlrs_asset_attachment_conflict' );
        }
        $existing_post = get_post( $existing_id );
        if ( $existing_post && 'trash' === $existing_post->post_status ) {
            wp_untrash_post( $existing_id );
        }
        $existing_metadata = wp_get_attachment_metadata( $existing_id );
        $existing_path = get_attached_file( $existing_id );
        return rest_ensure_response( array(
            'id' => $existing_id,
            'url' => wp_get_attachment_url( $existing_id ),
            'mime' => get_post_mime_type( $existing_id ),
            'fileSize' => $existing_path && file_exists( $existing_path ) ? (int) filesize( $existing_path ) : strlen( $remote['body'] ),
            'width' => isset( $existing_metadata['width'] ) ? (int) $existing_metadata['width'] : (int) $image_info[0],
            'height' => isset( $existing_metadata['height'] ) ? (int) $existing_metadata['height'] : (int) $image_info[1],
            'contentHash' => $target_hash,
            'reused' => true,
        ) );
    }
    $extensions = array( 'image/jpeg' => 'jpg', 'image/png' => 'png', 'image/gif' => 'gif', 'image/webp' => 'webp', 'image/avif' => 'avif', 'image/bmp' => 'bmp' );
    $mime = strtolower( $image_info['mime'] );
    $path = wp_parse_url( $url, PHP_URL_PATH );
    $filename = $path ? sanitize_file_name( basename( $path ) ) : '';
    if ( ! $filename || false === strpos( $filename, '.' ) ) {
        $filename = 'vlrs-import-' . wp_generate_password( 8, false, false ) . '.' . $extensions[ $mime ];
    }
    $temporary = wp_tempnam( $filename );
    if ( ! $temporary || false === file_put_contents( $temporary, $remote['body'] ) ) {
        if ( $temporary && file_exists( $temporary ) ) {
            wp_delete_file( $temporary );
        }
        return vlrs_error( 'WordPress could not prepare the remote image for import.', 500, 'vlrs_remote_temp_failed' );
    }
    require_once ABSPATH . 'wp-admin/includes/file.php';
    require_once ABSPATH . 'wp-admin/includes/media.php';
    require_once ABSPATH . 'wp-admin/includes/image.php';
    $file_array = array( 'name' => $filename, 'tmp_name' => $temporary );
    $title = sanitize_text_field( (string) $request->get_param( 'title' ) );
    $attachment_id = media_handle_sideload( $file_array, 0, $title ? $title : $filename );
    if ( is_wp_error( $attachment_id ) ) {
        if ( file_exists( $temporary ) ) {
            wp_delete_file( $temporary );
        }
        return vlrs_error( $attachment_id->get_error_message(), 422, 'vlrs_remote_sideload_failed' );
    }
    update_post_meta( $attachment_id, '_vlrs_asset_id', $asset_id );
    update_post_meta( $attachment_id, '_vlrs_owner_user_id', vlrs_current_user_id() );
    update_post_meta( $attachment_id, '_vlrs_content_hash', $target_hash );
    update_post_meta( $attachment_id, '_vlrs_source_image_url', esc_url_raw( $url ) );
    update_post_meta( $attachment_id, '_vlrs_source_webpage_url', esc_url_raw( (string) $request->get_param( 'sourceWebpageUrl' ) ) );
    if ( $title ) {
        update_post_meta( $attachment_id, '_wp_attachment_image_alt', $title );
    }
    $metadata = wp_get_attachment_metadata( $attachment_id );
    $file_path = get_attached_file( $attachment_id );
    return rest_ensure_response( array(
        'id' => (int) $attachment_id,
        'url' => wp_get_attachment_url( $attachment_id ),
        'mime' => get_post_mime_type( $attachment_id ),
        'fileSize' => $file_path && file_exists( $file_path ) ? (int) filesize( $file_path ) : strlen( $remote['body'] ),
        'width' => isset( $metadata['width'] ) ? (int) $metadata['width'] : (int) $image_info[0],
        'height' => isset( $metadata['height'] ) ? (int) $metadata['height'] : (int) $image_info[1],
        'contentHash' => 'sha256_' . $actual_hash,
    ) );
}

function vlrs_import_sheet_csv( WP_REST_Request $request ) {
    $url = $request->get_param( 'url' );
    $remote = vlrs_safe_remote_get( $url, 20, 5 * 1024 * 1024 );
    if ( is_wp_error( $remote ) ) {
        return vlrs_error( $remote->get_error_message(), 422, $remote->get_error_code() );
    }
    return rest_ensure_response( array( 'sourceUrl' => $url, 'finalUrl' => $remote['finalUrl'], 'csvText' => $remote['body'] ) );
}

function vlrs_import_webpage_url( WP_REST_Request $request ) {
    $url = $request->get_param( 'url' );
    if ( ! is_string( $url ) || '' === trim( $url ) ) {
        return vlrs_error( 'A valid webpage URL is required.' );
    }
    $remote = vlrs_safe_remote_get( $url, 15, 5 * 1024 * 1024 );
    if ( is_wp_error( $remote ) ) {
        return rest_ensure_response( array( 'webpageUrl' => $url, 'finalUrl' => $url, 'pageTitle' => $url, 'pageDescription' => $remote->get_error_message(), 'candidates' => array(), 'bookmarkOnly' => true ) );
    }
    if ( 0 === strpos( $remote['contentType'], 'image/' ) ) {
        return rest_ensure_response( array( 'webpageUrl' => $url, 'finalUrl' => $remote['finalUrl'], 'pageTitle' => basename( wp_parse_url( $remote['finalUrl'], PHP_URL_PATH ) ), 'pageDescription' => 'Direct image link detected.', 'candidates' => array( array( 'url' => $remote['finalUrl'], 'label' => 'Direct Image Resource', 'source' => 'Direct Image' ) ), 'bookmarkOnly' => false ) );
    }

    $html = (string) $remote['body'];
    $base = $remote['finalUrl'];
    $title = $url;
    $description = '';
    if ( preg_match( '/<title[^>]*>(.*?)<\/title>/is', $html, $match ) ) {
        $title = wp_strip_all_tags( html_entity_decode( $match[1], ENT_QUOTES, 'UTF-8' ) );
    }
    if ( preg_match( '/<meta[^>]+(?:property|name)=["\'](?:og:description|description)["\'][^>]+content=["\']([^"\']*)["\']/i', $html, $match ) ) {
        $description = sanitize_text_field( html_entity_decode( $match[1], ENT_QUOTES, 'UTF-8' ) );
    }

    $candidates = array();
    $seen = array();
    $add = function( $raw, $label, $source ) use ( &$candidates, &$seen, $base ) {
        $candidate = esc_url_raw( html_entity_decode( trim( (string) $raw ), ENT_QUOTES, 'UTF-8' ) );
        if ( ! $candidate ) {
            return;
        }
        if ( 0 === strpos( $candidate, '//' ) ) {
            $base_parts = wp_parse_url( $base );
            $candidate = ( isset( $base_parts['scheme'] ) ? $base_parts['scheme'] : 'https' ) . ':' . $candidate;
        } elseif ( 0 !== strpos( $candidate, 'http://' ) && 0 !== strpos( $candidate, 'https://' ) ) {
            $base_parts = wp_parse_url( $base );
            if ( ! empty( $base_parts['scheme'] ) && ! empty( $base_parts['host'] ) ) {
                $origin = $base_parts['scheme'] . '://' . $base_parts['host'] . ( ! empty( $base_parts['port'] ) ? ':' . (int) $base_parts['port'] : '' );
                if ( 0 === strpos( $candidate, '/' ) ) {
                    $candidate = $origin . $candidate;
                } else {
                    $base_path = isset( $base_parts['path'] ) ? $base_parts['path'] : '/';
                    $directory = trailingslashit( dirname( $base_path ) );
                    $candidate = $origin . $directory . $candidate;
                }
            }
        }
        if ( ! wp_http_validate_url( $candidate ) || preg_match( '/\.svg(?:$|[?#])/i', $candidate ) || isset( $seen[ $candidate ] ) ) {
            return;
        }
        $seen[ $candidate ] = true;
        $candidates[] = array( 'url' => $candidate, 'label' => $label, 'source' => $source );
    };

    if ( preg_match_all( '/<meta[^>]+(?:property|name)=["\'](?:og:image|twitter:image)["\'][^>]+content=["\']([^"\']+)["\']/i', $html, $matches ) ) {
        foreach ( $matches[1] as $match ) {
            $add( $match, 'Social preview image', 'Open Graph / Twitter' );
        }
    }
    if ( preg_match_all( '/<img[^>]+(?:src|data-src)=["\']([^"\']+)["\'][^>]*>/i', $html, $matches ) ) {
        foreach ( array_slice( $matches[1], 0, 30 ) as $match ) {
            $add( $match, 'Page image', 'HTML image' );
        }
    }
    return rest_ensure_response( array( 'webpageUrl' => $url, 'finalUrl' => $remote['finalUrl'], 'pageTitle' => $title, 'pageDescription' => $description, 'candidates' => array_slice( $candidates, 0, 25 ), 'bookmarkOnly' => empty( $candidates ) ) );
}

/** Read an attachment from local disk or its public offloaded URL for Gemini. */
function vlrs_get_attachment_inline_data( $attachment_id ) {
    $attachment_id = (int) $attachment_id;
    if ( ! $attachment_id || ! wp_attachment_is_image( $attachment_id ) ) {
        return null;
    }
    $mime = (string) get_post_mime_type( $attachment_id );
    if ( 0 !== strpos( $mime, 'image/' ) || 'image/svg+xml' === $mime ) {
        return null;
    }

    $bytes = '';
    $file = get_attached_file( $attachment_id );
    if ( $file && file_exists( $file ) && filesize( $file ) <= 26214400 ) {
        $bytes = file_get_contents( $file );
    }
    if ( ! $bytes ) {
        $attachment_url = wp_get_attachment_url( $attachment_id );
        if ( $attachment_url ) {
            $remote = vlrs_safe_remote_get( $attachment_url, 20, 26214400 );
            if ( ! is_wp_error( $remote ) && 0 === strpos( $remote['contentType'], 'image/' ) ) {
                $bytes = $remote['body'];
            }
        }
    }
    if ( ! $bytes ) {
        return null;
    }
    return array( 'inline_data' => array( 'mime_type' => $mime, 'data' => base64_encode( $bytes ) ) );
}

/** Verify an attachment is mapped to the requested VLRS asset and current workspace owner. */
function vlrs_attachment_belongs_to_asset( $attachment_id, $asset_id ) {
    $attachment_id = (int) $attachment_id;
    $asset_id = sanitize_text_field( (string) $asset_id );
    if ( ! $attachment_id || '' === $asset_id || ! wp_attachment_is_image( $attachment_id ) ) {
        return false;
    }
    $mapped_asset = (string) get_post_meta( $attachment_id, '_vlrs_asset_id', true );
    $mapped_owner = (int) get_post_meta( $attachment_id, '_vlrs_owner_user_id', true );
    if ( $mapped_asset !== $asset_id || ( 0 !== $mapped_owner && $mapped_owner !== vlrs_current_user_id() ) ) {
        return false;
    }
    global $wpdb;
    $asset_table = $wpdb->prefix . 'vlrs_assets';
    $exists = $wpdb->get_var( $wpdb->prepare( "SELECT record_id FROM $asset_table WHERE user_id = %d AND record_id = %s", vlrs_current_user_id(), $asset_id ) );
    return (string) $exists === $asset_id;
}

/** Verify an attachment belongs to this app asset before reusing it on restore. */
function vlrs_verify_media( WP_REST_Request $request ) {
    $attachment_id = (int) $request['id'];
    if ( ! $attachment_id || ! wp_attachment_is_image( $attachment_id ) ) {
        return rest_ensure_response( array( 'valid' => false ) );
    }
    if ( ! current_user_can( 'read_post', $attachment_id ) ) {
        return vlrs_error( 'You are not allowed to access this media attachment.', 403 );
    }
    $asset_id = sanitize_text_field( (string) $request->get_param( 'assetId' ) );
    $content_hash = sanitize_text_field( (string) $request->get_param( 'contentHash' ) );
    $stored_content_hash = (string) get_post_meta( $attachment_id, '_vlrs_content_hash', true );
    $valid = vlrs_attachment_belongs_to_asset( $attachment_id, $asset_id ) && '' !== $content_hash && $stored_content_hash === $content_hash;
    return rest_ensure_response( array(
        'valid' => $valid,
        'id'    => $attachment_id,
        'url'   => $valid ? wp_get_attachment_url( $attachment_id ) : '',
        'mime'  => $valid ? get_post_mime_type( $attachment_id ) : '',
    ) );
}

/** Return one owned image attachment as an inline data URL for portable backups. */
/** Compute the same 64-bit perceptual hash on the server when a CDN/offloader blocks canvas CORS. */
function vlrs_media_perceptual_hash( WP_REST_Request $request ) {
    $attachment_id = absint( $request['id'] );
    $asset_id = sanitize_text_field( (string) $request->get_param( 'assetId' ) );
    $attachment = get_post( $attachment_id );
    if ( ! $attachment || 'attachment' !== $attachment->post_type || ! wp_attachment_is_image( $attachment_id ) ) {
        return vlrs_error( 'Image attachment not found.', 404, 'vlrs_media_not_found' );
    }
    if ( (int) get_post_meta( $attachment_id, '_vlrs_owner_user_id', true ) !== vlrs_current_user_id() || (string) get_post_meta( $attachment_id, '_vlrs_asset_id', true ) !== $asset_id ) {
        return vlrs_error( 'This media attachment is not linked to the requested VLRS asset.', 403, 'vlrs_media_not_owned' );
    }
    $file_path = get_attached_file( $attachment_id );
    $temporary_source = '';
    if ( ! $file_path || ! is_readable( $file_path ) ) {
        // Offloaders may remove the local original. Use the attachment's configured URL
        // through the same SSRF-safe fetcher used by other server-side image operations.
        $inline = vlrs_get_attachment_inline_data( $attachment_id );
        $source_bytes = ! empty( $inline['inline_data']['data'] ) ? base64_decode( $inline['inline_data']['data'], true ) : false;
        if ( ! is_string( $source_bytes ) || strlen( $source_bytes ) > 26214400 ) {
            return vlrs_error( 'The original media file is not readable locally or through the configured offloading URL.', 422, 'vlrs_media_file_unavailable' );
        }
        $temporary_source = wp_tempnam( 'vlrs-source-image' );
        if ( ! $temporary_source || false === file_put_contents( $temporary_source, $source_bytes ) ) {
            if ( $temporary_source && file_exists( $temporary_source ) ) {
                wp_delete_file( $temporary_source );
            }
            return vlrs_error( 'The offloaded image could not be prepared for visual comparison.', 500, 'vlrs_image_temp_failed' );
        }
        $file_path = $temporary_source;
    }
    $editor = wp_get_image_editor( $file_path );
    if ( is_wp_error( $editor ) ) {
        if ( $temporary_source && file_exists( $temporary_source ) ) {
            wp_delete_file( $temporary_source );
        }
        return vlrs_error( 'WordPress could not open this image for visual comparison.', 422, 'vlrs_image_editor_unavailable' );
    }
    if ( $temporary_source && file_exists( $temporary_source ) ) {
        wp_delete_file( $temporary_source );
    }
    $resized = $editor->resize( 32, 32, false );
    if ( is_wp_error( $resized ) ) {
        return vlrs_error( 'WordPress could not resize this image for visual comparison.', 422, 'vlrs_image_resize_failed' );
    }
    $temporary = wp_tempnam( 'vlrs-perceptual-hash.png' );
    if ( ! $temporary ) {
        return vlrs_error( 'A temporary image could not be created for visual comparison.', 500, 'vlrs_image_temp_failed' );
    }
    $saved = $editor->save( $temporary, 'image/png' );
    if ( is_wp_error( $saved ) ) {
        wp_delete_file( $temporary );
        return vlrs_error( 'The resized image could not be saved for visual comparison.', 500, 'vlrs_image_resize_save_failed' );
    }
    $saved_path = ! empty( $saved['path'] ) ? $saved['path'] : $temporary;
    $binary = is_readable( $saved_path ) ? file_get_contents( $saved_path ) : false;
    $gray = array();
    if ( is_string( $binary ) && function_exists( 'imagecreatefromstring' ) && function_exists( 'imagecreatetruecolor' ) ) {
        $source_image = @imagecreatefromstring( $binary );
        if ( $source_image ) {
            // Match the browser path: stretch the source into an exact 32 × 32 sample.
            $image = imagecreatetruecolor( 32, 32 );
            imagecopyresampled( $image, $source_image, 0, 0, 0, 0, 32, 32, imagesx( $source_image ), imagesy( $source_image ) );
            for ( $y = 0; $y < 32; $y++ ) {
                for ( $x = 0; $x < 32; $x++ ) {
                    $rgb = imagecolorat( $image, $x, $y );
                    $gray[] = 0.299 * ( ( $rgb >> 16 ) & 255 ) + 0.587 * ( ( $rgb >> 8 ) & 255 ) + 0.114 * ( $rgb & 255 );
                }
            }
            imagedestroy( $image );
            imagedestroy( $source_image );
        }
    } elseif ( is_string( $binary ) && class_exists( 'Imagick' ) ) {
        try {
            $image = new Imagick();
            $image->readImageBlob( $binary );
            $image->resizeImage( 32, 32, Imagick::FILTER_LANCZOS, 1, false );
            $pixels = $image->exportImagePixels( 0, 0, 32, 32, 'RGB', Imagick::PIXEL_CHAR );
            for ( $index = 0; $index < 1024; $index++ ) {
                $offset = $index * 3;
                $gray[] = 0.299 * $pixels[ $offset ] + 0.587 * $pixels[ $offset + 1 ] + 0.114 * $pixels[ $offset + 2 ];
            }
            $image->clear();
            $image->destroy();
        } catch ( Exception $exception ) {
            $gray = array();
        }
    }
    if ( $saved_path !== $temporary && file_exists( $saved_path ) ) {
        wp_delete_file( $saved_path );
    }
    if ( file_exists( $temporary ) ) {
        wp_delete_file( $temporary );
    }
    if ( 1024 !== count( $gray ) ) {
        return vlrs_error( 'The server has no supported image decoder for perceptual hashing. Enable GD or Imagick, or allow image CORS on the offloader.', 500, 'vlrs_image_decode_failed' );
    }
    $cos_x = array();
    $cos_y = array();
    for ( $frequency = 0; $frequency < 8; $frequency++ ) {
        for ( $coordinate = 0; $coordinate < 32; $coordinate++ ) {
            $cosine = cos( ( ( 2 * $coordinate + 1 ) * $frequency * M_PI ) / 64 );
            $cos_x[ $frequency ][ $coordinate ] = $cosine;
            $cos_y[ $frequency ][ $coordinate ] = $cosine;
        }
    }
    $coefficients = array();
    for ( $v = 0; $v < 8; $v++ ) {
        for ( $u = 0; $u < 8; $u++ ) {
            $sum = 0.0;
            for ( $y = 0; $y < 32; $y++ ) {
                for ( $x = 0; $x < 32; $x++ ) {
                    $sum += $gray[ $y * 32 + $x ] * $cos_x[ $u ][ $x ] * $cos_y[ $v ][ $y ];
                }
            }
            $coefficients[] = $sum;
        }
    }
    $sorted = array_slice( $coefficients, 1 );
    sort( $sorted, SORT_NUMERIC );
    $median = $sorted[ (int) floor( count( $sorted ) / 2 ) ];
    $bits = '';
    foreach ( $coefficients as $coefficient ) {
        $bits .= $coefficient > $median ? '1' : '0';
    }
    $hash = '';
    for ( $index = 0; $index < 64; $index += 4 ) {
        $hash .= dechex( bindec( substr( $bits, $index, 4 ) ) );
    }
    return rest_ensure_response( array( 'perceptualHash' => str_pad( $hash, 16, '0', STR_PAD_LEFT ) ) );
}

function vlrs_export_media( WP_REST_Request $request ) {
    $attachment_id = (int) $request['id'];
    if ( ! $attachment_id || ! wp_attachment_is_image( $attachment_id ) ) {
        return vlrs_error( 'Image attachment not found.', 404 );
    }
    if ( ! current_user_can( 'read_post', $attachment_id ) ) {
        return vlrs_error( 'You are not allowed to export this media attachment.', 403 );
    }
    if ( '' === (string) get_post_meta( $attachment_id, '_vlrs_asset_id', true ) || ( (int) get_post_meta( $attachment_id, '_vlrs_owner_user_id', true ) > 0 && (int) get_post_meta( $attachment_id, '_vlrs_owner_user_id', true ) !== vlrs_current_user_id() ) ) {
        return vlrs_error( 'This image is not managed by the active Visual Library workspace.', 403, 'vlrs_media_not_owned' );
    }
    $inline = vlrs_get_attachment_inline_data( $attachment_id );
    if ( ! $inline || empty( $inline['inline_data']['data'] ) || empty( $inline['inline_data']['mime_type'] ) ) {
        return vlrs_error( 'The image file could not be read from local or offloaded storage.', 422, 'vlrs_media_export_failed' );
    }
    $mime = $inline['inline_data']['mime_type'];
    return rest_ensure_response( array(
        'attachmentId' => $attachment_id,
        'mimeType'     => $mime,
        'dataUrl'      => 'data:' . $mime . ';base64,' . $inline['inline_data']['data'],
    ) );
}

/** Convert an existing inline_data payload into the Interactions API image format. */
function vlrs_interaction_image_part( $image ) {
    if ( ! is_array( $image ) || empty( $image['inline_data']['data'] ) || empty( $image['inline_data']['mime_type'] ) ) {
        return null;
    }
    return array(
        'type'      => 'image',
        'mime_type' => sanitize_mime_type( $image['inline_data']['mime_type'] ),
        'data'      => preg_replace( '/[^A-Za-z0-9+\/=]/', '', $image['inline_data']['data'] ),
    );
}

/** Convert a data URL into an Interactions API image part, rejecting SVG and malformed input. */
function vlrs_interaction_image_from_data_url( $data_url ) {
    if ( ! is_string( $data_url ) || ! preg_match( '/^data:(image\/(?!svg\+xml)[a-zA-Z0-9.+-]+);base64,([A-Za-z0-9+\/=\r\n]+)$/', $data_url, $match ) ) {
        return null;
    }
    return array(
        'type'      => 'image',
        'mime_type' => sanitize_mime_type( $match[1] ),
        'data'      => preg_replace( '/[^A-Za-z0-9+\/=]/', '', $match[2] ),
    );
}

function vlrs_ai_assist( WP_REST_Request $request ) {
    if ( '1' !== (string) get_option( 'vlrs_ai_enabled', '0' ) ) {
        return vlrs_error( 'AI features are disabled. Enable Gemini in Visual Library → Settings to use AI assistance.', 400, 'vlrs_ai_disabled' );
    }
    $api_key = trim( (string) get_option( 'vlrs_gemini_api_key', '' ) );
    if ( '' === $api_key ) {
        return vlrs_error( 'Gemini is optional and is not configured yet. Add the API key under WordPress Admin → Visual Library → Settings.', 400, 'vlrs_ai_not_configured' );
    }
    $body = $request->get_json_params();
    $action = isset( $body['action'] ) ? sanitize_key( $body['action'] ) : '';
    $asset = isset( $body['asset'] ) && is_array( $body['asset'] ) ? $body['asset'] : array();
    $second = isset( $body['secondAsset'] ) && is_array( $body['secondAsset'] ) ? $body['secondAsset'] : array();
    $categories = isset( $body['existingCategories'] ) && is_array( $body['existingCategories'] ) ? array_map( 'sanitize_text_field', $body['existingCategories'] ) : array();
    $tags = isset( $body['existingTags'] ) && is_array( $body['existingTags'] ) ? array_map( 'sanitize_text_field', $body['existingTags'] ) : array();

    if ( strlen( wp_json_encode( $body ) ) > 6 * 1024 * 1024 ) {
        return vlrs_error( 'AI request is too large. Reduce the selected image payload or use a Media Library attachment.', 413, 'vlrs_ai_payload_too_large' );
    }
    if ( 'analyze_asset' === $action || 'compare_pair' === $action ) {
        if ( ! empty( $asset['attachmentId'] ) && ! vlrs_attachment_belongs_to_asset( $asset['attachmentId'], $asset['id'] ?? '' ) ) {
            return vlrs_error( 'The selected image attachment does not belong to this workspace asset.', 403, 'vlrs_ai_asset_mismatch' );
        }
        if ( 'compare_pair' === $action && ! empty( $second['attachmentId'] ) && ! vlrs_attachment_belongs_to_asset( $second['attachmentId'], $second['id'] ?? '' ) ) {
            return vlrs_error( 'The second image attachment does not belong to this workspace asset.', 403, 'vlrs_ai_asset_mismatch' );
        }
    }

    if ( 'analyze_asset' === $action ) {
        $prompt = 'Act as an editorial visual curator. Return valid JSON with suggestedTags (4-6 strings), suggestedCategories (1-3 strings), suggestedDescription (two sentences), dominantColors (objects with hex and name), visualCharacteristics (4 strings), and suggestedCriteria (3 objects with name, category, scaleMax, weight and guidance). Asset: ' . wp_json_encode( array_intersect_key( $asset, array_flip( array( 'title', 'originalFilename', 'description', 'notes', 'tags' ) ) ) ) . '. Existing categories: ' . implode( ', ', $categories ) . '. Existing tags: ' . implode( ', ', $tags );
    } elseif ( 'compare_pair' === $action ) {
        $asset_summary = array_intersect_key( $asset, array_flip( array( 'title', 'description', 'tags' ) ) );
        $second_summary = array_intersect_key( $second, array_flip( array( 'title', 'description', 'tags' ) ) );
        $prompt = 'Provide a neutral, non-prescriptive aesthetic comparison of two visual assets. Return valid JSON with comparisonSummary, visualCharacteristics (4 strings), and suggestedCriteria (2 objects). Asset A: ' . wp_json_encode( $asset_summary ) . '. Asset B: ' . wp_json_encode( $second_summary );
    } elseif ( 'suggest_profiles_and_summary' === $action ) {
        $prompt = 'Analyze this visual collection and suggest ranking profiles. Return valid JSON with collectionSummary, suggestedProfiles (4 objects with name and description), and suggestedCriteria (4 objects with name, category, scaleMax, weight and guidance). Collection: ' . sanitize_textarea_field( $body['gallerySummary'] ?? '' );
    } elseif ( 'interpret_library_search' === $action ) {
        $query = isset( $body['query'] ) ? sanitize_textarea_field( $body['query'] ) : '';
        if ( '' === trim( $query ) || strlen( $query ) > 500 ) {
            return vlrs_error( 'Enter a search phrase of 1–500 characters.', 422, 'vlrs_search_query_invalid' );
        }
        $prompt = 'Convert this natural-language visual asset search into strict JSON only. Return keys: keywords (array of up to 8 short search terms), tags (array of likely tags), colors (array of color words), visualConcepts (array of up to 5 concise concepts). Do not invent asset data or claim to search. Query: ' . $query;
    } else {
        return vlrs_error( 'Unsupported AI action.' );
    }

    $input = array( array( 'type' => 'text', 'text' => $prompt ) );
    $primary_image = ! empty( $asset['attachmentId'] ) ? vlrs_get_attachment_inline_data( $asset['attachmentId'] ) : null;
    $primary_part = vlrs_interaction_image_part( $primary_image );
    if ( $primary_part ) {
        $input[] = $primary_part;
    } else {
        $primary_part = vlrs_interaction_image_from_data_url( $asset['dataUrl'] ?? '' );
        if ( $primary_part ) {
            $input[] = $primary_part;
        }
    }

    if ( 'compare_pair' === $action ) {
        $second_image = ! empty( $second['attachmentId'] ) ? vlrs_get_attachment_inline_data( $second['attachmentId'] ) : null;
        $second_part = vlrs_interaction_image_part( $second_image );
        if ( ! $second_part ) {
            $second_part = vlrs_interaction_image_from_data_url( $second['dataUrl'] ?? '' );
        }
        if ( $second_part ) {
            $input[] = $second_part;
        }
    }

    // Keep this stateless and private: Gemini receives the prompt and selected images for this request only.
    $allowed_models = array( 'gemini-3.8-flash', 'gemini-3.5-flash-lite' );
    $configured_model = (string) get_option( 'vlrs_gemini_model', 'gemini-3.8-flash' );
    $model = in_array( $configured_model, $allowed_models, true ) ? $configured_model : 'gemini-3.8-flash';
    $model = apply_filters( 'vlrs_gemini_model', $model );
    $response = wp_remote_post(
        'https://generativelanguage.googleapis.com/v1beta/interactions',
        array(
            'timeout' => 60,
            'headers' => array(
                'Content-Type' => 'application/json',
                'x-goog-api-key' => $api_key,
                'Api-Revision' => '2026-05-20',
            ),
            'body'    => wp_json_encode( array(
                'model'  => $model,
                'input'  => $input,
                'store'  => false,
                'generation_config' => array( 'temperature' => 0.3 ),
            ) ),
        )
    );
    if ( is_wp_error( $response ) ) {
        return vlrs_error( $response->get_error_message(), 502, 'vlrs_ai_request_failed' );
    }
    $status = (int) wp_remote_retrieve_response_code( $response );
    $result = json_decode( wp_remote_retrieve_body( $response ), true );
    if ( $status < 200 || $status >= 300 || ! is_array( $result ) ) {
        $message = isset( $result['error']['message'] ) ? sanitize_text_field( $result['error']['message'] ) : 'Gemini returned an unexpected response.';
        return vlrs_error( $message, 502, 'vlrs_ai_provider_error' );
    }
    // The raw REST Interactions API returns model text in steps[].content[].text.
    // output_text is retained as a compatibility fallback for SDK-shaped responses.
    $text = isset( $result['output_text'] ) && is_string( $result['output_text'] ) ? trim( $result['output_text'] ) : '';
    if ( '' === $text && ! empty( $result['steps'] ) && is_array( $result['steps'] ) ) {
        foreach ( $result['steps'] as $step ) {
            if ( ! is_array( $step ) || empty( $step['content'] ) || ! is_array( $step['content'] ) ) {
                continue;
            }
            foreach ( $step['content'] as $part ) {
                if ( is_array( $part ) && isset( $part['text'] ) && is_string( $part['text'] ) ) {
                    $text .= $part['text'];
                }
            }
        }
        $text = trim( $text );
    }
    // Some model responses wrap JSON in Markdown fences; remove those before decoding.
    $text = preg_replace( '/^```(?:json)?\s*|\s*```$/i', '', $text );
    $suggestions = '' !== $text ? json_decode( $text, true ) : null;
    if ( ! is_array( $suggestions ) ) {
        return vlrs_error( 'Gemini did not return valid JSON suggestions. Please try again.', 502, 'vlrs_ai_invalid_response' );
    }
    return rest_ensure_response( array( 'suggestions' => $suggestions ) );
}

function vlrs_get_recovery_points( WP_REST_Request $request ) {
    global $wpdb;
    $table = $wpdb->prefix . 'vlrs_recovery';
    $rows = $wpdb->get_results( $wpdb->prepare( "SELECT id, revision, created_at, restored_at, snapshot_json FROM $table WHERE user_id = %d ORDER BY id DESC LIMIT 20", vlrs_current_user_id() ), ARRAY_A );
    if ( $wpdb->last_error ) {
        return vlrs_error( 'Recovery history could not be read.', 500, 'vlrs_recovery_read_failed' );
    }
    $items = array();
    foreach ( $rows as $row ) {
        $decoded = json_decode( $row['snapshot_json'], true );
        $count = 0;
        $types = array();
        if ( is_array( $decoded ) && ! empty( $decoded['records'] ) && is_array( $decoded['records'] ) ) {
            foreach ( $decoded['records'] as $collection => $records ) {
                if ( is_array( $records ) ) {
                    $count += count( $records );
                    $types[] = sanitize_key( $collection );
                }
            }
        }
        $items[] = array(
            'id' => (int) $row['id'],
            'revision' => (int) $row['revision'],
            'createdAt' => $row['created_at'],
            'restoredAt' => $row['restored_at'],
            'restored' => ! empty( $row['restored_at'] ),
            'reason' => isset( $decoded['reason'] ) ? sanitize_key( $decoded['reason'] ) : 'record_deletion',
            'deletedRecordCount' => $count,
            'collections' => $types,
        );
    }
    return rest_ensure_response( array( 'items' => $items ) );
}

/** Restore deleted records from one recovery journal entry without overwriting live records. */
function vlrs_restore_recovery_point( WP_REST_Request $request ) {
    global $wpdb;
    $user_id = vlrs_current_user_id();
    $recovery_id = absint( $request['id'] );
    $table = $wpdb->prefix . 'vlrs_recovery';
    $entry = $wpdb->get_row( $wpdb->prepare( "SELECT id, snapshot_json, restored_at FROM $table WHERE id = %d AND user_id = %d", $recovery_id, $user_id ), ARRAY_A );
    if ( ! $entry ) {
        return vlrs_error( 'Recovery point not found.', 404, 'vlrs_recovery_not_found' );
    }
    if ( ! empty( $entry['restored_at'] ) ) {
        return vlrs_error( 'This recovery point has already been restored.', 409, 'vlrs_recovery_already_restored' );
    }
    $snapshot = json_decode( $entry['snapshot_json'], true );
    if ( ! is_array( $snapshot ) || empty( $snapshot['records'] ) || ! is_array( $snapshot['records'] ) ) {
        return vlrs_error( 'The recovery data is invalid or incomplete.', 422, 'vlrs_recovery_invalid' );
    }
    $allowed = vlrs_entity_tables();
    $meta_table = $wpdb->prefix . 'vlrs_workspaces';
    $expected_revision = $request->get_param( 'revision' );
    $expected_revision = null === $expected_revision ? null : max( 0, (int) $expected_revision );
    if ( false === $wpdb->query( 'START TRANSACTION' ) ) {
        return vlrs_error( 'The database could not begin a recovery transaction.', 500, 'vlrs_recovery_transaction_failed' );
    }
    $wpdb->query( $wpdb->prepare( "INSERT IGNORE INTO $meta_table (user_id, settings_json, revision, updated_at) VALUES (%d, %s, 0, %s)", $user_id, '{}', current_time( 'mysql', true ) ) );
    $current_revision = $wpdb->get_var( $wpdb->prepare( "SELECT revision FROM $meta_table WHERE user_id = %d FOR UPDATE", $user_id ) );
    if ( $wpdb->last_error || null === $current_revision ) {
        $wpdb->query( 'ROLLBACK' );
        return vlrs_error( 'The workspace revision could not be locked for recovery.', 500, 'vlrs_recovery_lock_failed' );
    }
    $current_revision = (int) $current_revision;
    if ( null !== $expected_revision && $expected_revision !== $current_revision ) {
        $wpdb->query( 'ROLLBACK' );
        return vlrs_error( 'The workspace changed since recovery history was loaded. Refresh recovery history and try again.', 409, 'vlrs_revision_conflict' );
    }
    $restored = 0;
    $skipped = 0;
    $media_restored = 0;
    $media_unavailable = 0;
    foreach ( $snapshot['records'] as $collection => $records ) {
        if ( ! isset( $allowed[ $collection ] ) || ! is_array( $records ) ) {
            $wpdb->query( 'ROLLBACK' );
            return vlrs_error( 'Recovery data contains an unsupported collection.', 422, 'vlrs_recovery_collection_invalid' );
        }
        $entity_table = $wpdb->prefix . 'vlrs_' . $allowed[ $collection ];
        foreach ( $records as $record_id => $record_json ) {
            $record = is_string( $record_json ) ? json_decode( $record_json, true ) : null;
            $record_id = sanitize_text_field( (string) $record_id );
            if ( ! is_array( $record ) || '' === $record_id || empty( $record['id'] ) || (string) $record['id'] !== $record_id ) {
                $wpdb->query( 'ROLLBACK' );
                return vlrs_error( 'A recovery record failed validation. No records were restored.', 422, 'vlrs_recovery_record_invalid' );
            }
            $exists = $wpdb->get_var( $wpdb->prepare( "SELECT record_id FROM $entity_table WHERE user_id = %d AND record_id = %s", $user_id, $record_id ) );
            if ( null !== $exists ) {
                $skipped++;
                continue;
            }
            $record['ownerId'] = 'wp_user_' . $user_id;
            $json = wp_json_encode( $record );
            if ( ! is_string( $json ) || false === $wpdb->insert( $entity_table, array( 'record_id' => $record_id, 'user_id' => $user_id, 'data' => $json, 'updated_at' => current_time( 'mysql', true ) ), array( '%s', '%d', '%s', '%s' ) ) ) {
                $wpdb->query( 'ROLLBACK' );
                return vlrs_error( 'A recovery record could not be written. No recovery changes were committed.', 500, 'vlrs_recovery_insert_failed' );
            }
            // Restore only the matching VLRS-owned attachment, and only when WordPress has it in Trash.
            if ( 'assets' === $collection && ! empty( $record['attachmentId'] ) ) {
                $attachment_id = absint( $record['attachmentId'] );
                $attachment = get_post( $attachment_id );
                $matches_asset = $attachment && 'attachment' === $attachment->post_type
                    && (string) get_post_meta( $attachment_id, '_vlrs_asset_id', true ) === $record_id
                    && (int) get_post_meta( $attachment_id, '_vlrs_owner_user_id', true ) === $user_id;
                if ( $matches_asset && 'trash' === $attachment->post_status ) {
                    $untrashed = wp_untrash_post( $attachment_id );
                    if ( $untrashed && ! is_wp_error( $untrashed ) ) {
                        $media_restored++;
                    } else {
                        $media_unavailable++;
                    }
                } elseif ( ! $matches_asset ) {
                    // The asset metadata can still be recovered, but a mismatched or missing attachment must never be claimed as restored.
                    $media_unavailable++;
                } elseif ( 'trash' !== $attachment->post_status ) {
                    // An attachment that was left in place during deletion is already available; only flag it if its local original is missing.
                    $attached_file = get_attached_file( $attachment_id );
                    if ( ! $attached_file || ( ! file_exists( $attached_file ) && ! has_filter( 'get_attached_file' ) ) ) {
                        $media_unavailable++;
                    }
                }
            }
            $restored++;
        }
    }
    if ( 0 === $restored ) {
        $wpdb->query( 'ROLLBACK' );
        return vlrs_error( 'No records were restored because every record already exists or the recovery point is empty.', 409, 'vlrs_recovery_no_changes' );
    }
    $next_revision = $current_revision + 1;
    $now = current_time( 'mysql', true );
    if ( false === $wpdb->update( $meta_table, array( 'revision' => $next_revision, 'updated_at' => $now ), array( 'user_id' => $user_id ), array( '%d', '%s' ), array( '%d' ) ) ) {
        $wpdb->query( 'ROLLBACK' );
        return vlrs_error( 'The recovery revision could not be committed.', 500, 'vlrs_recovery_revision_failed' );
    }
    if ( false === $wpdb->update( $table, array( 'restored_at' => $now ), array( 'id' => $recovery_id, 'user_id' => $user_id ), array( '%s' ), array( '%d', '%d' ) ) ) {
        $wpdb->query( 'ROLLBACK' );
        return vlrs_error( 'The recovery history could not be updated.', 500, 'vlrs_recovery_history_failed' );
    }
    if ( false === $wpdb->query( 'COMMIT' ) ) {
        $wpdb->query( 'ROLLBACK' );
        return vlrs_error( 'The recovery transaction could not be committed.', 500, 'vlrs_recovery_commit_failed' );
    }
    return rest_ensure_response( array( 'restored' => $restored, 'skipped' => $skipped, 'mediaRestored' => $media_restored, 'mediaUnavailable' => $media_unavailable, 'revision' => $next_revision ) );
}

function vlrs_register_routes() {
    register_rest_route( 'vlrs/v1', '/workspace', array(
        array( 'methods' => WP_REST_Server::READABLE, 'callback' => 'vlrs_get_workspace', 'permission_callback' => 'vlrs_can_manage' ),
        array( 'methods' => WP_REST_Server::EDITABLE, 'callback' => 'vlrs_save_workspace', 'permission_callback' => 'vlrs_can_manage' ),
    ) );
    register_rest_route( 'vlrs/v1', '/media', array( 'methods' => 'POST', 'callback' => 'vlrs_upload_media', 'permission_callback' => 'vlrs_can_manage' ) );
    register_rest_route( 'vlrs/v1', '/media/(?P<id>\d+)', array( 'methods' => 'DELETE', 'callback' => 'vlrs_delete_media', 'permission_callback' => 'vlrs_can_manage' ) );
    register_rest_route( 'vlrs/v1', '/media/(?P<id>\d+)/export', array( 'methods' => WP_REST_Server::READABLE, 'callback' => 'vlrs_export_media', 'permission_callback' => 'vlrs_can_manage' ) );
    register_rest_route( 'vlrs/v1', '/media/(?P<id>\d+)/perceptual-hash', array( 'methods' => WP_REST_Server::READABLE, 'callback' => 'vlrs_media_perceptual_hash', 'permission_callback' => 'vlrs_can_manage' ) );
    register_rest_route( 'vlrs/v1', '/media/(?P<id>\d+)/verify', array( 'methods' => WP_REST_Server::READABLE, 'callback' => 'vlrs_verify_media', 'permission_callback' => 'vlrs_can_manage' ) );
    register_rest_route( 'vlrs/v1', '/import/image-url', array( 'methods' => 'POST', 'callback' => 'vlrs_import_image_url', 'permission_callback' => 'vlrs_can_manage' ) );
    register_rest_route( 'vlrs/v1', '/import/attach-remote', array( 'methods' => 'POST', 'callback' => 'vlrs_attach_remote_image', 'permission_callback' => 'vlrs_can_manage' ) );
    register_rest_route( 'vlrs/v1', '/import/sheet-csv', array( 'methods' => 'POST', 'callback' => 'vlrs_import_sheet_csv', 'permission_callback' => 'vlrs_can_manage' ) );
    register_rest_route( 'vlrs/v1', '/import/webpage-url', array( 'methods' => 'POST', 'callback' => 'vlrs_import_webpage_url', 'permission_callback' => 'vlrs_can_manage' ) );
    register_rest_route( 'vlrs/v1', '/ai/assist', array( 'methods' => 'POST', 'callback' => 'vlrs_ai_assist', 'permission_callback' => 'vlrs_can_manage' ) );
    register_rest_route( 'vlrs/v1', '/recovery', array( 'methods' => WP_REST_Server::READABLE, 'callback' => 'vlrs_get_recovery_points', 'permission_callback' => 'vlrs_can_manage' ) );
    register_rest_route( 'vlrs/v1', '/recovery/(?P<id>\d+)/restore', array( 'methods' => 'POST', 'callback' => 'vlrs_restore_recovery_point', 'permission_callback' => 'vlrs_can_manage' ) );
}
add_action( 'rest_api_init', 'vlrs_register_routes' );

/** Load the local transpiled React module entrypoint and its scoped styles. */
function vlrs_enqueue_app_assets() {
    static $done = false;
    if ( $done ) {
        return;
    }
    $done = true;

    $script_path = VLRS_DIR . 'assets/client-v176/main.js';
    if ( ! file_exists( $script_path ) ) {
        return;
    }
    // JSZip is bundled locally; load it before the ES-module entrypoint.
    wp_enqueue_script( 'vlrs-jszip', VLRS_URL . 'assets/vendor/jszip.min.js', array(), VLRS_VERSION, true );
    wp_enqueue_script( 'vlrs-app', VLRS_URL . 'assets/client-v176/main.js', array( 'wp-element', 'vlrs-jszip' ), VLRS_VERSION, true );
    wp_enqueue_style( 'vlrs-app', VLRS_URL . 'assets/client-v176/app.css', array(), VLRS_VERSION );
    $user = wp_get_current_user();
    wp_localize_script(
        'vlrs-app',
        'VLRS_CONFIG',
        array(
            'restUrl'     => esc_url_raw( rest_url( 'vlrs/v1/' ) ),
            'nonce'       => wp_create_nonce( 'wp_rest' ),
            'userId'      => vlrs_current_user_id(),
            'ownerId'     => 'wp_user_' . vlrs_current_user_id(),
            'displayName' => $user->display_name,
            'email'       => $user->user_email,
            'adminUrl'    => esc_url_raw( admin_url() ),
            'pluginUrl'   => esc_url_raw( VLRS_URL ),
        )
    );
}

/** Enqueue admin assets before WordPress prints admin headers and footer scripts. */
function vlrs_admin_enqueue_app_assets( $hook_suffix ) {
    if ( 'toplevel_page_visual-library-ranking-studio' !== $hook_suffix || ! vlrs_can_manage() ) {
        return;
    }
    vlrs_enqueue_app_assets();
}
add_action( 'admin_enqueue_scripts', 'vlrs_admin_enqueue_app_assets', 20 );

/** Mark the React entrypoint as an ES module so its local relative modules can load. */
function vlrs_frontend_page_has_app_shortcode() {
    global $post;
    if ( ! ( $post instanceof WP_Post ) ) {
        return false;
    }
    $tags = array_merge( array( 'visual_library_ranking_studio' ), array_keys( vlrs_shortcode_view_map() ) );
    foreach ( $tags as $tag ) {
        if ( has_shortcode( $post->post_content, $tag ) ) {
            return true;
        }
    }
    // Common visual builders store shortcode text in post meta rather than post_content.
    $meta_keys = array( '_elementor_data', '_wpb_post_content', 'et_pb_old_content' );
    foreach ( $meta_keys as $meta_key ) {
        $builder_content = get_post_meta( $post->ID, $meta_key, true );
        if ( is_string( $builder_content ) ) {
            foreach ( $tags as $tag ) {
                if ( false !== strpos( $builder_content, '[' . $tag ) ) {
                    return true;
                }
            }
        }
    }
    return false;
}

function vlrs_frontend_enqueue_app_assets() {
    if ( is_admin() || ! vlrs_can_manage() || ! vlrs_frontend_page_has_app_shortcode() ) {
        return;
    }
    vlrs_enqueue_app_assets();
}
add_action( 'wp_enqueue_scripts', 'vlrs_frontend_enqueue_app_assets', 20 );

function vlrs_module_script_tag( $tag, $handle, $src ) {
    if ( 'vlrs-app' !== $handle ) {
        return $tag;
    }
    return '<script type="module" src="' . esc_url( $src ) . '" id="vlrs-app-js"></script>';
}
add_filter( 'script_loader_tag', 'vlrs_module_script_tag', 10, 3 );

/** The app uses only relative, plugin-local ES module imports; no runtime import map is required. */

function vlrs_bootstrap_markup() {
    static $printed = false;
    if ( $printed ) {
        return;
    }
    $printed = true;
    // Frontend shortcode callbacks may run after wp_head on some page builders.
    // Keep a CSS fallback in markup; scripts are enqueued for wp_footer.
    if ( ! is_admin() ) {
        echo '<link rel="stylesheet" href="' . esc_url( VLRS_URL . 'assets/client-v176/app.css?ver=' . VLRS_VERSION ) . '" />';
    }
}

function vlrs_admin_menu() {
    add_menu_page(
        'Visual Library & Ranking Studio',
        'Visual Library',
        'vlrs_manage_private_studio',
        'visual-library-ranking-studio',
        'vlrs_render_admin_app',
        'dashicons-images-alt2',
        58
    );
    add_submenu_page( 'visual-library-ranking-studio', 'Plugin Settings', 'Settings', 'vlrs_manage_private_studio', 'vlrs-settings', 'vlrs_render_settings_page' );
}
add_action( 'admin_menu', 'vlrs_admin_menu' );

function vlrs_render_admin_app() {
    if ( ! vlrs_can_manage() ) {
        wp_die( esc_html__( 'You do not have permission to access this application.', 'visual-library-ranking-studio' ) );
    }
    vlrs_enqueue_app_assets();
    echo '<div class="wrap vlrs-admin-wrap">';
    vlrs_bootstrap_markup();
    echo '<div class="vlrs-app-root" data-vlrs-app="1" data-vlrs-section="dashboard" data-vlrs-focus="0"><div class="vlrs-loading-fallback">Starting Visual Library &amp; Ranking Studio. If this message remains, the application script did not load; refresh the page and check for a browser console error.</div></div></div>';
}

/** Map the focused shortcodes to their starting module and optional sub-view. */
function vlrs_shortcode_view_map() {
    return array(
        'vlrs_dashboard'  => array( 'section' => 'dashboard' ),
        'vlrs_galleries'  => array( 'section' => 'galleries' ),
        'vlrs_library'    => array( 'section' => 'library' ),
        'vlrs_image_library' => array( 'section' => 'library' ),
        'vlrs_taxonomy'   => array( 'section' => 'taxonomy' ),
        'vlrs_categories' => array( 'section' => 'taxonomy' ),
        'vlrs_rankings'   => array( 'section' => 'rankings' ),
        'vlrs_tournaments' => array( 'section' => 'tournaments' ),
        'vlrs_criteria'   => array( 'section' => 'criteria' ),
        'vlrs_favorites'  => array( 'section' => 'favorites' ),
        'vlrs_settings'   => array( 'section' => 'settings', 'tab' => 'general' ),
        'vlrs_backup'     => array( 'section' => 'settings', 'tab' => 'export_import' ),
        'vlrs_import'     => array( 'section' => 'library', 'auto_import' => true ),
    );
}

function vlrs_shortcode_notice() {
    return '<div class="vlrs-access-notice">Visual Library &amp; Ranking Studio is a private administrator workspace. Please sign in with the activating administrator account.</div>';
}

function vlrs_render_shortcode_app( $section = 'dashboard', $settings_tab = 'general', $focus = true, $auto_import = false, $import_tab = 'direct_upload' ) {
    if ( ! vlrs_can_manage() ) {
        return vlrs_shortcode_notice();
    }
    $allowed_sections = array( 'dashboard', 'galleries', 'library', 'taxonomy', 'rankings', 'tournaments', 'criteria', 'favorites', 'settings' );
    $allowed_tabs = array( 'general', 'appearance', 'preferences', 'ai_settings', 'backup', 'import_prefs', 'ranking_prefs', 'export_import', 'backup_history' );
    $section = in_array( $section, $allowed_sections, true ) ? $section : 'dashboard';
    $settings_tab = in_array( $settings_tab, $allowed_tabs, true ) ? $settings_tab : 'general';
    $import_tab = sanitize_key( $import_tab );
    if ( ! in_array( $import_tab, array( 'direct_upload', 'image_url', 'webpage_url', 'bulk_url' ), true ) ) {
        $import_tab = 'direct_upload';
    }
    vlrs_enqueue_app_assets();
    ob_start();
    echo '<div class="vlrs-frontend-wrap">';
    vlrs_bootstrap_markup();
    printf(
        '<div class="vlrs-app-root" data-vlrs-app="1" data-vlrs-section="%1$s" data-vlrs-focus="%2$s" data-vlrs-settings-tab="%3$s" data-vlrs-auto-open-import="%4$s" data-vlrs-import-tab="%5$s"><div class="vlrs-loading-fallback">Starting Visual Library &amp; Ranking Studio. If this message remains, the application script did not load; refresh the page and check for a browser console error.</div></div>',
        esc_attr( $section ),
        $focus ? '1' : '0',
        esc_attr( $settings_tab ),
        $auto_import ? '1' : '0',
        esc_attr( $import_tab )
    );
    echo '</div>';
    return ob_get_clean();
}

/** Full application shortcode; use view="library" etc. for a focused module. */
function vlrs_shortcode( $atts = array(), $content = null, $tag = '' ) {
    $atts = shortcode_atts( array( 'view' => 'all', 'layout' => '' , 'tab' => 'general', 'import_tab' => 'direct_upload' ), $atts, 'visual_library_ranking_studio' );
    $view = sanitize_key( $atts['view'] );
    $views = array(
        'all' => 'dashboard', 'dashboard' => 'dashboard', 'galleries' => 'galleries',
        'library' => 'library', 'image_library' => 'library', 'taxonomy' => 'taxonomy',
        'categories' => 'taxonomy', 'rankings' => 'rankings', 'criteria' => 'criteria',
        'favorites' => 'favorites', 'settings' => 'settings', 'backup' => 'settings', 'import' => 'library',
    );
    if ( ! isset( $views[ $view ] ) ) {
        $view = 'all';
    }
    $focus = 'all' !== $view;
    if ( 'focused' === sanitize_key( $atts['layout'] ) ) {
        $focus = true;
    } elseif ( 'full' === sanitize_key( $atts['layout'] ) ) {
        $focus = false;
    }
    $tab = 'backup' === $view ? 'export_import' : sanitize_key( $atts['tab'] );
    return vlrs_render_shortcode_app( $views[ $view ], $tab, $focus, 'import' === $view, $atts['import_tab'] );
}
add_shortcode( 'visual_library_ranking_studio', 'vlrs_shortcode' );

/** Dedicated focused-module shortcode callback. */
function vlrs_named_shortcode( $atts = array(), $content = null, $tag = '' ) {
    $map = vlrs_shortcode_view_map();
    if ( ! isset( $map[ $tag ] ) ) {
        return vlrs_shortcode_notice();
    }
    $config = $map[ $tag ];
    $atts = shortcode_atts( array( 'tab' => isset( $config['tab'] ) ? $config['tab'] : 'general', 'import_tab' => 'direct_upload' ), $atts, $tag );
    $tab = isset( $config['tab'] ) && 'vlrs_settings' !== $tag ? $config['tab'] : sanitize_key( $atts['tab'] );
    return vlrs_render_shortcode_app(
        $config['section'],
        $tab,
        true,
        ! empty( $config['auto_import'] ),
        $atts['import_tab']
    );
}
foreach ( array_keys( vlrs_shortcode_view_map() ) as $vlrs_shortcode_tag ) {
    add_shortcode( $vlrs_shortcode_tag, 'vlrs_named_shortcode' );
}

function vlrs_sanitize_api_key( $value ) {
    if ( isset( $_POST['vlrs_clear_gemini_api_key'] ) && '1' === (string) wp_unslash( $_POST['vlrs_clear_gemini_api_key'] ) ) {
        return '';
    }
    $value = trim( (string) $value );
    // An empty password field means “keep the saved key”, not “erase it”.
    return '' === $value ? (string) get_option( 'vlrs_gemini_api_key', '' ) : sanitize_text_field( $value );
}

function vlrs_sanitize_ai_enabled( $value ) {
    return empty( $value ) ? '0' : '1';
}

function vlrs_sanitize_gemini_model( $value ) {
    $allowed = array( 'gemini-3.8-flash', 'gemini-3.5-flash-lite' );
    $value = sanitize_text_field( (string) $value );
    return in_array( $value, $allowed, true ) ? $value : 'gemini-3.8-flash';
}

function vlrs_map_private_capability( $caps, $cap, $user_id ) {
    if ( 'vlrs_manage_private_studio' !== $cap ) {
        return $caps;
    }
    $owner_id = (int) get_option( 'vlrs_owner_user_id', 0 );
    if ( $owner_id > 0 && $owner_id === (int) $user_id && user_can( $user_id, 'manage_options' ) ) {
        return array( 'manage_options' );
    }
    return array( 'do_not_allow' );
}
add_filter( 'map_meta_cap', 'vlrs_map_private_capability', 10, 3 );

function vlrs_settings_page_capability() {
    return 'vlrs_manage_private_studio';
}
add_filter( 'option_page_capability_vlrs_settings_group', 'vlrs_settings_page_capability' );

function vlrs_register_settings() {
    register_setting( 'vlrs_settings_group', 'vlrs_ai_enabled', array( 'type' => 'string', 'sanitize_callback' => 'vlrs_sanitize_ai_enabled', 'default' => '0' ) );
    register_setting( 'vlrs_settings_group', 'vlrs_gemini_api_key', array( 'type' => 'string', 'sanitize_callback' => 'vlrs_sanitize_api_key', 'default' => '' ) );
    register_setting( 'vlrs_settings_group', 'vlrs_gemini_model', array( 'type' => 'string', 'sanitize_callback' => 'vlrs_sanitize_gemini_model', 'default' => 'gemini-3.8-flash' ) );
}
add_action( 'admin_init', 'vlrs_register_settings' );

function vlrs_render_settings_page() {
    if ( ! vlrs_can_manage() ) {
        return;
    }
    $has_key = '' !== (string) get_option( 'vlrs_gemini_api_key', '' );
    $model = (string) get_option( 'vlrs_gemini_model', 'gemini-3.8-flash' );
    $owner = get_userdata( (int) get_option( 'vlrs_owner_user_id', 0 ) );
    ?>
    <div class="wrap">
      <h1>Visual Library &amp; Ranking Studio Settings</h1>
      <p>Configure optional AI assistance and review this installation's private storage setup.</p>
      <form method="post" action="options.php">
        <?php settings_fields( 'vlrs_settings_group' ); ?>
        <table class="form-table" role="presentation">
          <tr>
            <th scope="row">Gemini AI</th>
            <td>
              <input type="hidden" name="vlrs_ai_enabled" value="0" />
              <label><input type="checkbox" name="vlrs_ai_enabled" value="1" <?php checked( get_option( 'vlrs_ai_enabled', '0' ), '1' ); ?> /> Enable optional Gemini features</label>
              <p class="description">When disabled, the app's AI endpoints reject requests. Your library, galleries and rankings continue to work normally.</p>
            </td>
          </tr>
          <tr>
            <th scope="row"><label for="vlrs_gemini_model">Gemini model</label></th>
            <td>
              <select id="vlrs_gemini_model" name="vlrs_gemini_model">
                <option value="gemini-3.8-flash" <?php selected( $model, 'gemini-3.8-flash' ); ?>>Gemini 3.8 Flash (recommended)</option>
                <option value="gemini-3.5-flash-lite" <?php selected( $model, 'gemini-3.5-flash-lite' ); ?>>Gemini 3.5 Flash-Lite</option>
              </select>
              <p class="description">Model availability and pricing are controlled by Google and may change.</p>
            </td>
          </tr>
          <tr>
            <th scope="row"><label for="vlrs_gemini_api_key">Gemini API key</label></th>
            <td>
              <input type="password" id="vlrs_gemini_api_key" name="vlrs_gemini_api_key" value="" class="regular-text" autocomplete="new-password" placeholder="<?php echo esc_attr( $has_key ? 'Saved — enter a new key to replace it' : 'Paste your Gemini API key' ); ?>" />
              <p class="description"><?php echo $has_key ? 'A key is saved. The existing value is never sent to this page or exposed to the browser.' : 'No key is saved yet. The key is stored server-side in the WordPress options table.'; ?> Leave blank to keep the current key.</p>
              <?php if ( $has_key ) : ?>
                <label><input type="checkbox" name="vlrs_clear_gemini_api_key" value="1" /> Remove the saved API key</label>
              <?php endif; ?>
              <p class="description">Your key is sent only from the WordPress server to the Gemini API when you invoke an AI feature. Image content and prompts are sent to Google for that request.</p>
            </td>
          </tr>
        </table>
        <?php submit_button( 'Save Settings' ); ?>
      </form>
      <hr />
      <h2>Workspace access</h2>
      <p>This installation is locked to its activating administrator<?php echo $owner ? ': <strong>' . esc_html( $owner->display_name ) . '</strong>.' : '.'; ?> Other administrator accounts cannot access this private workspace or its REST endpoints.</p>
      <h2>Storage</h2>
      <p>Images are uploaded as native WordPress Media Library attachments. A compatible media offloading plugin can offload originals through its normal attachment lifecycle. Galleries, assets, tags, criteria, rankings, relationships, snapshots, favorites and workspace settings are stored in dedicated WordPress database tables.</p>
      <p>Back up the WordPress database and offloaded media objects separately. The app's ZIP/JSON backup is an additional portability tool, not a replacement for host-level backups.</p>
      <h2>Frontend shortcodes</h2>
      <p>Use the full application or embed individual modules into separate WordPress pages. All shortcodes use the same private workspace.</p>
      <table class="widefat striped" style="max-width:760px"><tbody>
        <tr><td><code>[visual_library_ranking_studio]</code></td><td>Full application with navigation</td></tr>
        <tr><td><code>[vlrs_dashboard]</code></td><td>Dashboard</td></tr>
        <tr><td><code>[vlrs_library]</code> or <code>[vlrs_image_library]</code></td><td>Image Library</td></tr>
        <tr><td><code>[vlrs_galleries]</code></td><td>Galleries</td></tr>
        <tr><td><code>[vlrs_rankings]</code></td><td>Ranking Studio</td></tr>
        <tr><td><code>[vlrs_criteria]</code></td><td>Criteria Studio</td></tr>
        <tr><td><code>[vlrs_taxonomy]</code> or <code>[vlrs_categories]</code></td><td>Categories &amp; Tags</td></tr>
        <tr><td><code>[vlrs_favorites]</code></td><td>Favorites</td></tr>
        <tr><td><code>[vlrs_settings]</code></td><td>Settings; optional <code>tab="appearance"</code></td></tr>
        <tr><td><code>[vlrs_backup]</code></td><td>Backup &amp; Export</td></tr>
        <tr><td><code>[vlrs_import]</code></td><td>Opens the Import Center</td></tr>
      </tbody></table>
      <p>For the general shortcode, <code>[visual_library_ranking_studio view="library"]</code> opens a focused module; <code>layout="full"</code> keeps the full navigation.</p>
      <p>Every view remains private to the activating administrator. Use one app shortcode per page to avoid separate embedded views competing to edit the same workspace at the same time.</p>
    </div>
    <?php
}

/** Small app-scoped shell styles. */
function vlrs_shell_styles() {
    echo '<style>.vlrs-frontend-wrap{width:100%;max-width:100%;min-height:70vh}.vlrs-admin-wrap{margin-left:-20px;min-height:calc(100vh - 32px)}.vlrs-access-notice{padding:18px;border:1px solid #dcdcde;background:#fff;color:#1d2327}.vlrs-loading-fallback{padding:36px 24px;text-align:center;color:#64748b;font:500 14px/1.5 system-ui,sans-serif}</style>';
}
add_action( 'admin_head', 'vlrs_shell_styles' );
add_action( 'wp_head', 'vlrs_shell_styles' );
