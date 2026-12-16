<?php
/**
 * Prepares the wp-env site so the WooCommerce Store API is reachable.
 *
 * Runs after every `npm run backend:start`. It is safe to run any number of
 * times: it only sets options to fixed values.
 *
 * @package PulseStorefrontBackend
 */

defined( 'ABSPATH' ) || exit;

if ( ! class_exists( 'WooCommerce' ) ) {
	WP_CLI::error( 'WooCommerce is not active. Check the "plugins" list in backend/.wp-env.json.' );
}

// The Store API lives under /wp-json/, which needs pretty permalinks.
if ( '/%postname%/' !== get_option( 'permalink_structure' ) ) {
	global $wp_rewrite;
	$wp_rewrite->set_permalink_structure( '/%postname%/' );
	$wp_rewrite->flush_rules( true );
}

// A new WooCommerce site starts in "coming soon" mode and redirects to the setup wizard.
update_option( 'woocommerce_coming_soon', 'no' );
update_option( 'woocommerce_store_pages_only', 'no' );
update_option( 'woocommerce_onboarding_profile', array( 'skipped' => true ) );
delete_transient( '_wc_activation_redirect' );

WP_CLI::success( 'WooCommerce ' . WC()->version . ' is ready. Store API: ' . home_url( '/wp-json/wc/store/v1/' ) );
