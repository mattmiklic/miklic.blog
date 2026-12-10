# miklic.blog

The custom WordPress code behind miklic.blog. Both packages live in this repository and install independently in WordPress.

| Package | Owns |
| --- | --- |
| [Miklic child theme](themes/miklic) | Blog Home and Single templates, site header, footer, sidebar, navigation overlay, typography, and Site Editor style defaults. It inherits the rest from [Ipsum](https://wordpress.org/themes/ipsum/). |
| [Miklic Sky plugin](plugins/miklic-sky) | Sky colors, header search, work grids, image and video treatments, interactive prototypes, lightboxes, and editor block styles. |

## Set up a Mac

1. Create a local site in WordPress Studio. Use WordPress 7.2 or later and PHP 8.0 or later. Install [Ipsum 1.0](https://downloads.wordpress.org/theme/ipsum.1.0.zip) under Appearance → Themes.
2. Clone the repository and copy the two packages into that site. Substitute the site directory shown in Studio.

   ```sh
   git clone https://github.com/mattmiklic/miklic.blog.git
   cd miklic.blog
   ./scripts/install-local "/path/to/your/Studio/site"
   ```

3. Activate **Miklic** under Appearance → Themes and **Miklic Sky** under Plugins. When using an existing site with **Observer Sky**, deactivate the old plugin before activating the renamed one.
4. Edit the checkout and rerun `scripts/install-local` to copy your changes. The script copies working files, including uncommitted edits. If you delete a source file, remove its installed copy too.

To match the site's typography, install and activate Libre Franklin and National Park through the WordPress Font Library under Appearance → Fonts. The theme names each family and provides a sans-serif fallback. Font files belong to each site’s Font Library.

A fresh installation uses its own site title, tagline, menus, and posts. Set the optional introduction under Appearance → Editor → Patterns → Template parts → Homepage introduction, and add social links in the footer. The plugin can run without Jetpack. WordPress.com image CDN and Open Graph integrations use Jetpack when available.

## Package and migrate

Run `./scripts/package` after committing. It builds `dist/miklic.zip` for Appearance → Themes and `dist/miklic-sky.zip` for Plugins from the current commit. Ipsum installs separately. Pushing to GitHub publishes source code only.

WordPress stores Site Editor overrides under the active theme’s stylesheet slug. On an existing site, preview the child on a private copy first. Carry over subsequent editor changes, the homepage introduction, navigation choices, and footer links before switching. Original posts, pages, media, and comments belong to the WordPress installation.

The plugin recognizes the previous shortcode, clock and triptych classes, and work-preview metadata. For new blocks, use `[miklic_tumblr_video_upload]`, `miklic-sky-clock`, `miklic-image-triptych`, and `_miklic_work_preview_images`. The Skills in Demand renderer reads the site option `miklic_skills_demand_data` (a JSON object with `periods` and `skills` when imported with WP-CLI). With no series configured, it displays the image block’s original screenshot. To import a private series on a development site, run `wp option update miklic_skills_demand_data --format=json < /path/to/series.json` in that site's terminal.

The child theme includes layouts derived from Ipsum, copyright 2026 WordPress.org and contributors, under the [GNU GPL v2 or later](themes/miklic/COPYING). Development conventions and verification steps are in [AGENTS.md](AGENTS.md).
