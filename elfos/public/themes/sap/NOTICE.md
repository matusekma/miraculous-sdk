# SAP theme assets

These assets are from SAP's official `@sap-theming/theming-base-content` package,
version **11.36.5**, licensed under Apache-2.0 (see `LICENSE.txt`).

Copyright (c) 2012-2025 SAP SE or an SAP affiliate company and Theming Base Content contributors.

- Package: https://www.npmjs.com/package/@sap-theming/theming-base-content
- Source: https://github.com/SAP/theming-base-content
- Download: https://registry.npmjs.org/@sap-theming/theming-base-content/-/theming-base-content-11.36.5.tgz
- Fonts: `content/Base/baseLib/baseTheme/fonts/72-{Regular,Bold,SemiboldDuplex}-full.woff2`, copied without modification.
- Icons: `content/Base/baseLib/sap_horizon/fonts/SAP-icons.woff2`, copied without modification. Glyph names/code points are from `content/Base/baseLib/baseTheme/fonts/SAP-icons.json`: home, factory, email, shipping-status, discussion, sys-monitor, puzzle, world, hint, and product.
- Parameters: `content/Base/baseLib/sap_horizon/css_variables.css`; the parameters used by ElfOS are extracted into `src/themes/sap-horizon.css`, with unchanged values and a theme-scoped selector. Font-face rules are adapted to local URLs.

ElfOS uses official Morning Horizon control parameters for buttons (including hover,
pressed, selected and focus states), fields, panels, lists and tiles. The controls
remain ElfOS's existing React/HTML controls, not SAPUI5 components. No SAPUI5
runtime is loaded. SAP fonts are self-hosted and requested only when used.
