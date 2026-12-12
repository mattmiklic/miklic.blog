<?php
/**
 * Frontend presentation for the Miklic child theme.
 *
 * @package Miklic
 */

// Let Safari paint the lightbox behind its bars and expose the safe-area insets.
add_action(
	'wp_head',
	static function (): void {
		if ( remove_action( 'wp_head', '_block_template_viewport_meta_tag', 0 ) ) {
			echo '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">' . "\n";
		}
	},
	-1
);

add_action(
	'wp_enqueue_scripts',
	static function (): void {
		wp_enqueue_style( 'miklic-theme', get_stylesheet_uri(), array( 'ipsum-style' ), wp_get_theme()->get( 'Version' ) );
		wp_style_add_data( 'miklic-theme', 'path', get_stylesheet_directory() . '/style.css' );
	}
);

add_action(
	'wp_body_open',
	static function (): void {
		?>
		<p class="miklic-tiny-message" hidden><?php esc_html_e( 'Are you fucking with me?', 'miklic' ); ?></p>
		<?php
	}
);

add_filter(
	'render_block_core/post-featured-image',
	static function ( string $content, array $block, WP_Block $instance ): string {
		$post_id = (int) ( $instance->context['postId'] ?? 0 );
		// A Post Template can repeat the current post without passing down its query ID.
		if (
			! is_singular( 'post' ) || $post_id !== get_queried_object_id() ||
			isset( $instance->context['queryId'] ) || 'core/post-template' === ( WP_Block_Supports::$block_to_render['blockName'] ?? '' )
		) {
			return $content;
		}

		$figure_end = strrpos( $content, '</figure>' );
		if ( false === $figure_end || str_contains( $content, 'class="work-preview-grid"' ) ) {
			return $content;
		}

		$caption = wp_kses_post( get_the_post_thumbnail_caption( $post_id ) );
		if ( ! str_contains( $content, '<figcaption' ) && '' !== trim( wp_strip_all_tags( $caption ) ) ) {
			// Place the caption after the image link, inside the same figure.
			$content = substr_replace(
				$content,
				'<figcaption class="wp-element-caption has-small-font-size">' . $caption . '</figcaption>',
				$figure_end,
				0
			);
		}

		return apply_filters( 'miklic_single_post_featured_image', $content, $block['attrs'], $post_id, $caption );
	},
	11,
	3
);
