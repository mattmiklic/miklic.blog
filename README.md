# miklic.blog

The Miklic child theme and companion plugin for miklic.blog. They share a repository and install independently in WordPress.

| Package | Owns |
| --- | --- |
| [Miklic child theme](themes/miklic) | Blog Home and Single templates, site header, footer, sidebar, navigation overlay, typography, and Site Editor style defaults. It inherits the rest from [Ipsum](https://wordpress.org/themes/ipsum/). |
| [Miklic plugin](plugins/miklic) | Header search, work grids, image and video treatments, interactive prototypes, lightboxes, editor block styles, and time-based sky colors. |

The child theme declares `Template: ipsum` in [style.css](themes/miklic/style.css). WordPress loads Miklic’s overrides from `wp-content/themes/miklic/` and inherits the remaining templates and parts from `wp-content/themes/ipsum/`.

## Set up a Mac

1. Create a local site in WordPress Studio. Use WordPress 7.2 or later and PHP 8.0 or later. Install [Ipsum](https://wordpress.org/themes/ipsum/) under Appearance → Themes.
2. Clone this repository (or your fork), then copy the theme and plugin into your site. Substitute the site directory shown in Studio.

   ```sh
   git clone https://github.com/mattmiklic/miklic.blog.git
   cd miklic.blog
   ./scripts/install-local "/path/to/your/Studio/site"
   ```

3. Activate **Miklic** under Appearance → Themes and under Plugins. If **Observer Sky** or **Miklic Sky** is active, deactivate it before activating the Miklic plugin.
4. Edit the checkout and rerun `scripts/install-local` to copy your changes. The script copies working files, including uncommitted edits. If you delete a source file, remove its installed copy too.

To match the site's typography, install and activate Libre Franklin and National Park through the WordPress Font Library under Appearance → Fonts. The theme names each family and provides a sans-serif fallback. Font files belong to each site’s Font Library.

A fresh installation uses its own site title, tagline, menus, and posts. Set the optional introduction under Appearance → Editor → Patterns → Template parts → Homepage introduction, and add social links in the footer. The plugin can run without Jetpack. WordPress.com image CDN and Open Graph integrations use Jetpack when available.

## Migrate an existing site

WordPress stores Site Editor overrides under the active theme’s stylesheet slug. On an existing site, preview the child on a private copy first. Carry over subsequent editor changes, the homepage introduction, navigation choices, and footer links before switching. Original posts, pages, media, and comments belong to the WordPress installation.

The plugin recognizes the previous shortcode, clock and triptych classes, and work-preview metadata. For new blocks, use `[miklic_tumblr_video_upload]`, `miklic-clock`, `miklic-image-triptych`, and `_miklic_work_preview_images`. The Skills in Demand renderer reads the site option `miklic_skills_demand_data` (a JSON object with `periods` and `skills` when imported with WP-CLI). With no series configured, it displays the image block’s original screenshot. To import a private series on a development site, run `wp option update miklic_skills_demand_data --format=json < /path/to/series.json` in that site's terminal.

Development conventions and verification steps are in [AGENTS.md](AGENTS.md).

## License

The code in this repository is licensed under the [GNU General Public License, version 2 or any later version](LICENSE) (`GPL-2.0-or-later`).

The child theme includes layouts derived from Ipsum, copyright 2026 WordPress.org and contributors. The search icon retains its [upstream MIT notice](plugins/miklic/miklic.js).
