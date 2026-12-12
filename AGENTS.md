# Working on miklic.blog

## Pull requests

- Follow the author's final edit of [PR #1](https://github.com/mattmiklic/miklic.blog/pull/1). Preserve any title or wording the author has edited unless asked to change it.
- Always begin a pull request body you write with `*Co-authored by [your model name]*` on its own line. Substitute the model writing the text and omit its reasoning effort. If you don't know your model name, tell the user before publishing.
- Use a single `## What changes` heading. Open with a short paragraph about what the change means for someone using Ipsum on their own site.
- Follow with concise bullets about what people see or can do. Bold the package or feature name where helpful and include package versions when they change. Put any relevant compatibility or upgrade note in the list.
- Leave out separate upgrade, testing, and verification sections. Run the checks and report results in the handoff.

## Development

- Keep these packages reusable on any Ipsum site. Keep portfolio integrations, page slugs, media filenames, and site-specific copy in a separate private plugin.
- Work from this checkout. Use the README to install it on the intended local Studio site. Check its URL, active theme, and active plugin before testing. Discuss changes to repository structure, licensing, and distribution with the owner before publishing. A public Git push and a production WordPress deployment are separate actions.
- Use the Site Editor first for layout and styling, including responsive block settings, template parts, and Global Styles. Keep Ipsum stock. Put presentation overrides that the editor cannot express in the Miklic child theme. Check for saved editor changes before editing theme files because WordPress gives the saved versions precedence.
- Use `plugins/miklic/` for interactive features, their JavaScript, supporting PHP hooks, and styles specific to those features. When changing an enqueued plugin asset, update its version in `miklic.php`.
- Keep image, video, and interactive radius, borders, shadows, gaps, and captions consistent inline and in lightboxes. Preserve the opt-in borderless image style. Test light and dark modes, mobile header and grids, keyboard focus, reduced motion, and opening and closing an affected lightbox. Use Command–Shift–Period on macOS to preview the sky cycle.
- Use `miklic-` and `miklic_` for new site-specific identifiers. Reserve `sky` for the time-based palette and its test panel. Preserve readers for legacy names that remain in saved content or post metadata. Keep the upstream `ipsum` template slug and pattern namespace.
- Keep personal copy, navigation IDs, uploads, chart series, database dumps, credentials, and local Studio configuration outside Git. Use native blocks and dynamic WordPress data in templates. Declare font family names and fallbacks in the theme. Each site manages its font files through the WordPress Font Library. Keep font binaries out of the repository and both packages.
- Before shipping, lint changed PHP with `php -l`, check changed JavaScript with `node --check`, validate edited block templates in the editor, and run `git diff --check`. Verify that `./scripts/install-local` copies both components from the checkout. Use WordPress Core-style imperative commit subjects with a component prefix and a final period.
