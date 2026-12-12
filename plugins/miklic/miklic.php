<?php
/**
 * Plugin Name: Miklic
 * Description: Typography, navigation, portfolio media, lightboxes, and time-based sky colors for miklic.blog.
 * Version: 1.24.36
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

// Keep the locally activated weights from being supplemented by Jetpack's catalogue.
add_filter(
	'jetpack_google_fonts_list',
	static fn( array $fonts ): array => array_values( array_diff( $fonts, array( 'Libre Franklin' ) ) )
);

add_filter(
	'body_class',
	static function ( array $classes ): array {
		$classes[] = 'miklic';
		if ( is_single( 'reawakening' ) ) {
			$classes[] = 'miklic-balanced-intro';
		}
		$page_path = is_page() ? get_page_uri( get_queried_object_id() ) : '';
		if ( 'about' === $page_path ) {
			$classes[] = 'miklic-about';
		} elseif ( 'work' === $page_path || str_starts_with( $page_path, 'work/' ) ) {
			$classes[] = 'miklic-work';
		}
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

function miklic_video_upload(): string {
	$url = 'https://tumblr-video-upload.space.fast/';
	if ( 'local' === wp_get_environment_type() ) {
		$uploads = wp_get_upload_dir();
		$preview = '/miklic-tumblr-video/index.html';
		if ( is_readable( $uploads['basedir'] . $preview ) ) {
			$url = wp_make_link_relative( $uploads['baseurl'] . $preview );
		}
	}

	return sprintf(
		'<div class="tumblr-video-upload"><iframe class="tumblr-video-upload-frame" loading="lazy" src="%s" title="%s" width="640" height="688" sandbox="allow-scripts allow-same-origin" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen></iframe></div>',
		esc_url( $url ),
		esc_attr__( 'Tumblr video upload prototype', 'miklic' )
	);
}
add_shortcode( 'miklic_tumblr_video_upload', 'miklic_video_upload' );
// Support previously published shortcode blocks.
add_shortcode( 'observer_tumblr_video_upload', 'miklic_video_upload' );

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
		wp_register_script( 'miklic-lightbox-motion', plugins_url( 'lightbox-motion.js', __FILE__ ), array(), '1.23.41', array( 'in_footer' => true, 'strategy' => 'defer' ) );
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
			'core/image',
			array(
				'name'  => 'skills-demand-demo',
				'label' => __( 'Live Skills Chart', 'miklic' ),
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
		register_block_style(
			'core/group',
			array(
				'name'  => 'theme-comparison',
				'label' => __( 'Theme Comparison', 'miklic' ),
			)
		);
		register_block_style(
			'core/post-featured-image',
			array(
				'name'  => 'project-grid',
				'label' => __( 'Project Grid', 'miklic' ),
			)
		);
	}
);

add_filter(
	'render_block_core/gallery',
	static function ( string $content, array $block ): string {
		$classes = explode( ' ', $block['attrs']['className'] ?? '' );
		if ( array_intersect( array( 'miklic-image-triptych', 'observer-image-triptych' ), $classes ) && ! is_admin() && ! wp_is_serving_rest_request() ) {
			wp_enqueue_script( 'miklic-image-triptych', plugins_url( 'image-triptych.js', __FILE__ ), array( 'miklic-lightbox-motion' ), '1.24.6', array( 'in_footer' => true, 'strategy' => 'defer' ) );
		}
		return $content;
	},
	10,
	2
);

/** Tell the browser how much room a grid item occupies before it picks a source. */
function miklic_grid_image_sizes( string $content, string $sizes, bool $lazy = false ): string {
	$tags = new WP_HTML_Tag_Processor( $content );
	while ( $tags->next_tag( 'IMG' ) ) {
		if ( $lazy && 'high' !== $tags->get_attribute( 'fetchpriority' ) ) {
			$tags->set_attribute( 'loading', 'lazy' );
		}
		$auto = 'lazy' === $tags->get_attribute( 'loading' ) ? 'auto, ' : '';
		$tags->set_attribute( 'sizes', $auto . $sizes );
	}
	return $tags->get_updated_html();
}

/** The thumbnail's available space inside the wide layout, for HTML sizes hints. */
function miklic_wide_image_layout(): string {
	$gutter = 'clamp(24px, 2.33vw, 32px)';
	return "min(1280px - 2 * $gutter, 100vw - 4 * $gutter)";
}

// Fill the gap between WordPress's small and large portrait sizes on the image CDN.
add_filter(
	'wp_calculate_image_srcset',
	static function ( $sources, $size, $src, $meta, $id ) {
		if ( ! $sources || ! is_page() || ! function_exists( 'jetpack_photon_url' ) ) {
			return $sources;
		}
		$path = get_page_uri( get_queried_object_id() );
		if ( ( 'work' !== $path && ! str_starts_with( $path, 'work/' ) )
			|| ! preg_match( '#^https?://i[0-2]\.wp\.com/#', reset( $sources )['url'] )
			|| ! wp_image_matches_ratio( $meta['width'], $meta['height'], $size[0], $size[1] ) ) {
			return $sources;
		}
		$original = wp_get_attachment_url( $id );
		foreach ( array( 144, 192, 256, 400, 480, 960, 1280 ) as $width ) {
			if ( $width < $meta['width'] && ! isset( $sources[ $width ] ) && $original ) {
				$sources[ $width ] = array(
					'url'        => jetpack_photon_url( $original, array( 'w' => $width ) ),
					'descriptor' => 'w',
					'value'      => $width,
				);
			}
		}
		// Core builds the lightbox srcset during block rendering and the inline srcset afterward.
		if ( 'work/tumblr' === $path && 'tloufans-gallery.png' === wp_basename( $meta['file'] ?? '' ) && ! doing_filter( 'render_block_core/image' ) ) {
			foreach ( $sources as $width => $source ) {
				if ( $width < $meta['width'] ) {
					$sources[ $width ]['url'] = add_query_arg( 'quality', '82', $source['url'] );
				}
			}
		}
		return $sources;
	},
	20,
	5
);

add_filter(
	'render_block_core/columns',
	static function ( string $content ): string {
		if ( str_contains( $content, 'id="explore"' ) ) {
			$wide = miklic_wide_image_layout();
			return miklic_grid_image_sizes( $content, "(min-width: 782px) calc(($wide - clamp(8px, 2vw, 20px)) / 2), $wide" );
		}
		return $content;
	}
);

add_filter(
	'render_block_core/group',
	static function ( string $content, array $block ): string {
		$classes = explode( ' ', $block['attrs']['className'] ?? '' );
		if ( in_array( 'tumblr-mobile-previews', $classes, true ) ) {
			$wide = miklic_wide_image_layout();
			$gap  = 'clamp(8px, 2vw, 20px)';
			$sizes = str_contains( $content, 'columns-3 tumblr-mobile-communities' )
				? "(max-width: 1024px) calc(($wide - 2 * $gap) / 3), calc(($wide - 5 * $gap) / 6)"
				: "calc(($wide - 4 * $gap) / 5)";
			return miklic_grid_image_sizes( $content, $sizes, true );
		}
		if ( in_array( 'is-style-theme-comparison', $classes, true ) && ! is_admin() && ! wp_is_serving_rest_request() ) {
			wp_enqueue_style( 'miklic-theme-comparison', plugins_url( 'theme-comparison.css', __FILE__ ), array(), '1.23.56' );
			wp_enqueue_script( 'miklic-theme-comparison', plugins_url( 'theme-comparison.js', __FILE__ ), array( 'miklic-lightbox-motion' ), '1.23.56', array( 'in_footer' => true, 'strategy' => 'defer' ) );
		}
		return $content;
	},
	10,
	2
);

add_filter(
	'render_block_core/image',
	static function ( string $content, array $block ): string {
		$classes = explode( ' ', $block['attrs']['className'] ?? '' );
		if ( in_array( 'is-style-skills-demand-demo', $classes, true ) && ! is_admin() && ! wp_is_serving_rest_request() ) {
			$series = get_option( 'miklic_skills_demand_data', array() );
			if ( empty( $series['periods'] ) || empty( $series['skills'] ) ) {
				return $content;
			}
			$tags = new WP_HTML_Tag_Processor( $content );
			if ( $tags->next_tag( 'FIGURE' ) ) {
				$tags->set_attribute( 'data-miklic-chart', wp_json_encode( $series ) );
				$content = $tags->get_updated_html();
			}
			wp_enqueue_style( 'miklic-skills-demand', plugins_url( 'skills-demand.css', __FILE__ ), array(), '1.23.57' );
			wp_enqueue_script( 'miklic-skills-demand', plugins_url( 'skills-demand.js', __FILE__ ), array( 'miklic-lightbox-motion' ), '1.23.38', array( 'in_footer' => true, 'strategy' => 'defer' ) );
		}
		return $content;
	},
	10,
	2
);

/** Use the dark image as the index preview for a light/dark comparison. */
function miklic_project_preview_blocks( array $blocks ): array {
	foreach ( $blocks as &$block ) {
		$children = $block['innerBlocks'];
		$classes  = explode( ' ', $block['attrs']['className'] ?? '' );
		if (
			'core/group' === $block['blockName'] &&
			in_array( 'is-style-theme-comparison', $classes, true ) &&
			array( 'core/image', 'core/image' ) === array_column( $children, 'blockName' )
		) {
			// The comparison stores light first and dark second.
			$block = $children[1];
		} elseif ( $children ) {
			$block['innerBlocks'] = miklic_project_preview_blocks( $children );
		}
	}
	return $blocks;
}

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

add_filter(
	'render_block_core/post-featured-image',
	static function ( string $content, array $block, WP_Block $instance ): string {
		$post_id = $instance->context['postId'] ?? 0;
		$classes = explode( ' ', $block['attrs']['className'] ?? '' );
		if ( ! $post_id || ! in_array( 'is-style-project-grid', $classes, true ) ) {
			return $content;
		}

		$project_content = get_post_field( 'post_content', $post_id, 'raw' );
		if ( str_contains( $project_content, 'is-style-theme-comparison' ) ) {
			$project_content = serialize_blocks( miklic_project_preview_blocks( parse_blocks( $project_content ) ) );
		}

		$preview_key    = metadata_exists( 'post', $post_id, '_miklic_work_preview_images' ) ? '_miklic_work_preview_images' : '_observer_work_preview_images';
		$preview_images = (array) get_post_meta( $post_id, $preview_key, true );
		$images         = array();
		$tags           = new WP_HTML_Tag_Processor( $project_content );
		while ( count( $images ) < 4 && $tags->next_tag( 'IMG' ) ) {
			$src = esc_url( (string) $tags->get_attribute( 'src' ) );
			if ( '' === $src ) {
				continue;
			}

			preg_match( '/(?:^|\s)wp-image-(\d+)(?=\s|$)/', (string) $tags->get_attribute( 'class' ), $match );
			$id  = (int) ( $match[1] ?? 0 );
			$key = $id ?: $src;
			$preview_id = $preview_images[ $id ] ?? 0;
			// A project can omit a detail-page image from its four index thumbnails.
			if ( false === $preview_id || isset( $images[ $key ] ) ) {
				continue;
			}

			$alt        = (string) $tags->get_attribute( 'alt' );
			$image      = $preview_id ? wp_get_attachment_image( (int) $preview_id, 'large' ) : '';
			if ( ! $image && $id ) {
				$image = wp_get_attachment_image( $id, 'large', false, array( 'alt' => $alt ) );
			}
			$images[ $key ] = $image ?: sprintf( '<img src="%s" alt="%s" loading="lazy" decoding="async">', $src, esc_attr( $alt ) );
		}

		// A cover can fill an open slot for projects with fewer stills.
		$cover_id = (int) get_post_thumbnail_id( $post_id );
		if ( count( $images ) < 4 && $cover_id && ! isset( $images[ $cover_id ] ) ) {
			$images[ $cover_id ] = wp_get_attachment_image( $cover_id, 'large' );
		}
		if ( ! $images ) {
			return $content;
		}

		// Keep the native figure and its project link as a single focus target.
		$wrapper = new WP_HTML_Tag_Processor( $content );
		if ( $wrapper->next_tag( 'A' ) ) {
			$title = wp_strip_all_tags( get_the_title( $post_id ) );
			if ( '' !== $title ) {
				$wrapper->set_attribute( 'aria-label', $title );
			}
		}
		$wide = miklic_wide_image_layout();
		return preg_replace_callback(
			'/<img\b[^>]*>/i',
			static fn() => miklic_grid_image_sizes(
				'<span class="work-preview-grid">' . implode( '', $images ) . '</span>',
				"(min-width: 782px) calc(0.4 * ($wide - clamp(24px, 2.33vw, 32px)) - 4px), calc(($wide - 8px) / 2)"
			),
			$wrapper->get_updated_html(),
			1
		) ?? $content;
	},
	10,
	3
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
		// On the stacked Tumblr layout the Explore poster can be the largest paint.
		$poster = $tags->get_attribute( 'poster' );
		if ( $poster && 'explore' === ( $attrs['anchor'] ?? '' ) && is_page() && 'work/tumblr' === get_page_uri( get_queried_object_id() ) ) {
			add_filter(
				'wp_preload_resources',
				static function ( array $resources ) use ( $poster ): array {
					$resources[] = array(
						'href'          => $poster,
						'as'            => 'image',
						'media'         => '(max-width: 781px)',
						'fetchpriority' => 'high',
					);
					return $resources;
				}
			);
		}
		if ( ! empty( $attrs['id'] ) && 'attachment' === get_post_type( $attrs['id'] ) ) {
			$description = trim( wp_strip_all_tags( get_post_field( 'post_content', $attrs['id'], 'raw' ) ) );
			if ( '' !== $description ) {
				$tags->set_attribute( 'aria-description', $description );
			}
		}
		wp_enqueue_script( 'miklic-video-lightbox', plugins_url( 'video-lightbox.js', __FILE__ ), array( 'miklic-lightbox-motion' ), '1.24.9', array( 'in_footer' => true, 'strategy' => 'defer' ) );
		return $tags->get_updated_html() . $fallback;
	},
	10,
	2
);

add_action(
	'enqueue_block_assets',
	static function (): void {
		wp_enqueue_style( 'miklic', plugins_url( 'miklic.css', __FILE__ ), array(), '1.24.36' );
		wp_enqueue_script( 'miklic', plugins_url( 'miklic.js', __FILE__ ), array(), '1.24.33', array( 'strategy' => 'defer' ) );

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

add_filter(
	'block_editor_settings_all',
	static function ( array $settings, WP_Block_Editor_Context $context ): array {
		// Match the published intro in the editor without depending on its post ID.
		if ( 'reawakening' === ( $context->post->post_name ?? null ) ) {
			$settings['styles'][] = array(
				'css' => '.wp-block-post-content > p.alignwide.has-text-align-center.has-x-large-font-size:first-child { text-wrap: balance; }',
			);
		}
		return $settings;
	},
	10,
	2
);
