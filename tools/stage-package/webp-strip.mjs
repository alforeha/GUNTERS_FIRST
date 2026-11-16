// Remove ICCP/EXIF/XMP chunks from a WebP buffer and clear the matching VP8X flags.
// Browsers treat untagged WebP as sRGB, which is what the canvas encoder produced.
export function stripWebpMetadata(buf) {
  if (buf.toString('latin1', 0, 4) !== 'RIFF' || buf.toString('latin1', 8, 12) !== 'WEBP') throw new Error('not a WebP file');
  const parts = [];
  for (let o = 12; o + 8 <= buf.length; ) {
    const id = buf.toString('latin1', o, o + 4);
    const len = buf.readUInt32LE(o + 4);
    const end = o + 8 + len + (len & 1);
    if (!['ICCP', 'EXIF', 'XMP '].includes(id)) {
      const chunk = Buffer.from(buf.subarray(o, end));
      if (id === 'VP8X') chunk[8] &= ~(0x20 | 0x08 | 0x04);
      parts.push(chunk);
    }
    o = end;
  }
  const body = Buffer.concat(parts);
  const header = Buffer.alloc(12);
  header.write('RIFF', 0, 'latin1');
  header.writeUInt32LE(body.length + 4, 4);
  header.write('WEBP', 8, 'latin1');
  return Buffer.concat([header, body]);
}
