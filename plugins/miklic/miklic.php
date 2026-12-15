<?php
/**
 * Plugin Name: Miklic
 * Description: Header search, typography, lightboxes, and time-based sky colors for Ipsum and its child themes.
 * Version: 1.26.35
 * Requires at least: 7.2
 * Requires PHP: 8.0
 * License: GNU General Public License v2 or later
 * License URI: https://www.gnu.org/licenses/old-licenses/gpl-2.0.html
 * Text Domain: miklic
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

// Let link previews use Jetpack's featured image and excerpt even with sharing modules off.
add_filter( 'jetpack_enable_open_graph', '__return_true', 0 );

if ( 'ipsum' !== get_template() ) {
	return;
}

define( 'MIKLIC_VERSION', '1.26.35' );

// Let Core open each gallery photo independently, without a navigation sequence.
add_filter(
	'render_block_context',
	static function ( array $context, array $block ): array {
		if ( 'core/gallery' === $block['blockName'] ) {
			unset( $context['galleryId'] );
		}
		return $context;
	},
	20,
	2
);

// Older Apple JPEGs describe the gain map in the second image's XMP.
function miklic_has_apple_gain_map( string $path, string $header ): bool {
	$mpf = strpos( $header, "MPF\0MM\0*" );
	if ( false === $mpf || ! str_contains( $header, 'AMPF' ) ) {
		return false;
	}

	// Apple's big-endian MP index stores two 16-byte entries in tag 0xB002.
	// All offsets are relative to the TIFF header immediately after "MPF\0".
	$tiff = $mpf + 4;
	$tag  = strpos( $header, "\xb0\x02\x00\x07\x00\x00\x00\x20", $tiff );
	if ( false === $tag || $tag + 12 > strlen( $header ) ) {
		return false;
	}
	$second = $tiff + unpack( 'N', $header, $tag + 8 )[1] + 16;
	if ( $second + 16 > strlen( $header ) ) {
		return false;
	}
	$offset = $tiff + unpack( 'N', $header, $second + 8 )[1];
	if ( $offset < $second + 16 || $offset >= filesize( $path ) ) {
		return false;
	}

	$aux = file_get_contents( $path, false, null, $offset, 4096 );
	return $aux && str_starts_with( $aux, "\xff\xd8" ) && str_contains( $aux, 'http://ns.apple.com/HDRGainMap/1.0/' );
}

// WordPress derivatives and CDN conversions can discard JPEG gain maps.
function miklic_hdr_image_url( int $id ): string {
	static $urls = array();
	if ( isset( $urls[ $id ] ) ) {
		return $urls[ $id ];
	}
	$urls[ $id ] = '';
	if ( 'image/jpeg' !== get_post_mime_type( $id ) ) {
		return '';
	}

	// Use the camera file for automatic rotation/scaling, never undo an editor crop.
	$path = get_attached_file( $id );
	if ( ! $path ) {
		return '';
	}
	$original = preg_match( '/-(rotated|scaled)\.jpe?g$/i', $path );
	if ( $original ) {
		$path = wp_get_original_image_path( $id );
	}
	if ( ! $path || ! is_readable( $path ) ) {
		return '';
	}

	// Inspect only JPEG headers. An MPF index alone can also mean a burst.
	$header = file_get_contents( $path, false, null, 0, 65536 );
	if ( $header && str_contains( $header, "MPF\0" ) &&
		( str_contains( $header, "urn:iso:std:iso:ts:21496:-1\0" ) ||
			str_contains( $header, 'http://ns.adobe.com/hdr-gain-map/1.0/' ) ||
			miklic_has_apple_gain_map( $path, $header ) )
	) {
		$urls[ $id ] = (string) ( $original ? wp_get_original_image_url( $id ) : wp_get_attachment_url( $id ) );
	}
	return $urls[ $id ];
}

add_filter(
	'render_block_core/image',
	static function ( string $html, array $block ): string {
		$id = $block['attrs']['id'] ?? 0;
		if ( ! $id || ! is_singular() || is_feed() || is_admin() || wp_is_serving_rest_request() ) {
			return $html;
		}
		$url = miklic_hdr_image_url( (int) $id );
		$tags = new WP_HTML_Tag_Processor( $html );
		if ( ! $url || ! $tags->next_tag( 'figure' ) ) {
			return $html;
		}

		// Core registers the lightbox at priority 15, including its own srcset.
		if ( $tags->has_class( 'wp-lightbox-container' ) ) {
			$context = json_decode( (string) $tags->get_attribute( 'data-wp-context' ), true );
			if ( ! empty( $context['imageId'] ) ) {
				$image = array( 'uploadedSrc' => $url, 'lightboxSrcset' => false );
				wp_interactivity_state( 'core/image', array( 'metadata' => array( $context['imageId'] => $image ) ) );
			}
		}
		if ( $tags->next_tag( 'img' ) ) {
			$tags->set_attribute( 'data-miklic-hdr', $url );
		}
		return $tags->get_updated_html();
	},
	20,
	2
);

// Keep the locally activated weights from being supplemented by Jetpack's catalogue.
add_filter(
	'jetpack_google_fonts_list',
	static fn( array $fonts ): array => array_values( array_diff( $fonts, array( 'Libre Franklin' ) ) )
);

add_filter(
	'body_class',
	static function ( array $classes ): array {
		$classes[] = 'miklic';
		return $classes;
	}
);

add_filter(
	'render_block_core/template-part',
	static function ( string $content, array $block ): string {
		$attributes = $block['attrs'] ?? array();
		if (
			'search-bar' === ( $attributes['slug'] ?? '' ) &&
			in_array( 'is-style-sticky-bottom', explode( ' ', $attributes['className'] ?? '' ), true ) &&
			! is_admin() &&
			! wp_is_serving_rest_request()
		) {
			return '';
		}
		return $content;
	},
	10,
	2
);

add_filter(
	'render_block_data',
	static function ( array $block ): array {
		$classes = explode( ' ', $block['attrs']['className'] ?? '' );
		if ( 'core/search' === $block['blockName'] && in_array( 'header-search-form', $classes, true ) ) {
			$block['attrs']['buttonPosition'] = 'no-button';
		}
		return $block;
	}
);

add_filter(
	'render_block_core/search',
	static function ( string $content, array $block ): string {
		$tags = new WP_HTML_Tag_Processor( $content );
		if ( $tags->next_tag( array( 'tag_name' => 'INPUT', 'class_name' => 'wp-block-search__input' ) ) ) {
			$tags->set_attribute( 'autocomplete', 'off' );
			$classes = explode( ' ', $block['attrs']['className'] ?? '' );
			if ( array_intersect( array( 'header-search-form', 'miklic-results-search' ), $classes ) ) {
				$tags->set_attribute( 'enterkeyhint', 'search' );
				$tags->set_attribute( 'aria-description', __( 'Press Enter to search.', 'miklic' ) );
				$tags->set_attribute( 'placeholder', __( 'Search', 'miklic' ) );
			}
		}
		return $tags->get_updated_html();
	},
	10,
	2
);

/** Keep the last two short words of each rendered paragraph together. */
function miklic_prevent_widows( string $content ): string {
	$processor = new WP_HTML_Tag_Processor( $content );
	$boundaries = array( 'BR', 'WBR', 'CODE', 'KBD', 'SAMP', 'IMG', 'SVG', 'MATH', 'IFRAME', 'INPUT', 'VIDEO', 'AUDIO' );

	while ( $processor->next_tag( 'P' ) ) {
		$processor->set_bookmark( 'paragraph' );
		$text = '';
		$line_start = 0;

		while ( $processor->next_token() && 'P' !== $processor->get_tag() ) {
			if ( '#text' === $processor->get_token_type() ) {
				$text .= $processor->get_modifiable_text();
			} elseif ( in_array( $processor->get_tag(), $boundaries, true ) ) {
				$line_start = strlen( $text );
			}
		}

		// Match only breakable spaces, leaving existing manual fixes intact.
		$ending = '/(?:^|[ \t\r\n\f])([^ \t\r\n\f]+)([ \t\r\n\f]+)([^ \t\r\n\f]+)[ \t\r\n\f]*\z/u';
		if ( ! $processor->is_tag_closer() || ! preg_match( $ending, substr( $text, $line_start ), $matches, PREG_OFFSET_CAPTURE ) ) {
			continue;
		}

		$words = $matches[1][0] . ' ' . $matches[3][0];
		if ( ! preg_match( '/^.{1,24}\z/us', $words ) || preg_match( '/[\x{00A0}\x{00AD}\x{200B}\x{202F}\x{2060}]/u', $words ) ) {
			continue;
		}

		$space_start = $line_start + $matches[2][1];
		$space_end = $space_start + strlen( $matches[2][0] );
		$offset = 0;
		if ( ! $processor->seek( 'paragraph' ) ) {
			continue;
		}

		// Change the separator in the text nodes, which can straddle an inline tag.
		while ( $offset < $space_end && $processor->next_token() && 'P' !== $processor->get_tag() ) {
			if ( '#text' !== $processor->get_token_type() ) {
				continue;
			}

			$token = $processor->get_modifiable_text();
			$token_end = $offset + strlen( $token );
			if ( $token_end > $space_start ) {
				$start = max( 0, $space_start - $offset );
				$end = min( strlen( $token ), $space_end - $offset );
				$space = $offset <= $space_start ? "\u{00A0}" : '';
				$processor->set_modifiable_text( substr_replace( $token, $space, $start, $end - $start ) );
			}
			$offset = $token_end;
		}
	}

	return $processor->get_updated_html();
}

add_filter(
	'the_content',
	static function ( string $content ): string {
		if ( ! is_singular( 'post' ) || is_feed() || get_the_ID() !== get_queried_object_id() || ! method_exists( WP_HTML_Tag_Processor::class, 'set_modifiable_text' ) ) {
			return $content;
		}

		return miklic_prevent_widows( $content );
	},
	20
);

/** Apply small-cap proportions to consecutive capitals in rendered prose. */
function miklic_style_capitals( string $content ): string {
	$processor = new class( $content ) extends WP_HTML_Tag_Processor {
		public function style(): string {
			$protected = array( 'AUDIO', 'CODE', 'KBD', 'MATH', 'PRE', 'SAMP', 'SELECT', 'SVG', 'TEMPLATE', 'VIDEO' );
			$excluded_tags = array();
			while ( $this->next_token() ) {
				$tag = $this->get_tag();
				if ( $tag && $this->is_tag_closer() && end( $excluded_tags ) === $tag ) {
					array_pop( $excluded_tags );
				} elseif ( $tag && ! $this->is_tag_closer() && ( in_array( $tag, $protected, true ) || ( 'SPAN' === $tag && $this->has_class( 'miklic-spaced-caps' ) ) ) ) {
					$excluded_tags[] = $tag;
				} elseif ( ! $excluded_tags && '#text' === $this->get_token_type() ) {
					$this->style_text();
				}
			}
			return $this->get_updated_html();
		}

		private function style_text(): void {
			$source = $this->get_modifiable_text();
			$pattern = <<<'REGEX'
~ (?:https?://|mailto:|www\.)[^\s<>]+ (*SKIP)(*F)
| [\p{L}\p{N}._%+-]+@[\p{L}\p{N}.-]+\.[\p{L}]+ (*SKIP)(*F)
| (?<![\p{L}\p{N}\p{M}_]) (?=\p{N}*\p{Lu}\p{M}*[.\p{N}]*\p{Lu})
  [\p{Lu}\p{M}\p{N}]+(?:\.[\p{Lu}\p{M}\p{N}]+)*(?=(?:s|es)?(?![\p{L}\p{N}\p{M}_]))
~ux
REGEX;

			if ( ! preg_match_all( $pattern, $source, $matches, PREG_OFFSET_CAPTURE ) || ! $this->set_bookmark( 'caps-text' ) ) {
				return;
			}

			$html = '';
			$offset = 0;
			foreach ( $matches[0] as [ $word, $start ] ) {
				$html .= htmlspecialchars( substr( $source, $offset, $start - $offset ), ENT_NOQUOTES | ENT_SUBSTITUTE, 'UTF-8' );
				$html .= '<span class="miklic-spaced-caps">' . esc_html( $word ) . '</span>';
				$offset = $start + strlen( $word );
			}
			$html .= htmlspecialchars( substr( $source, $offset ), ENT_NOQUOTES | ENT_SUBSTITUTE, 'UTF-8' );
			$token = $this->bookmarks['caps-text'];
			$this->lexical_updates[] = new WP_HTML_Text_Replacement( $token->start, $token->length, $html );
			$this->release_bookmark( 'caps-text' );
		}
	};

	return $processor->style();
}

add_filter(
	'the_content',
	static function ( string $content ): string {
		if ( is_admin() || is_feed() || wp_is_serving_rest_request() || ! in_array( get_post_type(), array( 'post', 'page' ), true ) ) {
			return $content;
		}
		return miklic_style_capitals( $content );
	},
	30
);

foreach ( array( 'post-title', 'post-excerpt' ) as $miklic_text_block ) {
	add_filter(
		'render_block_core/' . $miklic_text_block,
		static function ( string $content, array $block, WP_Block $instance ): string {
			$post_type = get_post_type( $instance->context['postId'] ?? 0 );
			if ( is_admin() || is_feed() || wp_is_serving_rest_request() || ! in_array( $post_type, array( 'post', 'page' ), true ) ) {
				return $content;
			}
			return miklic_style_capitals( $content );
		},
		10,
		3
	);
}

add_action(
	'init',
	static function (): void {
		wp_register_script( 'miklic-lightbox-motion', plugins_url( 'lightbox-motion.js', __FILE__ ), array(), MIKLIC_VERSION, array( 'in_footer' => true, 'strategy' => 'defer' ) );
		register_block_style(
			'core/image',
			array(
				'name'  => 'borderless',
				'label' => __( 'Borderless', 'miklic' ),
			)
		);
		register_block_style(
			'core/image',
			array(
				'name'  => 'sky-tint',
				'label' => __( 'Sky Tint', 'miklic' ),
			)
		);
		register_block_style(
			'core/video',
			array(
				'name'  => 'video-lightbox',
				'label' => __( 'Lightbox', 'miklic' ),
			)
		);
		register_block_style(
			'core/columns',
			array(
				'name'  => 'first-line-baseline',
				'label' => __( 'First-line Baseline', 'miklic' ),
			)
		);
	}
);

add_filter(
	'miklic_single_post_featured_image',
	static function ( string $content, array $attrs, int $post_id, string $caption ): string {
		if ( ! empty( $attrs['isLink'] ) || is_feed() || is_admin() || wp_is_serving_rest_request() ) {
			return $content;
		}

		$tags = new WP_HTML_Tag_Processor( $content );
		if ( ! $tags->next_tag( 'figure' ) || $tags->has_class( 'wp-lightbox-container' ) ) {
			return $content;
		}
		$tags->add_class( 'wp-block-image' );
		if ( ! $tags->next_tag( 'img' ) || ! $tags->get_attribute( 'src' ) ) {
			return $content;
		}

		$image_attrs = array( 'lightbox' => array( 'enabled' => true ), 'caption' => $caption );
		$id = get_post_thumbnail_id( $post_id );
		if ( $id ) {
			$image_attrs['id'] = $id;
			$metadata = wp_get_attachment_metadata( $id );
			if ( ! empty( $metadata['width'] ) ) {
				$tags->set_attribute( 'data-miklic-full-width', $metadata['width'] );
			}
		}
		if ( isset( $attrs['scale'] ) ) {
			$image_attrs['scale'] = $attrs['scale'];
		}

		// Let the active Image block supply its own trigger, overlay and interactivity.
		$html = $tags->get_updated_html();
		return render_block( array(
			'blockName'    => 'core/image',
			'attrs'        => $image_attrs,
			'innerBlocks'  => array(),
			'innerHTML'    => $html,
			'innerContent' => array( $html ),
		) );
	},
	10,
	4
);

add_action(
	'init',
	static function (): void {

		// Use the same Enter-to-submit search field on the results page and in the popup.
		$search_slug = 'ipsum/hidden-search';
		$search      = WP_Block_Patterns_Registry::get_instance()->get_registered( $search_slug );
		$icon_button = '"buttonPosition":"button-inside","buttonUseIcon":true';
		if ( isset( $search['content'] ) && 1 === substr_count( $search['content'], $icon_button ) ) {
			$search['content'] = str_replace( $icon_button, '"buttonPosition":"no-button","className":"miklic-results-search"', $search['content'] );
			register_block_pattern( $search_slug, $search );
		}

		$slug    = 'ipsum/text-statement';
		$pattern = WP_Block_Patterns_Registry::get_instance()->get_registered( $slug );
		if ( ! isset( $pattern['content'] ) ) {
			return;
		}

		// Use the reading surface for statements, with the same ink as the article.
		$colors = array(
			'"backgroundColor":"accent-3","textColor":"base"' => '"backgroundColor":"accent-5","textColor":"contrast"',
			'has-base-color has-accent-3-background-color'   => 'has-contrast-color has-accent-5-background-color',
			'"var:preset|color|base"'                       => '"var:preset|color|contrast"',
		);
		foreach ( array_keys( $colors ) as $original ) {
			if ( 1 !== substr_count( $pattern['content'], $original ) ) {
				return;
			}
		}

		$pattern['content'] = strtr( $pattern['content'], $colors );
		register_block_pattern( $slug, $pattern );
	},
	20
);

add_filter(
	'block_type_metadata',
	static function ( array $metadata ): array {
		if ( 'core/video' === ( $metadata['name'] ?? '' ) ) {
			// The figure also contains the caption, so frame only the player.
			$metadata['selectors']['border'] = '.wp-block-video video';
		}
		return $metadata;
	}
);

add_filter(
	'render_block_core/video',
	static function ( string $content, array $block ): string {
		$attrs = $block['attrs'] ?? array();
		if ( ! in_array( 'is-style-video-lightbox', explode( ' ', $attrs['className'] ?? '' ), true ) || is_admin() || wp_is_serving_rest_request() ) {
			return $content;
		}

		$tags = new WP_HTML_Tag_Processor( $content );
		if ( ! $tags->next_tag( 'VIDEO' ) ) {
			return $content;
		}
		$label = $attrs['metadata']['name'] ?? '';
		if ( '' === $label && ! empty( $attrs['id'] ) ) {
			$label = get_the_title( $attrs['id'] );
		}
		$label = $label ?: __( 'Video', 'miklic' );
		$tags->set_attribute( 'data-miklic-video-label', $label );
		$tags->set_attribute( 'aria-label', $label );
		$fallback = '';
		if ( null !== $tags->get_attribute( 'autoplay' ) ) {
			$tags->remove_attribute( 'autoplay' );
			$tags->set_attribute( 'data-miklic-start-in-view', true );
			$src = $tags->get_attribute( 'src' );
			if ( is_string( $src ) && '' !== $src ) {
				$tags->set_attribute( 'data-miklic-src', $src );
				$tags->remove_attribute( 'src' );
				$tags->set_attribute( 'preload', 'none' );
				$fallback = sprintf( '<noscript><a href="%s">%s</a></noscript>', esc_url( $src ), esc_html( $label ) );

				// Optional sibling assets use the attachment's own directory and filename.
				$file = get_attached_file( (int) ( $attrs['id'] ?? 0 ) );
				$url  = wp_get_attachment_url( (int) ( $attrs['id'] ?? 0 ) );
				if ( $file && $url ) {
					$stem = pathinfo( $file, PATHINFO_FILENAME );
					$siblings = array(
						'poster'                           => '-poster.webp',
						'data-miklic-preview-src'        => '-preview.mp4',
						'data-miklic-mobile-preview-src' => '-mobile-preview.mp4',
					);
					foreach ( $siblings as $attribute => $suffix ) {
						$name = $stem . $suffix;
						if ( null === $tags->get_attribute( $attribute ) && is_file( dirname( $file ) . '/' . $name ) ) {
							$tags->set_attribute( $attribute, trailingslashit( dirname( $url ) ) . rawurlencode( $name ) );
						}
					}
				}
			}
		}
		if ( ! empty( $attrs['id'] ) && 'attachment' === get_post_type( $attrs['id'] ) ) {
			$description = trim( wp_strip_all_tags( get_post_field( 'post_content', $attrs['id'], 'raw' ) ) );
			if ( '' !== $description ) {
				$tags->set_attribute( 'aria-description', $description );
			}
		}
		wp_enqueue_script( 'miklic-video-lightbox', plugins_url( 'video-lightbox.js', __FILE__ ), array( 'miklic-lightbox-motion' ), MIKLIC_VERSION, array( 'in_footer' => true, 'strategy' => 'defer' ) );
		return $tags->get_updated_html() . $fallback;
	},
	10,
	2
);

add_action(
	'enqueue_block_assets',
	static function (): void {
		wp_enqueue_style( 'miklic', plugins_url( 'miklic.css', __FILE__ ), array(), MIKLIC_VERSION );
		wp_enqueue_script( 'miklic', plugins_url( 'miklic.js', __FILE__ ), array(), MIKLIC_VERSION, array( 'strategy' => 'defer' ) );

		if ( is_admin() ) {
			// Give the editor the same resolved Video styles as the front end.
			$theme_json = WP_Theme_JSON_Resolver::resolve_theme_file_uris( WP_Theme_JSON_Resolver::get_merged_data() );
			foreach ( $theme_json->get_styles_block_nodes() as $node ) {
				if ( 'core/video' === ( $node['name'] ?? '' ) ) {
					wp_add_inline_style( 'miklic', $theme_json->get_styles_for_block( $node ) );
				}
			}
		}
	}
);
