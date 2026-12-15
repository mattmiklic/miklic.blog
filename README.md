# miklic.blog

Miklic is a child theme and companion plugin for [Ipsum](https://wordpress.org/themes/ipsum/). Install them on your own WordPress site using your existing posts, pages, menus, and media. You can use the theme by itself or pair it with the plugin for the changing sky and interactive features.

| Package | Owns |
| --- | --- |
| [Miklic child theme](themes/miklic) | Blog Home and Single templates, site header, footer, sidebar, navigation overlay, typography, and Site Editor style defaults. It inherits the rest from [Ipsum](https://wordpress.org/themes/ipsum/). |
| [Miklic plugin](plugins/miklic) | Header search, editor block styles, image and video lightboxes, and time-based sky colors. |

The child theme declares `Template: ipsum` in [style.css](themes/miklic/style.css). WordPress loads Miklic’s overrides from `wp-content/themes/miklic/` and inherits the remaining templates and parts from `wp-content/themes/ipsum/`.

## Install on WordPress

1. Use WordPress 7.2 or later and PHP 8.0 or later. Install Ipsum under Appearance → Themes and keep its folder named `ipsum`.
2. Copy `themes/miklic` into `wp-content/themes/` and `plugins/miklic` into `wp-content/plugins/`. If you're using WordPress Studio, you can run the following commands from a terminal with Git and rsync installed. Substitute the site directory shown in Studio.

   ```sh
   git clone https://github.com/mattmiklic/miklic.blog.git
   cd miklic.blog
   ./scripts/install-local "/path/to/your/Studio/site"
   ```

3. Activate **Miklic** under Appearance → Themes and under Plugins. If **Observer Sky** or **Miklic Sky** is active, deactivate it before activating the Miklic plugin.
4. Edit the checkout and rerun `scripts/install-local` to copy your changes. The script copies working files, including uncommitted edits. If you delete a source file, remove its installed copy too.

For the intended typography, install and activate Libre Franklin in weights 400 and 600, including italics, through the WordPress Font Library under Appearance → Fonts. The theme includes a sans-serif fallback.

A fresh installation uses its own site title, tagline, menus, and posts. Set the optional introduction under Appearance → Editor → Patterns → Template parts → Homepage introduction, and add social links in the footer. The plugin can run without Jetpack. WordPress.com image CDN and Open Graph integrations use Jetpack when available.

## Try the features

- Add a featured image with a Media Library caption to a post. The caption appears above the title on the single post. The plugin opens unlinked featured images in the WordPress lightbox.
- Select the **Lightbox** style on a Video block. To keep the preview paused until the reader opens it, add `miklic-play-on-expand` under Advanced → Additional CSS class(es). Closing the lightbox preserves that video's position while the page stays open.
- Add `?sky-time=sunrise` to the homepage URL to preview dawn. Add `miklic-clock` to a Paragraph block to display the sky clock.

## Migrate an existing site

WordPress stores Site Editor overrides under the active theme’s stylesheet slug. On an existing site, preview the child on a private copy first. Carry over subsequent editor changes, the homepage introduction, navigation choices, and footer links before switching. Original posts, pages, media, and comments belong to the WordPress installation.

**Upgrading from a version before 1.25.0** — The plugin no longer registers site-specific shortcodes, project grids, or interactive demos. If you used those features, arrange replacements before upgrading. Existing blocks and metadata stay in WordPress. The sky clock still recognizes its older class names.

Development conventions and verification steps are in [AGENTS.md](AGENTS.md).

## License

The code in this repository is licensed under the [GNU General Public License, version 2 or any later version](LICENSE) (`GPL-2.0-or-later`).

The child theme includes layouts derived from Ipsum, copyright 2026 WordPress.org and contributors. The search icon retains its [upstream MIT notice](plugins/miklic/miklic.js).
