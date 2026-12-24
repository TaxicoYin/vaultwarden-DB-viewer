# Third-Party Notices

This document records third-party software and reference material relevant to Vaultwarden DB Viewer.

## SQL.js

Vaultwarden DB Viewer bundles SQL.js 1.13.0 in `lib/sql-wasm.js` and `lib/sql-wasm.wasm`. The build embeds the WASM bytes as Base64 in `lib/sql-wasm-inline.js` and in the standalone HTML. Neither edition fetches a separate WASM file at runtime. The standalone file includes these notices and the full license texts in its HTML source.

SQL.js is distributed under the [MIT License](lib/LICENSE-sql.js). Its source code and license are also available from the official project:

- https://github.com/sql-js/sql.js
- https://github.com/sql-js/sql.js/blob/v1.13.0/LICENSE

The bundled runtime files are third-party components and remain subject to their own license. Preserve the copyright and license notices distributed with this exact SQL.js version when redistributing them.

## argon2-browser

Argon2id support uses the locally bundled `argon2-browser` 1.18.0 browser build at `lib/argon2-bundled.min.js`, distributed under the [MIT License](lib/LICENSE-argon2-browser.txt).

The upstream project is available at <https://github.com/antelle/argon2-browser>.

The MIT License of Vaultwarden DB Viewer does not replace or override third-party licenses.

## COSE browser dependencies

`lib/cose-deps.js` is a local, tree-shaken and minified browser bundle built with esbuild 0.25.12 from these npm packages:

- [cborg 4.2.8](https://www.npmjs.com/package/cborg/v/4.2.8) (`encode`, `decode`): [copyright notice](lib/LICENSE-cborg.txt), [Apache License 2.0](lib/Apache-2.0.txt).
- [@noble/ciphers 2.1.1](https://www.npmjs.com/package/@noble/ciphers/v/2.1.1) (`xchacha20poly1305` from `chacha.js`): [MIT license](lib/LICENSE-noble-ciphers.txt).

## Standards and browser APIs

The viewer uses Web Crypto for PBKDF2, SHA-256, HMAC, AES-CBC, AES-CTR, AES-GCM and RSA key import. It implements [XAES-256-GCM](https://c2sp.org/XAES-256-GCM) and [TOTP](https://www.rfc-editor.org/rfc/rfc6238) using these APIs. Argon2id, CBOR and XChaCha20-Poly1305 use the bundled libraries listed above.

Referencing or implementing public standards does not imply that the text or source code of third-party implementations is bundled with this project.

## Names, trademarks, and affiliation

Bitwarden and Vaultwarden are names associated with their respective projects and rights holders. Their use in this project is descriptive and indicates compatibility only.

Vaultwarden DB Viewer is an unofficial project and is not affiliated with, sponsored by, endorsed by, or supported by Bitwarden or Vaultwarden.

No Bitwarden or Vaultwarden logo is included in the viewer.
