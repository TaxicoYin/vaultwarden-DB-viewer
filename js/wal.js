// SQLite WAL format: https://www.sqlite.org/fileformat2.html#the_write_ahead_log
// Work on File.arrayBuffer() copies only. No writes to the filesystem.
function walSnapshot(db, wal) {
  const fail = code => { throw new Error(code); };
  const base = new DataView(db.buffer, db.byteOffset, db.byteLength);
  if (db.length < 100 || new TextDecoder().decode(db.subarray(0, 16)) !== "SQLite format 3\0") fail("invalidDatabase");
  const size = base.getUint16(16) === 1 ? 65536 : base.getUint16(16);
  if (size < 512 || size > 65536 || (size & (size - 1)) || db.length % size) fail("invalidDatabase");
  if (!wal.length) return { bytes: db, frames: 0, tail: false };
  const log = new DataView(wal.buffer, wal.byteOffset, wal.byteLength);
  const u32 = offset => log.getUint32(offset);
  if (wal.length < 32 || ![0x377f0682, 0x377f0683].includes(u32(0)) || u32(4) !== 3007000) fail("walInvalid");
  if (db[18] !== 2 || db[19] !== 2 || u32(8) !== size) fail("walMismatch");

  // Magic selects the byte order of checksum inputs, not the stored sums.
  const little = u32(0) === 0x377f0682;
  let a = 0, b = 0;
  function checksum(start, length) {
    for (let i = start; i < start + length; i += 8) {
      a = (a + log.getUint32(i, little) + b) >>> 0;
      b = (b + log.getUint32(i + 4, little) + a) >>> 0;
    }
  }
  checksum(0, 24);
  if (a !== u32(24) || b !== u32(28)) fail("walInvalid");
  const stride = size + 24;
  let end = 32, pages = 0;
  for (let off = 32; off + stride <= wal.length; off += stride) {
    // A recycled WAL may retain frames from its previous generation.
    if (u32(off + 8) !== u32(16) || u32(off + 12) !== u32(20)) {
      if (end === 32) fail("walInvalid");
      break;
    }
    checksum(off, 8);
    checksum(off + 24, size);
    if (!u32(off) || a !== u32(off + 16) || b !== u32(off + 20)) {
      // Rolled-back cache spills can leave stale, same-salt frames after a
      // shorter transaction. Never skip across a break to accept a commit.
      if (end === 32) fail("walInvalid");
      for (let i = off; i + stride <= wal.length; i += stride) {
        if (u32(i + 8) !== u32(16) || u32(i + 12) !== u32(20)) break;
        if (u32(i + 4)) fail("walInvalid");
      }
      break;
    }
    if (u32(off + 4)) {
      pages = u32(off + 4);
      end = off + stride;
    }
  }
  if (end === 32 && wal.length > 32 && wal.length < 32 + stride) fail("walInvalid");
  if (!pages) return { bytes: db, frames: 0, tail: wal.length > 32 };
  const frames = (end - 32) / stride;
  if (pages > db.length / size + frames || pages * size > 512 * 1024 * 1024) fail("walSize");
  const bytes = new Uint8Array(pages * size);
  bytes.set(db.subarray(0, bytes.length));
  for (let off = 32; off < end; off += stride) {
    const page = u32(off);
    if (page <= pages) bytes.set(wal.subarray(off + 24, off + stride), (page - 1) * size);
  }
  if (new DataView(bytes.buffer).getUint32(28) !== pages || bytes[16] !== db[16] || bytes[17] !== db[17]) fail("walMismatch");
  return { bytes, frames, tail: end !== wal.length };
}
