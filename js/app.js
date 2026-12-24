(() => {
  "use strict";

  const $ = (id) => document.getElementById(id);
  let database = null;
  let userRecord = null;
  let userRecords = [];
  let unlockedKey = null;
  let decryptedCiphers = [];
  let sessionVersion = 0;
  let busy = false;
  let totpTimer = null;
  let totpDisplays = [];
  let language = (navigator.language || "zh").toLowerCase().startsWith("zh") ? "zh" : "en";

  const i18n = {
    zh: {
      chooseDb: "选择主库", chooseWal: "选择 WAL（可选）",
      walHint: "先选择 db.sqlite3，再按需选择同一快照的 db.sqlite3-wal。无需 SHM。重新选择主库会移除之前的 WAL。",
      walFiles: "主库请选择数据库文件，WAL 请选择主库文件名后加 -wal 的配套文件。无需 -shm。",
      walInvalid: "WAL 文件头、帧或校验和无效。请重新获取一致备份。",
      walMismatch: "数据库与 WAL 不兼容，或合并后的快照未通过 SQLite 检查。请使用一致的单文件备份。",
      walSize: "快照大小异常或超过 WAL 模式的 512 MiB 限制。",
      mainOnly: "仅读取主库。若有未写回的 WAL 变更，数据可能不是最新的。",
      walResult: (frames, tail) => (frames ? `已在内存中应用 ${frames} 帧，读取至最后一次有效提交。` : "WAL 中没有可应用的已提交事务，仅读取主库。") + (tail ? " 已忽略未提交、不完整或旧周期的尾部，快照可能不是最新的。" : ""),
      blobCount: n => `整条加密 ${n} 条`,
      invalidBlob: "整条加密记录的版本、内容或完整性校验不通过。",
      emptyLogin: "未找到可读取的登录字段，请检查条目格式或备份完整性。",
      memoryLabel: "内存成本 (m)", lanesLabel: "并行度 (p)", passes: "时间成本 (t，轮数)", rounds: "PBKDF2 迭代次数",
      localHint: "主密码仅用于本机认证和密钥派生，不会上传或写入数据库。",
      verified: "完整性验证及解密通过", coseError: "COSE 数据格式、密钥标识或认证标签校验失败。",
      coseAlg: n => `不支持的 COSE 密钥算法 (${n})。`,
      unknownKey: n => `认证和账户密钥 HMAC 校验已通过，但查看器不支持此账户密钥格式（${n} 字节）。无需调整 KDF 迭代次数。`,
      unsupported: "格式不支持",
      csvButton: count => `导出登录条目 CSV（${count}）`,
      csvHint: "仅导出匹配的登录条目，文件含明文密码。",
      csvConfirm: (count, skipped) => `将导出当前账户中符合搜索条件的 ${count} 条登录记录，每条仅保留首个网址。未导出 ${skipped} 条记录（不匹配、非登录或解密失败）。\n\n文件包含明文密码和备注，锁定后仍会保留。请直接导入可信的密码管理器，不要用电子表格打开，导入后请删除文件。\n\n确认下载？`,
      csvFailed: "无法创建 CSV 下载，请检查浏览器设置。",
      title: "Vaultwarden 本地密码库查看器", subtitle: "本地数据库读取与账户密钥解锁", localProcessing: "浏览器本地处理", chooseDatabaseTitle: "1. 选择数据库", chooseDatabaseHint: "请使用 SQLite 备份副本，不要直接操作正在运行的数据库。", chooseFile: "选择 db.sqlite3", noDatabase: "尚未选择数据库", waitingImport: "等待导入", accountInfoTitle: "2. 账户信息", selectAccount: "选择要解锁的账户", email: "邮箱", accountName: "账户名称", kdfType: "KDF 类型", kdfIterations: "KDF 迭代", serverIterations: "服务端迭代", accountKey: "账户密钥", unlockTitle: "3. 主密码验证与账户密钥解锁", unlockHint: "主密码只用于当前浏览器内的 PBKDF2 和 AES/HMAC 运算，不会上传或写入数据库。", masterPassword: "Vaultwarden 主密码", unlockButton: "验证并解锁", lockButton: "锁定并清除密钥", waitingPassword: "等待输入主密码", authHash: "服务端认证哈希", accountSymmetricKey: "账户对称密钥（akey）", rsaPrivateKey: "RSA 私钥（private_key）", notVerified: "未验证", unlockNotice: "解锁后在当前标签页内存中解密个人条目，包括带独立 Item Key 的条目。不要截图或分享解密内容。", entriesTitle: "5. 密码条目", notDecrypted: "尚未解密", searchPlaceholder: "搜索网站名称或用户名", summaryTitle: "4. 条目统计", undeletedEntries: "未删除条目", loginEntries: "登录条目", itemKeyEntries: "独立条目密钥", entryTypes: "条目类型", footer: "数据库和解密数据仅在当前浏览器标签页内存中处理。关闭或刷新页面会清除当前会话数据", noMatch: "没有匹配的条目。", noEntries: "没有可显示的条目。", show: "显示", hide: "隐藏", itemKeyBadge: "独立 Item Key", itemKeyTitle: "该条目使用独立条目密钥解密", username: "用户名", password: "密码", websiteUrl: "网站 URL", type: "类型", totpCode: "TOTP 验证码", calculating: "计算中…", unavailable: "不可用", copyUsername: "复制用户名", copyPassword: "复制密码", copied: "已复制", copyFailed: "复制失败", unnamed: "未命名条目", decryptionFailed: "解密失败：", decryptedStats: (ok, fail, keys, shown) => `成功解密 ${ok} 条，失败 ${fail} 条，独立密钥 ${keys} 条 · 当前显示 ${shown} 条`, typeNames: { 1: "登录", 2: "备注", 3: "银行卡", 4: "身份信息", 5: "SSH 密钥" }, otherType: "其他", typeNumber: "类型", missingBinary: "数据库中的二进制字段格式不正确。", emptyEncrypted: "加密字段为空或格式错误。", unsupportedEncrypted: "不支持的加密字符串格式。", unsupportedType: type => `暂不支持加密类型 ${type}，当前只支持类型 2。`, wrongParts: "加密字符串分段数量不正确。", invalidLength: "加密数据长度不符合 AES-CBC/HMAC 格式。", hmacFailed: "HMAC 校验失败：主密码错误，或账户密文已损坏。", invalidBase32: "无效的 Base32 密钥", sqliteMissing: "SQLite WASM 未加载。请确认 lib/sql-wasm.js 存在。", argon2Missing: "Argon2id 本地库未加载。请确认 lib/argon2-bundled.min.js 存在。", invalidArgon2: "Argon2id 参数缺失或超出安全限制。", invalidDatabase: "没有找到 users 或 ciphers 表；这可能不是 Vaultwarden 数据库。", noEnabledUsers: "没有找到启用状态的用户账户。", importSuccess: count => `数据库读取成功，发现 ${count} 个启用账户。请确认账户后输入主密码。`, switchedAccount: "已切换账户。请输入该账户的主密码进行解锁。", enterPassword: "请输入主密码。", unsupportedKdf: "当前账户使用不支持的 KDF 类型。", invalidKdf: "数据库中的 KDF 迭代参数无效。", authFieldsInvalid: "数据库认证字段缺失或参数异常，无法验证服务端认证哈希。", authMismatch: "主密码验证失败：认证哈希不匹配。请检查输入的主密码及数据库是否为同一账户。", calculatingAuth: "正在派生主密钥并验证认证哈希……", authPassed: "认证哈希通过，正在解密账户对称密钥……", keyPassed: "账户对称密钥已解开，正在验证 RSA 私钥……", unlockSuccess: "解锁成功。账户对称密钥与 RSA 私钥均通过完整性验证。", keyLength: length => `账户对称密钥长度异常（${length} 字节），停止解锁。`, itemKeyLength: length => `独立条目密钥长度异常（${length} 字节）`, derInvalid: length => `私钥解密结果不是有效的 ASN.1 DER 数据（长度：${length} 字节）。`, rsaImport: error => `RSA 私钥 DER 格式验证失败：${error}`, notRsa: "导入结果不是 RSA 私钥", failed: "失败", notRun: "未执行", notPassed: "未通过", computing: "计算中…", waiting: "等待验证", passed: "通过", hmacPassed: "HMAC 验证及解密通过", noEmail: "无邮箱", fileInfo: (name, size) => `${name} · ${size} MiB`, reading: "正在读取数据库……", databaseError: "数据库读取失败" },
      en: {
        chooseDb: "Choose database", chooseWal: "Choose WAL (optional)",
        walHint: "Choose db.sqlite3 first, then optionally db.sqlite3-wal from the same snapshot. No SHM needed. Selecting a database again clears the previous WAL.",
        walFiles: "Choose the database first. The WAL filename must be the database filename followed by -wal. No -shm needed.",
        walInvalid: "Invalid WAL header, frame or checksum. Obtain a consistent backup.",
        walMismatch: "Incompatible database and WAL, or SQLite snapshot check failed. Use a consistent single-file backup.",
        walSize: "Invalid snapshot size or WAL mode limit of 512 MiB exceeded.",
        mainOnly: "Database only. Changes not yet checkpointed from WAL may be missing.",
        walResult: (frames, tail) => (frames ? `Applied ${frames} WAL frames in memory through the last valid commit.` : "No committed WAL transactions to apply. Reading the database only.") + (tail ? " Ignored an uncommitted, incomplete or recycled tail. The snapshot may be outdated." : ""),
        blobCount: n => `Blob-encrypted: ${n}`,
        invalidBlob: "Unsupported or invalid encrypted entry, or integrity check failed.",
        emptyLogin: "No readable login fields. Check the entry format and backup consistency.",
        memoryLabel: "Memory cost (m)", lanesLabel: "Parallelism (p)", passes: "Time cost (t, passes)", rounds: "PBKDF2 iterations",
        localHint: "Your master password is used locally for authentication and key derivation. It is never uploaded or written to the database.",
        verified: "Integrity verified and decrypted", coseError: "Invalid COSE data, key ID or authentication tag.",
        coseAlg: n => `Unsupported COSE key algorithm (${n}).`,
        unknownKey: n => `Authentication and account key HMAC passed, but this key format (${n} bytes) is unsupported. Do not change KDF iterations.`,
        unsupported: "Unsupported format",
        csvButton: count => `Export logins to CSV (${count})`,
        csvHint: "Matching logins only. Passwords are saved in plain text.",
        csvConfirm: (count, skipped) => `Export ${count} matching logins from this account? Only the first URL per login is included. ${skipped} entries excluded (filtered out, not logins, or failed to decrypt).\n\nThe file contains plain-text passwords and notes. Locking will not remove it. Import directly into a trusted password manager, not a spreadsheet, then delete the file.`,
        csvFailed: "Could not start the CSV download. Check your browser settings.",
        title: "Vaultwarden Offline Vault Viewer", subtitle: "Read the local database and unlock account keys", localProcessing: "Processed locally", chooseDatabaseTitle: "1. Choose database", chooseDatabaseHint: "Use a SQLite backup copy. Do not open the live database directly.", chooseFile: "Choose db.sqlite3", noDatabase: "No database selected", waitingImport: "Waiting for import", accountInfoTitle: "2. Account information", selectAccount: "Choose an account to unlock", email: "Email", accountName: "Account name", kdfType: "KDF type", kdfIterations: "KDF iterations", serverIterations: "Server iterations", accountKey: "Account key", unlockTitle: "3. Master password verification and key unlock", unlockHint: "The master password is used only for PBKDF2 and AES/HMAC operations in this browser. It is not uploaded or written to the database.", masterPassword: "Vaultwarden master password", unlockButton: "Verify and unlock", lockButton: "Lock and clear keys", waitingPassword: "Waiting for master password", authHash: "Server authentication hash", accountSymmetricKey: "Account symmetric key (akey)", rsaPrivateKey: "RSA private key (private_key)", notVerified: "Not verified", unlockNotice: "Personal entries, including entries with an independent Item Key, are decrypted in this tab's memory after unlock. Do not screenshot or share decrypted content.", entriesTitle: "5. Password entries", notDecrypted: "Not decrypted", searchPlaceholder: "Search by website name or username", summaryTitle: "4. Entry summary", undeletedEntries: "Undeleted entries", loginEntries: "Login entries", itemKeyEntries: "Independent Item Key entries", entryTypes: "Entry types", footer: "The database and decrypted data are processed only in this browser tab's memory. Closing or refreshing the page clears the session.", noMatch: "No matching entries.", noEntries: "No entries to display.", show: "Show", hide: "Hide", itemKeyBadge: "Independent Item Key", itemKeyTitle: "This entry is decrypted with an independent item key", username: "Username", password: "Password", websiteUrl: "Website URL", type: "Type", totpCode: "TOTP code", calculating: "Calculating…", unavailable: "Unavailable", copyUsername: "Copy username", copyPassword: "Copy password", copied: "Copied", copyFailed: "Copy failed", unnamed: "Unnamed entry", decryptionFailed: "Decryption failed: ", decryptedStats: (ok, fail, keys, shown) => `${ok} decrypted, ${fail} failed, ${keys} independent keys · ${shown} shown`, typeNames: { 1: "Login", 2: "Secure note", 3: "Card", 4: "Identity", 5: "SSH key" }, otherType: "Other", typeNumber: "Type", missingBinary: "The database binary field has an invalid format.", emptyEncrypted: "The encrypted field is empty or malformed.", unsupportedEncrypted: "Unsupported encrypted string format.", unsupportedType: type => `Encryption type ${type} is not supported. Only type 2 is supported.`, wrongParts: "The encrypted string has an invalid number of parts.", invalidLength: "The encrypted data length is invalid for AES-CBC/HMAC.", hmacFailed: "HMAC verification failed: the password may be wrong or the account ciphertext may be damaged.", invalidBase32: "Invalid Base32 secret", sqliteMissing: "SQLite WASM was not loaded. Make sure lib/sql-wasm.js exists.", argon2Missing: "Argon2id library was not loaded. Make sure lib/argon2-bundled.min.js exists.", invalidArgon2: "Argon2id parameters are missing or exceed safety limits.", invalidDatabase: "The users or ciphers table was not found; this may not be a Vaultwarden database.", noEnabledUsers: "No enabled user account was found.", importSuccess: count => `Database loaded. Found ${count} enabled account(s). Confirm the account and enter its master password.`, switchedAccount: "Account switched. Enter this account's master password to unlock it.", enterPassword: "Enter the master password.", unsupportedKdf: "This account uses an unsupported KDF type.", invalidKdf: "The database KDF iteration parameter is invalid.", authFieldsInvalid: "Database authentication fields or parameters are missing or invalid.", authMismatch: "Master password verification failed: the authentication hash does not match.", calculatingAuth: "Deriving the master key and verifying the authentication hash…", authPassed: "Authentication hash passed. Decrypting the account symmetric key…", keyPassed: "Account key decrypted. Verifying the RSA private key…", unlockSuccess: "Unlock successful. The account key and RSA private key passed integrity checks.", keyLength: length => `Account key length is invalid (${length} bytes). Unlock stopped.`, itemKeyLength: length => `Independent item key length is invalid (${length} bytes).`, derInvalid: length => `The decrypted private key is not valid ASN.1 DER data (${length} bytes).`, rsaImport: error => `RSA private key DER validation failed: ${error}`, notRsa: "The imported result is not an RSA private key.", failed: "Failed", notRun: "Not run", notPassed: "Not passed", computing: "Computing…", waiting: "Waiting", passed: "Passed", hmacPassed: "HMAC verified and decrypted", noEmail: "No email", fileInfo: (name, size) => `${name} · ${size} MiB`, reading: "Reading database…", databaseError: "Database read failed" }
    }
  function t(key, ...args) { const value = i18n[language][key]; return typeof value === "function" ? value(...args) : (value ?? key); }
  function applyLanguage() {
    document.documentElement.lang = language === "zh" ? "zh-CN" : "en";
    document.querySelectorAll("[data-i18n]").forEach(element => { if (!element.dataset.dynamic) element.textContent = t(element.dataset.i18n); });
    document.querySelectorAll("[data-i18n-placeholder]").forEach(element => { element.placeholder = t(element.dataset.i18nPlaceholder); });
    $("languageSelect").value = language;
    $("searchInput").setAttribute("aria-label", t("searchPlaceholder"));
    for (const id of ["status", "walStatus", "unlockStatus", "authCheck", "akeyCheck", "privateCheck"]) {
      const el = $(id); if (el.dataset.messageKey) el.textContent = t(el.dataset.messageKey, ...JSON.parse(el.dataset.messageArgs || "[]"));
    }
    if (userRecord) { showAccount(userRecord); showSummary(database, userRecord.uuid); }
    if (!$('vaultPanel').classList.contains('hidden')) renderCiphers();
  }

  const enc = new TextEncoder();
  const dec = new TextDecoder("utf-8", { fatal: true });

  function setStatus(message, isError = false) {
    const el = $("status");
    el.dataset.dynamic = "true";
    delete el.dataset.messageKey;
    el.textContent = message;
    el.classList.toggle("error", isError);
  }
  function setUnlockStatus(message, isError = false, isGood = false) {
    const el = $("unlockStatus");
    el.dataset.dynamic = "true";
    delete el.dataset.messageKey;
    el.textContent = message;
    el.className = `result${isError ? " error" : isGood ? " good" : " muted"}`;
  }
  function queryRows(db, sql, params = []) {
    const result = db.exec(sql, params);
    if (!result.length) return [];
    const { columns, values } = result[0];
    return values.map(row => Object.fromEntries(columns.map((c, i) => [c, row[i]])));
  }
  function bytes(value) {
    if (value instanceof Uint8Array) return value;
    if (value instanceof ArrayBuffer) return new Uint8Array(value);
    if (ArrayBuffer.isView(value)) return new Uint8Array(value.buffer, value.byteOffset, value.byteLength);
    throw new Error(t("missingBinary"));
  }
  function concat(...arrays) {
    const size = arrays.reduce((n, a) => n + a.length, 0);
    const out = new Uint8Array(size);
    let offset = 0;
    for (const a of arrays) { out.set(a, offset); offset += a.length; }
    return out;
  }
  function toBase64(data) {
    let binary = "";
    for (let i = 0; i < data.length; i += 0x8000) {
      binary += String.fromCharCode(...data.subarray(i, i + 0x8000));
    }
    return btoa(binary);
  }
  function fromBase64(value) {
    const binary = atob(value);
    const out = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i);
    return out;
  }
  function equalBytes(a, b) {
    if (a.length !== b.length) return false;
    let diff = 0;
    for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
    return diff === 0;
  }
  async function pbkdf2(passwordBytes, saltBytes, iterations, length = 32) {
    const key = await crypto.subtle.importKey("raw", passwordBytes, "PBKDF2", false, ["deriveBits"]);
    const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: saltBytes, iterations }, key, length * 8);
    return new Uint8Array(bits);
  }
  async function deriveMasterKey(passwordBytes, user) {
    if (user.client_kdf_type === 0) return pbkdf2(passwordBytes, enc.encode(String(user.email || "").trim().toLowerCase()), user.client_kdf_iter, 32);
    if (user.client_kdf_type !== 1) throw new Error(t("unsupportedKdf"));
    if (typeof argon2 !== "object" || typeof argon2.hash !== "function") throw new Error(t("argon2Missing"));
    const memory = Number(user.client_kdf_memory), parallelism = Number(user.client_kdf_parallelism), iterations = Number(user.client_kdf_iter);
    if (![memory, parallelism, iterations].every(Number.isInteger) || memory < 16 || memory > 1024 || parallelism < 1 || parallelism > 16 || iterations < 1 || iterations > 10) throw new Error(t("invalidArgon2"));
    // Vaultwarden stores MiB; argon2-browser takes KiB and the raw SHA-256 digest.
    const email = enc.encode(String(user.email || "").trim().toLowerCase());
    const salt = new Uint8Array(await crypto.subtle.digest("SHA-256", email));
    const result = await argon2.hash({ pass: passwordBytes, salt, time: iterations,
      mem: memory * 1024, parallelism, hashLen: 32, type: argon2.ArgonType.Argon2id });
    return result.hash;
  }
  async function hkdf(masterKey, info) {
    // Bitwarden 使用 HKDF-Expand，而不是完整 HKDF。
    // T(1) = HMAC-SHA256(PRK, info || 0x01)
    const key = await crypto.subtle.importKey(
      "raw",
      masterKey,
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["sign"]
    );

    const infoBytes = enc.encode(info);
    const input = concat(infoBytes, new Uint8Array([1]));

    return new Uint8Array(
      await crypto.subtle.sign("HMAC", key, input)
    );
  }
  async function hmacSha256(keyBytes, data) {
    const key = await crypto.subtle.importKey("raw", keyBytes, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
    return new Uint8Array(await crypto.subtle.sign("HMAC", key, data));
  }
  function parseEncrypted(value) {
    if (typeof value !== "string") throw new Error(t("emptyEncrypted"));
    const dot = value.indexOf(".");
    if (dot < 1) throw new Error(t("unsupportedEncrypted"));
    const type = Number(value.slice(0, dot));
    if (type !== 2) throw new Error(t("unsupportedType", type));
    const parts = value.slice(dot + 1).split("|");
    if (parts.length !== 3) throw new Error(t("wrongParts"));
    const iv = fromBase64(parts[0]);
    const ciphertext = fromBase64(parts[1]);
    const mac = fromBase64(parts[2]);
    if (iv.length !== 16 || mac.length !== 32 || ciphertext.length === 0 || ciphertext.length % 16 !== 0) {
      throw new Error(t("invalidLength"));
    }
    return { iv, ciphertext, mac };
  }
  async function decryptType2(value, encKey, macKey) {
    const { iv, ciphertext, mac } = parseEncrypted(value);
    const expectedMac = await hmacSha256(macKey, concat(iv, ciphertext));
    if (!equalBytes(mac, expectedMac)) throw new Error(t("hmacFailed"));
    const key = await crypto.subtle.importKey("raw", encKey, { name: "AES-CBC" }, false, ["decrypt"]);
    const plain = await crypto.subtle.decrypt({ name: "AES-CBC", iv }, key, ciphertext);
    return new Uint8Array(plain);
  }
  const XCHACHA = -70000;
  const XAES = -70010;
  // https://c2sp.org/XAES-256-GCM — CTR over one zero block gives AES_K(counter).
  async function openXaes(key, nonce, aad, ciphertext) {
    checkCose(key.length === 32 && nonce.length === 24);
    const aes = await crypto.subtle.importKey("raw", key, "AES-CTR", false, ["encrypt"]);
    const zero = new Uint8Array(16);
    const block = async counter => new Uint8Array(await crypto.subtle.encrypt(
      { name: "AES-CTR", counter, length: 128 }, aes, zero));
    const mask = await block(zero);
    const derived = new Uint8Array(32);
    const input = new Uint8Array(16);
    try {
      const high = mask[0] >>> 7;
      for (let i = 0; i < 16; i++) mask[i] = (mask[i] << 1) | ((mask[i + 1] ?? 0) >>> 7);
      mask[15] ^= 0x87 * high;
      for (const i of [1, 2]) {
        input.set([0, i, 0x58, 0]);
        input.set(nonce.subarray(0, 12), 4);
        for (let j = 0; j < 16; j++) input[j] ^= mask[j];
        const part = await block(input);
        derived.set(part, (i - 1) * 16);
        part.fill(0);
      }
      const gcm = await crypto.subtle.importKey("raw", derived, "AES-GCM", false, ["decrypt"]);
      return new Uint8Array(await crypto.subtle.decrypt({ name: "AES-GCM", iv: nonce.subarray(12),
        additionalData: aad, tagLength: 128 }, gcm, ciphertext));
    } finally {
      mask.fill(0); input.fill(0); derived.fill(0);
    }
  }
  const paddedText = "application/x.bitwarden.utf8-padded";
  const legacyFormat = "application/x.bitwarden.legacy-key";
  function checkCose(valid) {
    if (!valid) throw new Error(t("coseError"));
  }
  function decodeCbor(data) {
    try {
      return ViewerCrypto.decode(data, { useMaps: true, rejectDuplicateMapKeys: true, strict: true, allowIndefinite: false });
    } catch { throw new Error(t("coseError")); }
  }
  function unpad(data) {
    const size = data[data.length - 1];
    checkCose(size > 0 && size <= data.length && data.subarray(-size).every(b => b === size));
    return data.subarray(0, data.length - size);
  }
  // Legacy containers hold raw AES keys or padded COSE_Key; format 101 is unpadded.
  function readVaultKey(raw, format = legacyFormat, contentKey = false) {
    if (format === legacyFormat && raw.length === 64) {
      return { enc: raw.subarray(0, 32), mac: raw.subarray(32), clear: () => raw.fill(0) };
    }
    if (format === legacyFormat && raw.length < 65) throw new Error(t("unknownKey", raw.length));
    const map = decodeCbor(format === 101 ? raw : unpad(raw));
    checkCose(map instanceof Map && map.get(1) === 4 && Number.isInteger(map.get(3)));
    const algorithm = map.get(3);
    if (![XCHACHA, XAES].includes(algorithm) && !(contentKey && algorithm === 3)) throw new Error(t("coseAlg", algorithm));
    const id = map.get(2), ops = map.get(4), key = map.get(-1);
    checkCose(id instanceof Uint8Array && id.length === 16 && key instanceof Uint8Array && key.length === 32);
    checkCose(Array.isArray(ops) && ops.every(op => [3,4,5,6].includes(op)) && ops.includes(4));
    return { algorithm, key, id, ops, clear() { key.fill(0); id.fill(0); raw.fill(0); } };
  }
  async function openField(value, key, purpose) {
    const envelope = purpose === "envelope";
    if (key.mac && !envelope) return { bytes: await decryptType2(value, key.enc, key.mac), format: legacyFormat };
    checkCose(!key.mac && typeof value === "string" && (envelope || value.startsWith("7.")));
    const msg = decodeCbor(fromBase64(envelope ? value : value.slice(2)));
    checkCose(Array.isArray(msg) && msg.length === 3);
    const [header, params, ciphertext] = msg;
    checkCose(header instanceof Uint8Array && params instanceof Map && params.size === 1 && ciphertext instanceof Uint8Array && ciphertext.length >= 16);
    const fields = decodeCbor(header), iv = params.get(5);
    checkCose(fields instanceof Map && fields.get(1) === key.algorithm && !fields.has(2) && !fields.has(5));
    checkCose(iv instanceof Uint8Array && iv.length === (key.algorithm === 3 ? 12 : 24) && fields.get(4) instanceof Uint8Array && equalBytes(key.id, fields.get(4)));
    const format = fields.get(3);
    if (envelope) {
      // Bitwarden Safe: DataEnvelope (2), VaultItem (1). Never accept another domain.
      checkCose(fields.get(-80002) === 2 && fields.get(-80001) === 1);
    }
    // IANA CoAP: 42 octet-stream, 284 PKCS#8, 101 COSE_Key.
    const allowed = { text: [paddedText, 42], private: [284, 42], item: [101, legacyFormat, 42], envelope: ["application/x.bitwarden.cbor-padded"] };
    checkCose(allowed[purpose].includes(format) && (purpose !== "item" || key.ops.includes(6)));
    const aad = ViewerCrypto.encode(["Encrypt0", header, new Uint8Array()]);
    let plain;
    try {
      if (key.algorithm === 3 && envelope) {
        const aes = await crypto.subtle.importKey("raw", key.key, "AES-GCM", false, ["decrypt"]);
        plain = new Uint8Array(await crypto.subtle.decrypt({ name: "AES-GCM", iv, additionalData: aad, tagLength: 128 }, aes, ciphertext));
      } else if (key.algorithm === XAES) {
        plain = await openXaes(key.key, iv, aad, ciphertext);
      } else {
        checkCose(key.algorithm === XCHACHA);
        plain = ViewerCrypto.xchacha20poly1305(key.key, iv, aad).decrypt(ciphertext);
      }
      return { bytes: envelope || format === paddedText ? unpad(plain) : plain, format };
    } catch {
      plain?.fill(0);
      throw new Error(t("coseError"));
    }
  }
  async function openBlob(data, itemKey, atype) {
    let wrapped, cek, payload;
    try {
      checkCose(data.format_version === 1 && itemKey && typeof data.envelope === "string");
      wrapped = await openField(data.wrapped_cek, itemKey, "item");
      cek = readVaultKey(wrapped.bytes, wrapped.format === 101 ? 101 : legacyFormat, true);
      payload = await openField(data.envelope, cek, "envelope");
      const blob = decodeCbor(payload.bytes);
      checkCose(blob instanceof Map && blob.get("version") === "1");
      const content = blob.get("content"), fields = content.get("typeData");
      checkCose(fields instanceof Map && (fields.get("type") === "login") === (atype === 1));
      const text = value => {
        checkCose(value == null || typeof value === "string");
        return value ?? "";
      };
      const login = atype === 1 ? fields : new Map();
      return { name: text(content.get("name")), notes: text(content.get("notes")),
        username: text(login.get("username")), password: text(login.get("password")),
        totp: text(login.get("totp")), uris: (login.get("uris") ?? []).map(entry => text(entry.get("uri"))) };
    } catch {
      throw new Error(t("invalidBlob"));
    } finally {
      payload?.bytes.fill(0); cek?.clear(); wrapped?.bytes.fill(0);
    }
  }
  async function decryptText(value, key) {
    if (value == null || value === "") return "";
    const plain = (await openField(value, key, "text")).bytes;
    try { return dec.decode(plain); } finally { plain.fill(0); }
  }
  function displayValue(value) { return value == null || value === "" ? "—" : String(value); }
  function makeField(label, value, secret = false) {
    const wrap = document.createElement("div"); wrap.className = `cipher-field${secret ? " secret" : ""}`;
    const title = document.createElement("span"); title.textContent = label;
    const content = document.createElement("span"); content.className = "cipher-value"; content.textContent = displayValue(value);
    wrap.append(title, content);
    if (secret) {
      const toggle = document.createElement("button"); toggle.type = "button"; toggle.className = "mini-button"; toggle.textContent = t("show");
      toggle.addEventListener("click", () => { const shown = wrap.classList.toggle("revealed"); toggle.textContent = shown ? t("hide") : t("show"); });
      wrap.append(toggle);
    }
    return wrap;
  }
  function matchingEntries() {
    const query = $("searchInput").value.trim().toLowerCase();
    return decryptedCiphers.filter(item => `${item.name} ${item.username}`.toLowerCase().includes(query));
  }
  function isExportable(item) {
    return item.atype === 1 && !item.error;
  }
  function csvCell(value) {
    // Preserve exact credentials, including leading spaces and punctuation.
    return `"${String(value ?? "").replaceAll('"', '""')}"`;
  }
  function exportCsv() {
    if (busy || !unlockedKey || $("vaultPanel").classList.contains("hidden")) return;
    const rows = matchingEntries().filter(isExportable);
    if (!rows.length || !window.confirm(t("csvConfirm", rows.length, decryptedCiphers.length - rows.length))) return;
    const link = document.createElement("a");
    let url;
    try {
      const lines = ["name,url,username,password,note\r\n"];
      for (const item of rows) {
        const firstUrl = item.uris.map(uri => typeof uri === "string" ? uri : uri?.uri).find(Boolean);
        lines.push([item.name, firstUrl, item.username, item.password, item.notes].map(csvCell).join(",") + "\r\n");
      }
      url = URL.createObjectURL(new Blob(lines, { type: "text/csv;charset=utf-8" }));
      link.href = url;
      link.download = `vaultwarden-logins-${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.append(link);
      link.click();
    } catch {
      window.alert(t("csvFailed"));
    } finally {
      link.remove();
      if (url) setTimeout(URL.revokeObjectURL.bind(URL, url), 1000);
    }
  }
  function renderCiphers() {
    const list = $("cipherList"); list.replaceChildren();
    totpDisplays = [];
    const query = $("searchInput").value.trim();
    const filtered = matchingEntries();
    const count = filtered.filter(isExportable).length;
    $("exportCsv").textContent = t("csvButton", count);
    $("exportCsv").disabled = !unlockedKey || !count;
    $("vaultStats").textContent = t("decryptedStats", decryptedCiphers.filter(x => !x.error).length, decryptedCiphers.filter(x => x.error).length, decryptedCiphers.itemKeys || 0, filtered.length);
    $("vaultStats").textContent += ` · ${t("blobCount", decryptedCiphers.blobs || 0)}`;
    if (!filtered.length) { const empty = document.createElement("div"); empty.className = "empty"; empty.textContent = t(query ? "noMatch" : "noEntries"); list.append(empty); return; }
    for (const item of filtered) {
      const card = document.createElement("article"); card.className = "cipher-card";
      const heading = document.createElement("div"); heading.className = "cipher-heading";
      const title = document.createElement("h3"); title.textContent = item.name || t("unnamed"); heading.append(title);
      if (item.itemKey) { const badge = document.createElement("span"); badge.className = "item-key-badge"; badge.textContent = t("itemKeyBadge"); badge.title = t("itemKeyTitle"); heading.append(badge); }
      card.append(heading);
      if (item.error) { const err = document.createElement("div"); err.className = "cipher-error"; err.textContent = `${t("decryptionFailed")}${item.error}`; card.append(err); list.append(card); continue; }
      const meta = document.createElement("div"); meta.className = "cipher-meta";
      meta.append(makeField(t("username"), item.username), makeField(t("password"), item.password, true));
      const uris = (item.uris || []).map(x => typeof x === "string" ? x : x.uri).filter(Boolean);
      const urlWrap = document.createElement("div"); urlWrap.className = "cipher-field"; const urlLabel = document.createElement("span"); urlLabel.textContent = t("websiteUrl"); urlWrap.append(urlLabel);
      if (uris.length) { for (const uri of uris) { let safe = false; try { safe = ["http:", "https:"].includes(new URL(uri).protocol); } catch {} const a = document.createElement(safe ? "a" : "span"); a.className = "cipher-value cipher-url"; if (safe) { a.href = uri; a.target = "_blank"; a.rel = "noopener noreferrer"; } a.textContent = uri; urlWrap.append(a, document.createElement("br")); } } else { const v = document.createElement("span"); v.className = "cipher-value"; v.textContent = "—"; urlWrap.append(v); }
      meta.append(urlWrap, makeField(t("type"), i18n[language].typeNames[item.atype] || `${t("typeNumber")} ${item.atype}`)); card.append(meta);
      if (item.totp) {
        const totpWrap = document.createElement("div"); totpWrap.className = "cipher-field";
        const label = document.createElement("span"); label.textContent = t("totpCode");
        const value = document.createElement("span"); value.className = "cipher-value totp-value"; value.textContent = t("calculating");
        totpDisplays.push({ element: value, secret: item.totp });
        totpWrap.append(label, value); meta.append(totpWrap);
      }
      if (item.notes) { const notes = document.createElement("div"); notes.className = "cipher-notes"; notes.textContent = item.notes; card.append(notes); }
      const actions = document.createElement("div"); actions.className = "cipher-actions";
      for (const [label, value] of [["copyUsername", item.username], ["copyPassword", item.password]]) { const button = document.createElement("button"); button.type = "button"; button.className = "mini-button"; button.textContent = t(label); button.addEventListener("click", async () => { if (!value) return; try { await navigator.clipboard.writeText(value); button.textContent = t("copied"); setTimeout(() => button.textContent = t(label), 1200); } catch { button.textContent = t("copyFailed"); } }); actions.append(button); }
      card.append(actions); list.append(card);
    }
    refreshTotp();
  }
  function base32Bytes(value) {
    const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
    const clean = String(value || "").toUpperCase().replace(/[\s-]/g, "").replace(/=+$/, "");
    if (!/^[A-Z2-7]+$/.test(clean)) throw new Error(t("invalidBase32"));
    let buffer = 0, bits = 0; const out = [];
    for (const ch of clean) {
      buffer = (buffer << 5) | alphabet.indexOf(ch); bits += 5;
      if (bits >= 8) { bits -= 8; out.push((buffer >> bits) & 255); }
    }
    return new Uint8Array(out);
  }
  function parseTotp(value) {
    const raw = String(value || "").trim();
    if (!raw) return null;
    try {
      const url = raw.toLowerCase().startsWith("otpauth://") ? new URL(raw) : new URL(`otpauth://totp/local?secret=${encodeURIComponent(raw)}`);
      if (url.hostname.toLowerCase() !== "totp") return null;
      const secret = url.searchParams.get("secret");
      if (!secret) return null;
      return { secret, algorithm: (url.searchParams.get("algorithm") || "SHA1").toUpperCase(), digits: Number(url.searchParams.get("digits") || 6), period: Number(url.searchParams.get("period") || 30) };
    } catch { return null; }
  }
  async function calculateTotp(value, now = Date.now()) {
    const parsed = parseTotp(value); if (!parsed || ![6, 8].includes(parsed.digits) || !Number.isInteger(parsed.period) || parsed.period < 1 || parsed.period > 86400) return "";
    const hash = { SHA1: "SHA-1", SHA256: "SHA-256", SHA512: "SHA-512" }[parsed.algorithm]; if (!hash) return "";
    const secret = base32Bytes(parsed.secret); if (!secret.length) return "";
    const counter = Math.floor(now / 1000 / parsed.period); const message = new Uint8Array(8); let n = counter;
    for (let i = 7; i >= 0; i--) { message[i] = n & 255; n = Math.floor(n / 256); }
    const key = await crypto.subtle.importKey("raw", secret, { name: "HMAC", hash }, false, ["sign"]);
    const digest = new Uint8Array(await crypto.subtle.sign("HMAC", key, message)); const offset = digest[digest.length - 1] & 15;
    const binary = ((digest[offset] & 127) << 24) | (digest[offset + 1] << 16) | (digest[offset + 2] << 8) | digest[offset + 3];
    return String(binary % (10 ** parsed.digits)).padStart(parsed.digits, "0");
  }
  async function refreshTotp() {
    for (const { element, secret } of totpDisplays) {
      try { element.textContent = await calculateTotp(secret) || t("unavailable"); } catch { element.textContent = t("unavailable"); }
    }
  }
  async function decryptOrdinaryCiphers() {
    const version = sessionVersion;
    const account = unlockedKey;
    const userFilter = `user_uuid = ${sqlQuote(userRecord.uuid)}`;
    const rows = queryRows(database, `SELECT atype, name, notes, data, "key" AS item_key FROM ciphers WHERE deleted_at IS NULL AND ${userFilter} ORDER BY name`);
    const itemKeys = rows.filter(row => row.item_key).length;
    const result = [];
    result.blobs = 0;
    for (const row of rows) {
      if (version !== sessionVersion) break;
      let itemKey, wrapped;
      try {
        const data = row.data ? JSON.parse(row.data) : {};
        const isBlob = Object.hasOwn(data, "format_version");
        if (isBlob) result.blobs++;
        if (row.item_key) {
          wrapped = await openField(row.item_key, account, "item");
          itemKey = readVaultKey(wrapped.bytes, wrapped.format === 101 ? 101 : legacyFormat);
        }
        let entry;
        if (isBlob) {
          entry = await openBlob(data, itemKey, row.atype);
        } else {
          const text = value => decryptText(value, itemKey || account);
          const login = row.atype === 1 ? (data.login || data) : {};
          const uris = [];
          for (const uri of login.uris || []) uris.push(await text(typeof uri === "string" ? uri : uri?.uri));
          entry = { name: await text(row.name), notes: await text(row.notes), username: await text(login.username),
            password: await text(login.password), uris, totp: await text(login.totp) };
        }
        if (row.atype === 1 && ![entry.name, entry.notes, entry.username, entry.password, entry.totp, ...entry.uris].some(Boolean)) {
          throw new Error(t("emptyLogin"));
        }
        result.push({ ...entry, itemKey: Boolean(row.item_key), atype: row.atype });
      } catch (err) { result.push({ name: "", username: "", itemKey: Boolean(row.item_key), error: err?.message || t("failed") }); }
      finally { itemKey?.clear(); wrapped?.bytes.fill(0); }
    }
    if (version !== sessionVersion) return;
    result.itemKeys = itemKeys; decryptedCiphers = result; $("vaultPanel").classList.remove("hidden"); renderCiphers();
    if (totpTimer) clearInterval(totpTimer);
    refreshTotp(); totpTimer = setInterval(refreshTotp, 1000);
  }
  function showCheck(id, text, good = false, bad = false) {
    const el = $(id);
    el.dataset.dynamic = "true";
    delete el.dataset.messageKey;
    el.textContent = text;
    el.className = good ? "check-good" : bad ? "check-bad" : "";
  }
  function rememberMessage(id, key, ...args) {
    const element = $(id);
    element.dataset.messageKey = key;
    element.dataset.messageArgs = JSON.stringify(args);
    element.textContent = t(key, ...args);
  }
  function resetUnlock() {
    sessionVersion++;
    if (totpTimer) { clearInterval(totpTimer); totpTimer = null; }
    totpDisplays = [];
    unlockedKey?.clear();
    unlockedKey = null;
    decryptedCiphers = [];
    $("exportCsv").disabled = true;
    $("exportCsv").textContent = t("csvButton", 0);
    $("vaultPanel").classList.add("hidden"); $("cipherList").replaceChildren(); $("searchInput").value = "";
    $("masterPassword").value = "";
    $("lockButton").disabled = true;
    $("unlockButton").disabled = false;
    $("checks").classList.add("hidden");
    showCheck("authCheck", t("notVerified"));
    showCheck("akeyCheck", t("notVerified"));
    showCheck("privateCheck", t("notVerified"));
    setUnlockStatus(t("waitingPassword"));
  }

  function showAccount(user) {
    $("email").textContent = user.email ?? "—";
    $("accountName").textContent = user.name ?? "—";
    const kdfNames = { 0: "PBKDF2-SHA256", 1: "Argon2id" };
    $("kdfType").textContent = kdfNames[user.client_kdf_type] ?? `未知 (${user.client_kdf_type})`;
    const argon = user.client_kdf_type === 1;
    $("costLabel").textContent = t(argon ? "passes" : "rounds");
    $("memoryRow").style.display = $("lanesRow").style.display = argon ? "flex" : "none";
    $("memoryValue").textContent = argon && user.client_kdf_memory != null ? `${user.client_kdf_memory} MiB` : "—";
    $("lanesValue").textContent = argon ? user.client_kdf_parallelism ?? "—" : "—";
    $("kdfIterations").textContent = user.client_kdf_iter ?? "—";
    $("serverIterations").textContent = user.password_iterations ?? "—";
    $("akeyInfo").textContent = user.akey ? `${user.akey.slice(0, 2)}… (${user.akey.length} ${language === "zh" ? "字符" : "chars"})` : "—";
    $("accountPanel").classList.remove("hidden");
    $("unlockPanel").classList.remove("hidden");
  }
  function populateAccountSelector() {
    const select = $("accountSelect");
    select.replaceChildren();
    for (const [index, user] of userRecords.entries()) {
      const option = document.createElement("option");
      option.value = String(index);
      option.textContent = `${user.email || t("noEmail")}${user.name ? ` · ${user.name}` : ""}`;
      select.append(option);
    }
    const multiple = userRecords.length > 1;
    select.classList.toggle("hidden", !multiple);
    $("accountSelectLabel").classList.toggle("hidden", !multiple);
    select.value = "0";
  }
  function sqlQuote(value) { return `'${String(value).replaceAll("'", "''")}'`; }
  function showSummary(db, userUuid) {
    const filter = ` AND user_uuid = ${sqlQuote(userUuid)}`;
    const totals = queryRows(db, `
      SELECT COUNT(*) AS total,
             SUM(CASE WHEN atype = 1 THEN 1 ELSE 0 END) AS logins,
             SUM(CASE WHEN "key" IS NOT NULL AND "key" <> '' THEN 1 ELSE 0 END) AS item_keys
      FROM ciphers WHERE deleted_at IS NULL${filter}
    `)[0] || {};
    $("cipherCount").textContent = totals.total ?? 0;
    $("loginCount").textContent = totals.logins ?? 0;
    $("itemKeyCount").textContent = totals.item_keys ?? 0;
    const types = queryRows(db, `SELECT atype, COUNT(*) AS total FROM ciphers WHERE deleted_at IS NULL${filter} GROUP BY atype ORDER BY atype`);
    const names = i18n[language].typeNames;
    $("typeRows").replaceChildren();
    for (const item of types) {
      const row = document.createElement("div"); row.className = "type-row";
      const label = document.createElement("span"); label.textContent = `${names[item.atype] || t("otherType")} (${t("typeNumber")} ${item.atype})`;
      const count = document.createElement("strong"); count.textContent = item.total;
      row.append(label, count); $("typeRows").append(row);
    }
    $("summaryPanel").classList.remove("hidden");
  }

  let selectedMain = null;
  function updatePickers() {
    $("chooseDb").disabled = $("dbFile").disabled = busy;
    $("chooseWal").disabled = $("walFile").disabled = busy || !selectedMain;
  }
  async function loadDatabase(files) {
    if (busy) return;
    busy = true;
    updatePickers();
    resetUnlock();
    userRecord = null;
    userRecords = [];
    if (database) { database.close(); database = null; }
    $("accountPanel").classList.add("hidden");
    $("unlockPanel").classList.add("hidden");
    $("summaryPanel").classList.add("hidden");
    $("fileInfo").dataset.dynamic = "true";
    $("fileInfo").textContent = files.map(f => t("fileInfo", f.name, (f.size / 1048576).toFixed(2))).join(" + ");
    $("walStatus").textContent = "";
    delete $("walStatus").dataset.messageKey;
    $("status").classList.remove("error");
    rememberMessage("status", "reading");
    let nextDb;
    try {
      const file = files.find(f => !/-(wal|shm|journal)$/i.test(f.name));
      const wal = files.find(f => /-wal$/i.test(f.name));
      if (!file || files.length !== (wal ? 2 : 1) || (wal && wal.name !== `${file.name}-wal`)) throw new Error("walFiles");
      if (wal && Math.max(file.size, wal.size) > 512 * 1024 * 1024) throw new Error("walSize");
      if (typeof initSqlJs !== "function" || typeof embeddedSqlWasm !== "function") throw new Error(t("sqliteMissing"));
      const SQL = await initSqlJs({ wasmBinary: embeddedSqlWasm() });
      const main = new Uint8Array(await file.arrayBuffer());
      if (wal) {
        const snapshot = walSnapshot(main, new Uint8Array(await wal.arrayBuffer()));
        nextDb = new SQL.Database(snapshot.bytes);
        const check = nextDb.exec("PRAGMA quick_check(1)");
        if (check[0]?.values[0]?.[0] !== "ok") throw new Error("walMismatch");
        rememberMessage("walStatus", "walResult", snapshot.frames, snapshot.tail);
      } else {
        nextDb = new SQL.Database(main);
        rememberMessage("walStatus", "mainOnly");
      }
      const tables = queryRows(nextDb, `SELECT name FROM sqlite_master WHERE type='table' AND name IN ('users','ciphers')`).map(x => x.name);
      if (!tables.includes("users") || !tables.includes("ciphers")) throw new Error("invalidDatabase");
      const users = queryRows(nextDb, `
         SELECT uuid, email, name, password_hash, salt, password_iterations,
               client_kdf_type, client_kdf_iter, client_kdf_memory, client_kdf_parallelism,
               akey, private_key
        FROM users WHERE enabled = 1
      `);
      if (!users.length) throw new Error("noEnabledUsers");
      showSummary(nextDb, users[0].uuid);
      database = nextDb;
      userRecords = users;
      userRecord = users[0];
      populateAccountSelector();
      showAccount(userRecord);
      rememberMessage("status", "importSuccess", users.length);
    } catch (err) {
      nextDb?.close();
      database = userRecord = null;
      userRecords = [];
      if (["walFiles", "walSize", "walInvalid", "walMismatch", "invalidDatabase", "noEnabledUsers"].includes(err.message)) {
        rememberMessage("status", err.message);
        $("status").classList.add("error");
      } else setStatus(err?.message || t("databaseError"), true);
    } finally {
      busy = false;
      updatePickers();
    }
  }

  async function unlock(event) {
    event.preventDefault();
    if (busy || !userRecord) return;
    const password = $("masterPassword").value;
    if (!password) { rememberMessage("unlockStatus", "enterPassword"); $("unlockStatus").classList.add("error"); return; }
    if (![0, 1].includes(userRecord.client_kdf_type)) { rememberMessage("unlockStatus", "unsupportedKdf"); $("unlockStatus").classList.add("error"); return; }
    if (!Number.isInteger(userRecord.client_kdf_iter) || userRecord.client_kdf_iter < 1 || userRecord.client_kdf_iter > 5000000) { rememberMessage("unlockStatus", "invalidKdf"); $("unlockStatus").classList.add("error"); return; }
    busy = true; updatePickers(); $("unlockButton").disabled = true; $("accountSelect").disabled = true; $("checks").classList.remove("hidden");
    const stages = ["authCheck", "akeyCheck", "privateCheck"];
    let stage = 0;
    for (const id of stages) {
      $(id).className = "";
      rememberMessage(id, id === "authCheck" ? "computing" : "waiting");
    }
    $("unlockStatus").className = "result muted";
    rememberMessage("unlockStatus", "calculatingAuth");
    let masterKey = null, authHash = null, serverHash = null, encKey = null, macKey = null, accountKey = null, privateBytes = null;
    const passwordBytes = enc.encode(password);
    try {
      masterKey = await deriveMasterKey(passwordBytes, userRecord);
      authHash = await pbkdf2(masterKey, passwordBytes, 1, 32);
      const serverSalt = bytes(userRecord.salt);
      const storedHash = bytes(userRecord.password_hash);
      if (!serverSalt?.length || !storedHash?.length || !Number.isInteger(userRecord.password_iterations) || userRecord.password_iterations < 1 || userRecord.password_iterations > 5000000) {
        throw new Error(t("authFieldsInvalid"));
      }
      serverHash = await pbkdf2(enc.encode(toBase64(authHash)), serverSalt, userRecord.password_iterations, storedHash.length);
      if (!equalBytes(serverHash, storedHash)) {
        throw new Error(t("authMismatch"));
      }
      showCheck("authCheck", t("passed"), true); rememberMessage("authCheck", "passed");
      rememberMessage("unlockStatus", "authPassed");
      stage = 1;
      encKey = await hkdf(masterKey, "enc");
      macKey = await hkdf(masterKey, "mac");
      accountKey = await decryptType2(userRecord.akey, encKey, macKey);
      unlockedKey = readVaultKey(accountKey);
      accountKey = null; // ownership transferred to the session
      showCheck("akeyCheck", t("hmacPassed"), true); rememberMessage("akeyCheck", "hmacPassed");
      rememberMessage("unlockStatus", "keyPassed");
      stage = 2;
      privateBytes = (await openField(userRecord.private_key, unlockedKey, "private")).bytes;

      // Bitwarden RSA 私钥通常以 PKCS#8 DER 二进制格式保存。
      // 不要直接使用 TextDecoder 将其转换为 UTF-8。
      if (
        privateBytes.length < 100 ||
        privateBytes[0] !== 0x30
      ) {
        throw new Error(
          t("derInvalid", privateBytes.length)
        );
      }

      // 尝试导入 PKCS#8 RSA 私钥，验证其结构。
      try {
        const rsaKey = await crypto.subtle.importKey(
          "pkcs8",
          privateBytes,
          {
            name: "RSA-OAEP",
            hash: "SHA-1"
          },
          false,
          ["decrypt"]
        );

        if (rsaKey.type !== "private") {
          throw new Error(t("notRsa"));
        }
      } catch (err) {
        throw new Error(
          t("rsaImport", err.message)
        );
      }


      showCheck("privateCheck", t("verified"), true); rememberMessage("privateCheck", "verified");
      stage = 3;
      setUnlockStatus(t("unlockSuccess"), false, true); rememberMessage("unlockStatus", "unlockSuccess");
      $("lockButton").disabled = false;
      await decryptOrdinaryCiphers();
      // Never render private key material. Clear temporary plaintext as soon as verification completes.
    } catch (err) {
      const unsupported = stage === 1 && accountKey && accountKey.length !== 64;
      for (let i = stage; i < stages.length; i++) {
        rememberMessage(stages[i], i !== stage ? "notRun" : unsupported ? "unsupported" : "failed");
        $(stages[i]).className = i === stage ? "check-bad" : "";
      }
      setUnlockStatus(err?.message || String(err), true);
      if (accountKey) accountKey.fill(0);
      if (unlockedKey) { unlockedKey.clear(); unlockedKey = null; }
    } finally {
      for (const item of [passwordBytes, masterKey, authHash, serverHash, encKey, macKey, accountKey, privateBytes]) if (item) item.fill(0);
      $("masterPassword").value = "";
      busy = false;
      $("accountSelect").disabled = false;
      updatePickers();
      if (!unlockedKey) $("unlockButton").disabled = false;
    }
  }

  for (const [button, input] of [["chooseDb", "dbFile"], ["chooseWal", "walFile"]]) {
    $(button).addEventListener("click", () => $(input).click());
    $(input).addEventListener("change", event => {
      const file = event.target.files?.[0];
      event.target.value = ""; // Allow selecting the same file again.
      if (!file || busy) return;
      if (input === "dbFile") {
        selectedMain = /-(wal|shm|journal)$/i.test(file.name) ? null : file;
        return loadDatabase([file]);
      }
      if (selectedMain) return loadDatabase([selectedMain, file]);
    });
  }
  updatePickers();
  $("languageSelect").addEventListener("change", e => { language = e.target.value === "en" ? "en" : "zh"; applyLanguage(); });
  applyLanguage();
  $("accountSelect").addEventListener("change", () => {
    const next = userRecords[Number($("accountSelect").value)];
    if (!next || next === userRecord) return;
    resetUnlock();
    userRecord = next;
    showAccount(userRecord);
    showSummary(database, userRecord.uuid);
    setStatus(t("switchedAccount"));
  });
  $("unlockForm").addEventListener("submit", unlock);
  $("lockButton").addEventListener("click", resetUnlock);
  $("searchInput").addEventListener("input", renderCiphers);
  $("exportCsv").addEventListener("click", exportCsv);
  window.addEventListener("beforeunload", () => { resetUnlock(); if (database) database.close(); });
})();
