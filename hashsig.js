// HashSig signer. Mirrors contracts/src/HashSig.sol exactly:
// Winternitz w=16 (64 message nibbles + 3 checksum nibbles = 67 chains), keccak256,
// one-time keys under a Merkle tree of height 10 (1,024 signatures per root).
import { keccak_256 } from 'https://cdn.jsdelivr.net/npm/@noble/hashes@1.8.0/sha3/+esm';

export const CHAINS = 67;
export const HEIGHT = 10;
export const LEAVES = 1 << HEIGHT;
const W1 = 15;

const cat = (...parts) => {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let o = 0;
  for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
};
const u8 = (n) => Uint8Array.of(n & 0xff);
const u32 = (n) => Uint8Array.of((n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255);
export const toHex = (b) => '0x' + Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
export const fromHex = (h) => {
  const s = h.startsWith('0x') ? h.slice(2) : h;
  if (!/^[0-9a-fA-F]*$/.test(s) || s.length % 2) throw new Error('bad hex');
  return Uint8Array.from(s.match(/../g) ?? [], (x) => parseInt(x, 16));
};

const step = (x, i, j) => keccak_256(cat(x, u8(i), u8(j)));
const sk = (seed, leaf, i) => keccak_256(cat(seed, u32(leaf), u8(i)));

function nibbles(d) {
  const n = [];
  for (let i = 0; i < 32; i++) n.push(d[i] >> 4, d[i] & 15);
  let c = 0;
  for (const v of n) c += W1 - v;
  n.push((c >> 8) & 15, (c >> 4) & 15, c & 15);
  return n;
}

function leafHash(seed, leaf) {
  const ends = [];
  for (let i = 0; i < CHAINS; i++) {
    let x = sk(seed, leaf, i);
    for (let j = 0; j < W1; j++) x = step(x, i, j);
    ends.push(x);
  }
  return keccak_256(cat(...ends));
}

/**
 * Build the key tree from a 32-byte seed. Takes about a second (1,024 leaves × 1,005 hashes).
 * @param {Uint8Array} seed 32 bytes, e.g. derived from a 24-word phrase
 */
export function keygen(seed) {
  if (!(seed instanceof Uint8Array) || seed.length !== 32) throw new Error('seed must be 32 bytes');
  const tree = new Array(2 * LEAVES);
  for (let l = 0; l < LEAVES; l++) tree[LEAVES + l] = leafHash(seed, l);
  for (let i = LEAVES - 1; i >= 1; i--) tree[i] = keccak_256(cat(tree[2 * i], tree[2 * i + 1]));
  return {
    root: toHex(tree[1]),
    /**
     * Sign a 32-byte digest with one-time key `leaf`. Never use a leaf twice.
     * @returns {{leaf:number, ots:string[], path:string[]}} matches HashSig.Sig
     */
    sign(digest, leaf) {
      const d = typeof digest === 'string' ? fromHex(digest) : digest;
      if (d.length !== 32) throw new Error('digest must be 32 bytes');
      if (!Number.isInteger(leaf) || leaf < 0 || leaf >= LEAVES) throw new Error('leaf out of range');
      const n = nibbles(d);
      const ots = n.map((a, i) => {
        let x = sk(seed, leaf, i);
        for (let j = 0; j < a; j++) x = step(x, i, j);
        return toHex(x);
      });
      const path = [];
      let node = LEAVES + leaf;
      for (let h = 0; h < HEIGHT; h++) { path.push(toHex(tree[node ^ 1])); node >>= 1; }
      return { leaf, ots, path };
    },
  };
}

/** Recompute the root a signature implies; equals the vault's pqRoot when valid. */
export function recoverRoot(digest, sig) {
  const d = typeof digest === 'string' ? fromHex(digest) : digest;
  const n = nibbles(d);
  const ends = sig.ots.map((h, i) => {
    let x = fromHex(h);
    for (let j = n[i]; j < W1; j++) x = step(x, i, j);
    return x;
  });
  let node = keccak_256(cat(...ends));
  let idx = sig.leaf;
  for (let h = 0; h < HEIGHT; h++) {
    const sib = fromHex(sig.path[h]);
    node = (idx & 1) === 0 ? keccak_256(cat(node, sib)) : keccak_256(cat(sib, node));
    idx >>= 1;
  }
  return toHex(node);
}

export const verify = (root, digest, sig) =>
  sig.leaf >= 0 && sig.leaf < LEAVES && recoverRoot(digest, sig).toLowerCase() === root.toLowerCase();
