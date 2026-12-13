// Área da portaria/organização. Exige Authorization: Bearer <ADMIN_PASSWORD>.
//   GET    /api/export            -> CSV com todas as confirmações (abre no Excel)
//   GET    /api/export?resumo=1   -> {confirmacoes, pessoas, tamanhos, cotas}
//   DELETE /api/export            -> apaga todas as confirmações (usar depois do evento)
import { redis, QUOTAS, isAdmin, noStore } from './_lib.js';

const COLS = [['nome', 'Nome'], ['rg', 'RG'], ['nome2', 'Parceiro(a)'], ['rg2', 'RG parceiro(a)'], ['tam', 'Tamanho'], ['criado', 'Confirmado em']];

// Aspas para o CSV; e um apóstrofo antes de =, +, -, @ para o Excel não tratar como fórmula.
function cell(v) {
  let s = v == null ? '' : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return '"' + s.replace(/"/g, '""') + '"';
}

function brDate(iso) {
  if (!iso) return '';
  return new Date(iso).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' });
}

// Sem desserialização automática, HGETALL pode vir como lista [campo, valor, campo, valor...].
function toObj(x) {
  if (!x) return null;
  if (!Array.isArray(x)) return Object.keys(x).length ? x : null;
  if (!x.length) return null;
  const o = {};
  for (let i = 0; i < x.length; i += 2) o[x[i]] = x[i + 1];
  return o;
}

async function loadAll() {
  const keys = await redis.smembers('rsvps');
  if (!keys.length) return [];
  const p = redis.pipeline();
  keys.forEach(k => p.hgetall(k));
  const rows = (await p.exec()).map(toObj).filter(Boolean);
  return rows.sort((a, b) => String(a.nome).localeCompare(String(b.nome), 'pt-BR'));
}

export default async function handler(req, res) {
  noStore(res);
  if (!isAdmin(req)) return res.status(401).json({ erro: 'Senha incorreta.' });

  try {
    if (req.method === 'DELETE') {
      const keys = await redis.smembers('rsvps');
      if (keys.length) await redis.del(...keys);
      await redis.del('rsvps', 'counts');
      return res.status(200).json({ apagados: keys.length });
    }
    if (req.method !== 'GET') {
      res.setHeader('Allow', 'GET, DELETE');
      return res.status(405).json({ erro: 'Método não permitido.' });
    }

    const rows = await loadAll();

    if (req.query && req.query.resumo) {
      const counts = toObj(await redis.hgetall('counts')) || {};
      const tamanhos = Object.fromEntries(Object.keys(QUOTAS).map(t => [t, Number(counts[t] || 0)]));
      const pessoas = rows.reduce((n, r) => n + (r.nome2 ? 2 : 1), 0);
      return res.status(200).json({ confirmacoes: rows.length, pessoas, tamanhos, cotas: QUOTAS });
    }

    const lines = [COLS.map(c => cell(c[1])).join(';')];
    for (const r of rows) lines.push(COLS.map(([k]) => cell(k === 'criado' ? brDate(r[k]) : r[k])).join(';'));
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="confirmacoes-cha-do-juan.csv"');
    // BOM: faz o Excel abrir os acentos corretamente.
    return res.status(200).send('﻿' + lines.join('\r\n') + '\r\n');
  } catch (err) {
    console.error('export', err);
    return res.status(500).json({ erro: 'Erro ao acessar os dados.' });
  }
}
