<?php
/**
 * Seeds the wp-env site with the Pulse Coffee demo shop.
 *
 * Run with: npm run backend:seed
 *
 * The script is repeatable. Every run removes the products, images and orders
 * of the demo shop and creates the same shop again, so the end-to-end tests
 * always start from a known state:
 *
 * - 30 visible products in four categories
 * - one variable product (Pulse hoodie: Medium and Large)
 * - one out-of-stock product (Paper filters)
 * - one product with only 2 units in stock (Kenya AA)
 * - shipping: flat rate and local pickup
 * - payments: bank transfer and cash on delivery
 *
 * It deletes ALL orders of the site. Only run it against this wp-env backend.
 *
 * @package PulseStorefrontBackend
 */

namespace PulseStorefrontBackend;

use WC_Product;
use WC_Product_Attribute;
use WC_Product_Simple;
use WC_Product_Variable;
use WC_Product_Variation;
use WC_Shipping_Zone;
use WC_Shipping_Zones;
use WP_CLI;

defined( 'ABSPATH' ) || exit;

const MARKER = '_pulse_storefront_seed';

/**
 * Removes everything an earlier run created, plus all orders.
 */
function reset_shop(): void {
	foreach ( wc_get_orders(
		array(
			'limit'  => -1,
			'type'   => array( 'shop_order', 'shop_order_refund' ),
			'status' => 'any',
		)
	) as $order ) {
		$order->delete( true );
	}

	foreach ( wc_get_products(
		array(
			'limit'    => -1,
			'status'   => 'any',
			'type'     => array( 'simple', 'variable' ),
			'meta_key' => MARKER, // phpcs:ignore WordPress.DB.SlowDBQuery.slow_db_query_meta_key
		)
	) as $product ) {
		$product->delete( true );
	}

	foreach ( get_posts(
		array(
			'post_type'      => 'attachment',
			'post_status'    => 'any',
			'posts_per_page' => -1,
			'fields'         => 'ids',
			'meta_key'       => MARKER, // phpcs:ignore WordPress.DB.SlowDBQuery.slow_db_query_meta_key
		)
	) as $attachment_id ) {
		wp_delete_attachment( $attachment_id, true );
	}
}

/**
 * Sets the store options the storefront depends on.
 */
function configure_store(): void {
	$options = array(
		// United Kingdom: addresses need no state, which the storefront does not collect.
		'woocommerce_default_country'           => 'GB',
		'woocommerce_store_address'             => '12 Roastery Lane',
		'woocommerce_store_city'                => 'London',
		'woocommerce_store_postcode'            => 'E1 6AN',
		'woocommerce_allowed_countries'         => 'all',
		'woocommerce_ship_to_countries'         => '',
		'woocommerce_currency'                  => 'USD',
		'woocommerce_currency_pos'              => 'left',
		'woocommerce_price_num_decimals'        => '2',
		'woocommerce_price_decimal_sep'         => '.',
		'woocommerce_price_thousand_sep'        => ',',
		'woocommerce_calc_taxes'                => 'no',
		'woocommerce_enable_coupons'            => 'no',
		'woocommerce_enable_guest_checkout'     => 'yes',
		'woocommerce_manage_stock'              => 'yes',
		'woocommerce_hide_out_of_stock_items'   => 'no',
		'woocommerce_coming_soon'               => 'no',
		'woocommerce_default_customer_address'  => 'base',
		'woocommerce_checkout_phone_field'      => 'optional',
		'woocommerce_checkout_company_field'    => 'hidden',
		'woocommerce_checkout_address_2_field'  => 'optional',
	);
	foreach ( $options as $name => $value ) {
		update_option( $name, $value );
	}
}

/**
 * Leaves the store with exactly two shipping methods for every address.
 */
function configure_shipping(): void {
	foreach ( WC_Shipping_Zones::get_zones() as $zone ) {
		WC_Shipping_Zones::delete_zone( $zone['id'] );
	}

	$everywhere = new WC_Shipping_Zone( 0 );
	foreach ( $everywhere->get_shipping_methods() as $method ) {
		$everywhere->delete_shipping_method( $method->get_instance_id() );
	}

	$flat_rate = $everywhere->add_shipping_method( 'flat_rate' );
	update_option(
		'woocommerce_flat_rate_' . $flat_rate . '_settings',
		array(
			'title'      => 'Flat rate',
			'tax_status' => 'none',
			'cost'       => '5.00',
		)
	);

	$local_pickup = $everywhere->add_shipping_method( 'local_pickup' );
	update_option(
		'woocommerce_local_pickup_' . $local_pickup . '_settings',
		array(
			'title'      => 'Local pickup',
			'tax_status' => 'none',
			'cost'       => '',
		)
	);
}

/**
 * Enables bank transfer and cash on delivery, and disables every other gateway.
 */
function configure_payments(): void {
	foreach ( WC()->payment_gateways()->payment_gateways() as $gateway ) {
		if ( ! in_array( $gateway->id, array( 'bacs', 'cod' ), true ) ) {
			$gateway->update_option( 'enabled', 'no' );
		}
	}

	update_option(
		'woocommerce_bacs_settings',
		array(
			'enabled'      => 'yes',
			'title'        => 'Direct bank transfer',
			'description'  => 'Pay by bank transfer. Use your order number as the payment reference.',
			'instructions' => 'Transfer the order total to the account below. We ship as soon as the payment arrives.',
		)
	);
	update_option(
		'woocommerce_bacs_accounts',
		array(
			array(
				'account_name'   => 'Pulse Coffee Ltd',
				'account_number' => '12345678',
				'bank_name'      => 'Demo Bank',
				'sort_code'      => '12-34-56',
				'iban'           => 'GB00DEMO12345612345678',
				'bic'            => 'DEMOGB00',
			),
		)
	);
	update_option(
		'woocommerce_cod_settings',
		array(
			'enabled'            => 'yes',
			'title'              => 'Cash on delivery',
			'description'        => 'Pay with cash when your order arrives.',
			'instructions'       => 'Pay with cash when your order arrives.',
			'enable_for_methods' => array(),
			'enable_for_virtual' => 'yes',
		)
	);
}

/**
 * Returns the ID of a product category, creating it when needed.
 *
 * @param string $name Category name.
 */
function category_id( string $name ): int {
	$term = get_term_by( 'name', $name, 'product_cat' );
	if ( $term ) {
		return (int) $term->term_id;
	}
	$created = wp_insert_term( $name, 'product_cat' );
	if ( is_wp_error( $created ) ) {
		WP_CLI::error( $created->get_error_message() );
	}
	return (int) $created['term_id'];
}

/**
 * Draws a simple product picture and adds it to the media library.
 *
 * The wp-env image has no text fonts, so the label is drawn with the built-in
 * bitmap font and scaled up.
 *
 * @param string $label Text on the picture.
 * @param string $slug  File name without extension.
 * @param int[]  $rgb   Background colour.
 */
function product_image( string $label, string $slug, array $rgb ): int {
	$size  = 800;
	$image = imagecreatetruecolor( $size, $size );
	$back  = imagecolorallocate( $image, $rgb[0], $rgb[1], $rgb[2] );
	$dark  = imagecolorallocate( $image, (int) ( $rgb[0] * 0.45 ), (int) ( $rgb[1] * 0.45 ), (int) ( $rgb[2] * 0.45 ) );
	$light = imagecolorallocate( $image, 255, 252, 245 );
	imagefill( $image, 0, 0, $back );
	imagefilledellipse( $image, 400, 340, 440, 440, $light );
	imagefilledellipse( $image, 400, 340, 340, 340, $dark );
	imagefilledellipse( $image, 400, 340, 300, 300, $back );

	// The label: one line per word group, drawn small and scaled up eight times.
	$lines = explode( "\n", wordwrap( strtoupper( $label ), 18, "\n", true ) );
	$lines = array_slice( $lines, 0, 2 );
	$y     = 620;
	foreach ( $lines as $line ) {
		$width = imagefontwidth( 5 ) * strlen( $line );
		$text  = imagecreatetruecolor( $width, 16 );
		imagefill( $text, 0, 0, $back );
		imagestring( $text, 5, 0, 0, $line, $dark );
		$scale = min( 5, (int) floor( ( $size - 80 ) / $width ) );
		imagecopyresized( $image, $text, (int) ( ( $size - $width * $scale ) / 2 ), $y, 0, 0, $width * $scale, 16 * $scale, $width, 16 );
		$y += 16 * $scale + 6;
	}

	$upload = wp_upload_dir();
	$file   = trailingslashit( $upload['path'] ) . 'pulse-' . $slug . '.jpg';
	imagejpeg( $image, $file, 88 );

	$attachment_id = wp_insert_attachment(
		array(
			'post_title'     => $label,
			'post_mime_type' => 'image/jpeg',
			'post_status'    => 'inherit',
		),
		$file
	);
	require_once ABSPATH . 'wp-admin/includes/image.php';
	wp_update_attachment_metadata( $attachment_id, wp_generate_attachment_metadata( $attachment_id, $file ) );
	update_post_meta( $attachment_id, '_wp_attachment_image_alt', $label );
	update_post_meta( $attachment_id, MARKER, '1' );

	return (int) $attachment_id;
}

/**
 * Fills in what simple and variable products have in common.
 *
 * @param WC_Product $product  Product to fill in.
 * @param array      $data     Row from the product list.
 * @param int        $position Position in the list; the first product is the newest.
 */
function fill_product( WC_Product $product, array $data, int $position ): void {
	$colours = array(
		'Coffee'    => array( 196, 164, 132 ),
		'Tea'       => array( 168, 196, 148 ),
		'Equipment' => array( 160, 178, 196 ),
		'Merch'     => array( 214, 170, 150 ),
	);

	$product->set_name( $data['name'] );
	$product->set_slug( sanitize_title( $data['name'] ) );
	$product->set_status( 'publish' );
	$product->set_catalog_visibility( 'visible' );
	$product->set_short_description( $data['summary'] );
	$product->set_description(
		$data['summary'] . ' Part of the Pulse Coffee demo range: small batches, clear labels and no surprises at the checkout.'
	);
	$product->set_category_ids( array( category_id( $data['category'] ) ) );
	$product->set_image_id( product_image( $data['name'], sanitize_title( $data['name'] ), $colours[ $data['category'] ] ) );
	// One hour apart, so "newest first" has one correct order.
	$product->set_date_created( time() - $position * HOUR_IN_SECONDS );
	$product->update_meta_data( MARKER, '1' );
}

/**
 * Creates a simple product that manages its own stock.
 *
 * @param array $data     Row from the product list.
 * @param int   $position Position in the list.
 */
function seed_simple( array $data, int $position ): void {
	$product = new WC_Product_Simple();
	fill_product( $product, $data, $position );
	$product->set_sku( $data['sku'] );
	$product->set_regular_price( $data['price'] );
	$product->set_manage_stock( true );
	$product->set_stock_quantity( $data['stock'] );
	$product->save();
}

/**
 * Creates the hoodie: a variable product with the sizes Medium and Large.
 *
 * @param array $data     Row from the product list.
 * @param int   $position Position in the list.
 */
function seed_variable( array $data, int $position ): void {
	$attribute = new WC_Product_Attribute();
	$attribute->set_name( 'Size' );
	$attribute->set_options( array_keys( $data['sizes'] ) );
	$attribute->set_visible( true );
	$attribute->set_variation( true );

	$parent = new WC_Product_Variable();
	fill_product( $parent, $data, $position );
	$parent->set_sku( $data['sku'] );
	$parent->set_attributes( array( $attribute ) );
	$parent->save();

	foreach ( $data['sizes'] as $size => $details ) {
		$variation = new WC_Product_Variation();
		$variation->set_parent_id( $parent->get_id() );
		$variation->set_attributes( array( 'size' => $size ) );
		$variation->set_sku( $data['sku'] . '-' . strtoupper( substr( $size, 0, 1 ) ) );
		$variation->set_regular_price( $details['price'] );
		$variation->set_manage_stock( true );
		$variation->set_stock_quantity( $details['stock'] );
		$variation->save();
	}

	WC_Product_Variable::sync( $parent->get_id() );
}

/**
 * The demo range. The first product is the newest.
 */
function products(): array {
	$coffee = static fn( string $name, string $sku, string $price, int $stock, string $summary ): array => array(
		'name'     => $name,
		'sku'      => $sku,
		'price'    => $price,
		'stock'    => $stock,
		'summary'  => $summary,
		'category' => 'Coffee',
	);
	$tea    = static fn( string $name, string $sku, string $price, int $stock, string $summary ): array => array(
		'name'     => $name,
		'sku'      => $sku,
		'price'    => $price,
		'stock'    => $stock,
		'summary'  => $summary,
		'category' => 'Tea',
	);
	$gear   = static fn( string $name, string $sku, string $price, int $stock, string $summary ): array => array(
		'name'     => $name,
		'sku'      => $sku,
		'price'    => $price,
		'stock'    => $stock,
		'summary'  => $summary,
		'category' => 'Equipment',
	);
	$merch  = static fn( string $name, string $sku, string $price, int $stock, string $summary ): array => array(
		'name'     => $name,
		'sku'      => $sku,
		'price'    => $price,
		'stock'    => $stock,
		'summary'  => $summary,
		'category' => 'Merch',
	);

	return array(
		$coffee( 'Espresso blend 250g', 'PC-ESPRESSO-250', '12.50', 60, 'Chocolate and hazelnut, roasted for espresso machines and moka pots.' ),
		$gear( 'Hand grinder', 'PC-GRINDER', '49.00', 400, 'Steel burrs and 30 grind settings, from espresso to French press.' ),
		array(
			'name'     => 'Pulse hoodie',
			'sku'      => 'PC-HOODIE',
			'summary'  => 'Heavy organic cotton with a small Pulse Coffee mark on the chest.',
			'category' => 'Merch',
			'sizes'    => array(
				'Medium' => array(
					'price' => '45.00',
					'stock' => 8,
				),
				'Large'  => array(
					'price' => '48.00',
					'stock' => 6,
				),
			),
		),
		$coffee( 'Espresso blend 1kg', 'PC-ESPRESSO-1KG', '38.00', 20, 'The same espresso blend in a bag for busy grinders.' ),
		$gear( 'Paper filters (100 pack)', 'PC-FILTERS', '6.50', 0, 'Unbleached cone filters for pour-over drippers.' ),
		$coffee( 'Kenya AA 250g', 'PC-KENYA', '16.00', 2, 'Blackcurrant and grapefruit from a small lot. Nearly gone.' ),
		$coffee( 'Ethiopia Yirgacheffe 250g', 'PC-ETHIOPIA', '15.00', 40, 'Jasmine and lemon, light roast for filter coffee.' ),
		$coffee( 'Colombia Huila 250g', 'PC-COLOMBIA', '13.50', 45, 'Caramel and red apple, a medium roast that suits every brewer.' ),
		$tea( 'Earl grey 100g', 'PC-EARL-GREY', '9.50', 50, 'Black tea with bergamot oil, loose leaf.' ),
		$gear( 'Pour-over dripper', 'PC-DRIPPER', '24.00', 35, 'Ceramic cone dripper for one or two cups.' ),
		$coffee( 'Guatemala Antigua 250g', 'PC-GUATEMALA', '14.00', 30, 'Cocoa and orange zest, grown on volcanic soil.' ),
		$merch( 'Enamel mug', 'PC-MUG', '14.00', 80, 'A 350 ml camping mug that survives being dropped.' ),
		$coffee( 'Brazil Santos 250g', 'PC-BRAZIL', '11.50', 70, 'Nutty and low in acidity, our everyday coffee.' ),
		$tea( 'Sencha green tea 100g', 'PC-SENCHA', '11.00', 40, 'Steamed Japanese green tea, fresh and grassy.' ),
		$gear( 'Gooseneck kettle', 'PC-KETTLE', '59.00', 15, 'A 900 ml stovetop kettle with a slow, precise pour.' ),
		$coffee( 'Decaf Colombia 250g', 'PC-DECAF', '14.50', 25, 'Sugar-cane decaf with all the caramel and none of the caffeine.' ),
		$gear( 'French press 1L', 'PC-FRENCH-PRESS', '34.00', 22, 'Glass and steel press for four large cups.' ),
		$coffee( 'Sumatra Mandheling 250g', 'PC-SUMATRA', '15.50', 28, 'Earthy and full-bodied, a dark roast for milk drinks.' ),
		$tea( 'English breakfast 100g', 'PC-BREAKFAST', '8.50', 90, 'A strong black tea blend that takes milk well.' ),
		$gear( 'Digital scale', 'PC-SCALE', '29.00', 18, 'Weighs to 0.1 g and times your brew.' ),
		$coffee( 'Costa Rica Tarrazu 250g', 'PC-COSTA-RICA', '16.50', 26, 'Honey and stone fruit, washed process.' ),
		$merch( 'Tote bag', 'PC-TOTE', '12.00', 120, 'Canvas bag that fits two kilos of beans and a laptop.' ),
		$gear( 'Glass server 600ml', 'PC-SERVER', '21.00', 30, 'Heat-proof glass server with cup markings.' ),
		$coffee( 'House filter blend 250g', 'PC-HOUSE', '12.00', 65, 'A balanced blend for batch brewers and pour-over.' ),
		$tea( 'Chamomile 50g', 'PC-CHAMOMILE', '7.50', 45, 'Whole chamomile flowers, naturally caffeine free.' ),
		$gear( 'Milk jug 350ml', 'PC-JUG', '18.00', 40, 'Stainless steel jug with a sharp spout for latte art.' ),
		$coffee( 'Cold brew blend 500g', 'PC-COLD-BREW', '19.00', 33, 'Coarse-ground and sweet, made for twelve hours in the fridge.' ),
		$tea( 'Masala chai 100g', 'PC-CHAI', '10.00', 38, 'Assam tea with cardamom, ginger and cinnamon.' ),
		$gear( 'Tamper 58mm', 'PC-TAMPER', '27.00', 24, 'Flat stainless base with a walnut handle.' ),
		$merch( 'Barista apron', 'PC-APRON', '36.00', 16, 'Waxed canvas apron with two pockets and adjustable straps.' ),
	);
}

// WP-CLI with WooCommerce loaded sits close to the default 128M limit.
wp_raise_memory_limit( 'admin' );

$pulse_admin = get_user_by( 'login', 'admin' );
if ( $pulse_admin ) {
	wp_set_current_user( $pulse_admin->ID );
}

// Deleting orders must not send email.
add_filter( 'pre_wp_mail', '__return_true' );

reset_shop();
configure_store();
configure_shipping();
configure_payments();

foreach ( products() as $pulse_position => $pulse_data ) {
	if ( isset( $pulse_data['sizes'] ) ) {
		seed_variable( $pulse_data, $pulse_position );
	} else {
		seed_simple( $pulse_data, $pulse_position );
	}
}

wc_update_product_lookup_tables();
wc_delete_product_transients();
wc_delete_shop_order_transients();
\WC_Cache_Helper::get_transient_version( 'shipping', true );
wp_cache_flush();

WP_CLI::success(
	sprintf(
		'Pulse Coffee is seeded: %d products, shipping "Flat rate" and "Local pickup", payments "bacs" and "cod".',
		count( products() )
	)
);
