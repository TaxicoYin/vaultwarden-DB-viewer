# Vaultwarden DB Viewer

**English** | [简体中文](README.zh-CN.md)

Open a Vaultwarden SQLite backup in your browser without modifying it. Use your account's master password to search personal logins, view TOTP codes and export logins to CSV. The viewer needs neither a Vaultwarden server nor a CDN at runtime.

> Unofficial project. Neither Bitwarden nor Vaultwarden sponsors, endorses or is affiliated with this viewer. Only open backups you are authorized to access. The viewer cannot recover a forgotten master password or repair a damaged database.

## Quick start

Use a modern browser with WebAssembly and Web Crypto. Both editions embed SQLite WASM. Neither needs internet access, Node.js or a running server:

- **Standalone:** Download the raw [Vaultwarden-DB-Viewer.html](dist/Vaultwarden-DB-Viewer.html) file and double-click it. You can copy just this file to another computer.
- **Multi-file source:** Download the entire project, keep `css/`, `js/` and `lib/` together and double-click `index.html`.

If your browser restricts Web Crypto or clipboard access for local files, use Python 3 to serve the project on the loopback interface:

```bash
cd vaultwarden-DB-viewer
python -m http.server 8000 --bind 127.0.0.1
```

If your download has a different directory name, enter the directory containing `index.html`. Use `python3` on Linux or macOS, or `py -3` on Windows if needed. **Do not serve a parent directory containing databases or private keys.**

1. Open the HTML file directly, or visit [http://127.0.0.1:8000](http://127.0.0.1:8000) if using the static server. Switch between English and Chinese at the top right.
2. Select a consistent `db.sqlite3` backup. A single enabled account is selected automatically. If several are listed, check the email and account name before proceeding.
3. Enter the account's master password and click **Verify and unlock**. Check the success and failure counts. Search by website name or username. Passwords are visually masked by default and can be revealed or copied individually.
4. Click **Lock and clear keys** and close the tab. If using the static server, press `Ctrl+C` in the terminal to stop it. Switching accounts also locks the current vault.

## Build the standalone file

Run `python build.py` from the project root (Python 3 standard library only). This generates `lib/sql-wasm-inline.js` from `lib/sql-wasm.wasm` and embeds the selected styles, scripts, WASM and license texts in `dist/Vaultwarden-DB-Viewer.html`. Edit the source files, not the generated files, and rebuild before publishing. License texts appear in the `id="licenses"` element of the standalone source.

## Backups and item counts

Prefer a consistent single-file snapshot from Vaultwarden's backup facility or SQLite online backup. Copying only the live database can omit committed changes, such as account deletions. Do not manually delete the WAL.

Click **Choose database** to load `db.sqlite3` immediately. If you have a matching log from the same snapshot, click **Choose WAL (optional)** and select `db.sqlite3-wal`. The viewer reloads the database and refreshes the account list automatically. No `db.sqlite3-shm` is needed. Selecting the database again clears the previous WAL. Changing either file locks the previous session.

The viewer checks the WAL header, frames and rolling checksums, applies pages through the last valid commit in memory, then runs SQLite `quick_check`. It reports the applied frame count (not an item count) and any ignored tail. In WAL mode the database, WAL and resulting snapshot are each limited to 512 MiB, subject to browser memory.

**Validation cannot prove that two files belong to the same snapshot.** Do not mix files from different times or servers, or rename files to force a match. Copying live files separately can also produce inconsistent results. If validation fails or the results are uncertain, make a fresh single-file backup.

Counts cover undeleted personal items for the selected account. The viewer detects legacy field-level encryption and whole-item encryption (Cipher Blob v1) per item. **Independent Item Key** describes the key used, while **Blob-encrypted** describes storage. One item can count toward both, so do not add them together. Failed items do not interrupt other items and are excluded from export.

## Export logins to CSV

Select **Export logins to CSV** below the search box and confirm the count. Clear the search to export all successfully decrypted logins for this account, or enter a search to export only matching logins.

The UTF-8 columns are `name,url,username,password,note`. Only the first nonempty URL is included. TOTP, keys, custom fields and password history have no export columns. Field mappings vary by destination. Check the imported records. CSV is not a full backup.

> **CSV files contain plain-text passwords and notes, even when passwords are masked on screen.** Do not open them in a spreadsheet: original values may be interpreted as formulas. Import directly into a trusted password manager, verify the import and delete the file. Locking or closing the viewer does not delete downloads or clear the system clipboard.

## Compatibility

| Area | Supported scope |
| --- | --- |
| Account KDF | PBKDF2-SHA256 (1–5,000,000 iterations); Argon2id (1–10 passes, 16–1024 MiB, 1–16 lanes). High memory settings may exceed browser resources. |
| Account verification | The server authentication hash is checked locally. Server iterations are independent of the client KDF (1–5,000,000). Account keys require type `2` outer wrapping. Unlocking also requires a valid PKCS#8 DER RSA private key. |
| Keys and fields | Legacy 64-byte keys, type `2` (AES-256-CBC + HMAC-SHA256); type `7` COSE_Encrypt0 with XChaCha20-Poly1305 (-70000) or [XAES-256-GCM](https://c2sp.org/XAES-256-GCM) (-70010). |
| Whole-item encryption | Cipher Blob v1, including AES-256-GCM content envelopes. Structure and algorithm identifiers determine the key format, not the PBKDF2 iteration count. |
| Login details | Name, username, password, URLs, notes and TOTP. Type-specific fields for other items are not fully displayed. |
| TOTP | Base32 or `otpauth://totp`, SHA-1/256/512, 6 or 8 digits. Codes require an accurate device clock. |

Organization vaults, attachments, FIDO2 credential viewing, emergency access, database writes and server sync are not supported. If a format is unsupported, keep the original backup. Do not weaken KDF settings or bypass integrity checks.

## Offline operation and security

SQL.js, Argon2, CBOR and XChaCha20-Poly1305 dependencies are bundled locally. The loopback server only serves the page and static resources. The viewer does not upload your database, master password or decrypted data, or store them in `localStorage` or IndexedDB. Clicking a website link in an item opens an external address.

Use a trusted device and browser. Masking is visual only. Browser extensions, screenshots and clipboard history can expose data. Locking stops TOTP updates, removes items from the page and clears keys where possible, but JavaScript cannot guarantee memory erasure. Never include databases, private keys, CSV exports, screenshots of real items or authentication codes in a repository or issue report.

## License and disclaimer

The project's own code is available under the [MIT License](LICENSE), as is and without warranties. Redistributors should retain the copyright notices, license and license files listed in [Third-Party Notices](THIRD-PARTY-NOTICES.md).
