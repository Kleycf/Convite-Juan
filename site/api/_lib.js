// Código comum das funções. O "_" no nome impede a Vercel de criar uma rota /api/_lib.
import { Redis } from '@upstash/redis';
import { timingSafeEqual, createHash } from 'node:crypto';

// Quantos pacotes de cada tamanho para ~70 convidados (M 60%, G 40%).
// Mantenha igual a CFG.tamanhos em index.html (lá é só o plano B, sem servidor).
export const QUOTAS = { M: 42, G: 28 };

// A integração Upstash da Vercel cria KV_REST_API_*; uma conta Upstash direta usa UPSTASH_REDIS_REST_*.
export const redis = new Redis({
  url: process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL,
  token: process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN,
  // Devolve tudo como texto: sem isto, um RG só de números viraria número (e perderia zeros).
  automaticDeserialization: false,
});

// Mesmo resultado de norm() em index.html: sem acentos, minúsculo, espaços simples.
// \p{M} (todas as marcas de acento) em vez de um intervalo com caracteres literais.
export function norm(s) {
  return s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/\s+/g, ' ').trim();
}

export function clean(v, max) {
  return typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, max) : '';
}

export function rgDigits(s) {
  return s.toUpperCase().replace(/[^0-9X]/g, '');
}

// Compara a senha do cabeçalho Authorization: Bearer <senha> com ADMIN_PASSWORD.
export function isAdmin(req) {
  const want = process.env.ADMIN_PASSWORD;
  if (!want) return false;
  const got = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  const h = s => createHash('sha256').update(s).digest();
  return timingSafeEqual(h(got), h(want));
}

export function noStore(res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Robots-Tag', 'noindex');
}
