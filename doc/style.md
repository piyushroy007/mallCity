# Customizing MallCity

Edit [the theme](../apps/web/src/_theme.scss) and save while running `npm run dev:web`. This file is the source of design values. Markdown documents them. The [global stylesheet](../apps/web/src/styles.scss) connects them to Angular Material, Bootstrap, the page and shared actions. No API or database changes are needed.

## Try a different look

Change individual values in the first `:root` block for default and shared settings. Change `:root[data-theme='dark']` for dark-only values. Unspecified dark values inherit the shared settings. At narrower widths the media blocks at the end override some dimensions. Use the header moon or sun button to compare themes. Light is the first-visit default. The key `mallcity.theme` stores a local browser preference. The HTML head applies it before Angular paints.

For example, try the following overrides at the end of the theme, then remove the example to return to the normal settings.

```scss
:root {
  --color-primary: #155e75;
  --color-secondary: #164e63;
  --on-action: #ffffff;
  --radius-card: 0.5rem;
  --card-image: 14rem;
  --card-min: 21rem;
  --font-display: Georgia, serif;
}
:root[data-theme='dark'] {
  --color-primary: #67e8f9;
  --color-secondary: #a5f3fc;
  --on-action: #083344;
}
```

## Editing map

| Change | Variables in _theme.scss |
|---|---|
| Backgrounds, foregrounds, borders | --bg-canvas, --bg-surface, --bg-soft, --text-primary, --text-muted, --border-glass, --stroke, --shade, --shadow |
| Logo and actions | --mint, --on-mint, --color-primary, --color-secondary, --on-action, --highlight, --badge, --warning, --danger |
| Type family, scale and weight | --font-body, --font-display, --base-size, --body-size, --label-size, --small-size, --card-title, --title-size, --hero-size, --regular, --medium, --bold |
| Text rhythm | --line-height, --title-leading, --hero-leading, --tracking, --hero-tracking, --eyebrow-tracking |
| Page density | --space (4px at default), --gap, --grid-gap, --section-gap, --page-fill, --page-width |
| Header, buttons and icons | --nav-height, --logo-height, --logo-radius, --logo-size, --control-height, --icon-size, --radius-pill |
| Cards and brand tiles | --card-min, --card-image, --card-padding, --radius-card, --radius-standard, --brand-height, --brand-min |
| Hero and search | --hero-padding, --radius-hero, --hero-image-width, --hero-position, --hero-curve, --phone-photo, --stamp-size, --stamp-rotation, --search-width |
| Grid and movement | --categories, --speed, --lift, --image-zoom. Respect reduced motion. |

Increasing card minimum width reduces the number of cards per row. Page width and gaps also affect that count. Set [SCSS breakpoints](../apps/web/src/_breakpoints.scss) for phone and tablet. Keep full-width forms and single-column results on small screens. Test long brand names, keyboard navigation, wrapping and both modes at 360, 768 and 1440px.

Inter Variable and Material Icons ship locally. To add another font, load its licensed font files and reference the registered family. Angular Material uses the four Sass palette variables at the top of the theme. Change those alongside CSS colours when retheming built-in controls. Rebuild after Sass changes. Bootstrap utility classes and third-party component internals may need separate library configuration. Keep custom colour literals in the theme and verify text contrast of at least 4.5 to 1 for ordinary text.
