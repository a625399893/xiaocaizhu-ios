/* SM3（GB/T 32905-2016）纯 JS 实现，仅用于生成官方开奖直播地址的 wsSecret 签名 */
(function (g) {
  var IV = [0x7380166f, 0x4914b2b9, 0x172442d7, 0xda8a0600, 0xa96f30bc, 0x163138aa, 0xe38dee4d, 0xb0fb0e4e];

  function rotl(x, n) { n %= 32; return ((x << n) | (x >>> (32 - n))) >>> 0; }
  function p0(x) { return (x ^ rotl(x, 9) ^ rotl(x, 17)) >>> 0; }
  function p1(x) { return (x ^ rotl(x, 15) ^ rotl(x, 23)) >>> 0; }

  function utf8Bytes(str) {
    var out = [];
    for (var i = 0; i < str.length; i++) {
      var c = str.charCodeAt(i);
      if (c < 0x80) out.push(c);
      else if (c < 0x800) { out.push(0xc0 | (c >> 6), 0x80 | (c & 63)); }
      else if (c >= 0xd800 && c <= 0xdbff) {
        var c2 = str.charCodeAt(i + 1);
        i++;
        var u = 0x10000 + ((c - 0xd800) << 10) + (c2 - 0xdc00);
        out.push(0xf0 | (u >> 18), 0x80 | ((u >> 12) & 63), 0x80 | ((u >> 6) & 63), 0x80 | (u & 63));
      } else out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
    }
    return out;
  }

  function sm3(str) {
    var msg = utf8Bytes(str);
    var len = msg.length;
    var blocks = Math.floor((len + 8) / 64) + 1;
    var buf = new Uint8Array(blocks * 64);
    for (var i = 0; i < len; i++) buf[i] = msg[i];
    buf[len] = 0x80;
    var bitsHi = Math.floor(len / 536870912);            // len*8 的高 32 位
    var bitsLo = (len * 8) >>> 0;
    var tail = blocks * 64;
    buf[tail - 8] = (bitsHi >>> 24) & 255; buf[tail - 7] = (bitsHi >>> 16) & 255;
    buf[tail - 6] = (bitsHi >>> 8) & 255; buf[tail - 5] = bitsHi & 255;
    buf[tail - 4] = (bitsLo >>> 24) & 255; buf[tail - 3] = (bitsLo >>> 16) & 255;
    buf[tail - 2] = (bitsLo >>> 8) & 255; buf[tail - 1] = bitsLo & 255;

    var V = IV.slice(0), W = new Uint32Array(68), W1 = new Uint32Array(64);

    for (var b = 0; b < blocks; b++) {
      var off = b * 64;
      for (var j = 0; j < 16; j++) {
        W[j] = ((buf[off] << 24) | (buf[off + 1] << 16) | (buf[off + 2] << 8) | buf[off + 3]) >>> 0;
        off += 4;
      }
      for (var k = 16; k < 68; k++) W[k] = (p1((W[k - 16] ^ W[k - 9] ^ rotl(W[k - 3], 15)) >>> 0) ^ rotl(W[k - 13], 7) ^ W[k - 6]) >>> 0;
      for (var m = 0; m < 64; m++) W1[m] = (W[m] ^ W[m + 4]) >>> 0;

      var A = V[0], B = V[1], C = V[2], D = V[3], E = V[4], F = V[5], G = V[6], H = V[7];
      for (var n = 0; n < 64; n++) {
        var T = n < 16 ? 0x79cc4519 : 0x7a879d8a;
        var SS1 = rotl((rotl(A, 12) + E + rotl(T, n)) >>> 0, 7);
        var SS2 = (SS1 ^ rotl(A, 12)) >>> 0;
        var FF = n < 16 ? (A ^ B ^ C) : ((A & B) | (A & C) | (B & C));
        var GG = n < 16 ? (E ^ F ^ G) : ((E & F) | (~E & G));
        var TT1 = (((FF >>> 0) + D + SS2 + W1[n]) >>> 0);
        var TT2 = (((GG >>> 0) + H + SS1 + W[n]) >>> 0);
        D = C; C = rotl(B, 9); B = A; A = TT1;
        H = G; G = rotl(F, 19); F = E; E = p0(TT2);
      }
      V[0] = (V[0] ^ A) >>> 0; V[1] = (V[1] ^ B) >>> 0; V[2] = (V[2] ^ C) >>> 0; V[3] = (V[3] ^ D) >>> 0;
      V[4] = (V[4] ^ E) >>> 0; V[5] = (V[5] ^ F) >>> 0; V[6] = (V[6] ^ G) >>> 0; V[7] = (V[7] ^ H) >>> 0;
    }
    var hex = '';
    for (var q = 0; q < 8; q++) {
      var w = V[q];
      hex += ((w >>> 24) & 255).toString(16).padStart(2, '0') + ((w >>> 16) & 255).toString(16).padStart(2, '0') +
        ((w >>> 8) & 255).toString(16).padStart(2, '0') + (w & 255).toString(16).padStart(2, '0');
    }
    return hex;
  }

  g.sm3 = sm3;
})(typeof window !== 'undefined' ? window : globalThis);
