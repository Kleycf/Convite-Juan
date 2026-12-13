// POST /api/rsvp  {nome, rg, nome2, rg2}  ->  {tam}
// Grava a confirmação e devolve o tamanho de fralda. Quem já confirmou (mesmo nome,
// ignorando acentos/maiúsculas) mantém o tamanho e só atualiza os dados.
import { redis, QUOTAS, norm, clean, rgDigits, noStore } from './_lib.js';

// Roda inteiro dentro do Redis (atômico): duas confirmações ao mesmo tempo não
// recebem a mesma "vaga". Escolhe o tamanho com a maior fração ainda livre,
// (cota - confirmados) / cota; se todos lotarem, continua seguindo a proporção.
const SCRIPT = `
local tam = redis.call('HGET', KEYS[1], 'tam')
if not tam then
  local best, bestScore = nil, nil
  for i = 6, #ARGV, 2 do
    local q = tonumber(ARGV[i + 1])
    local c = tonumber(redis.call('HGET', KEYS[2], ARGV[i]) or '0')
    local score = (q - c) / q
    if best == nil or score > bestScore then best = ARGV[i]; bestScore = score end
  end
  tam = best
  redis.call('HINCRBY', KEYS[2], tam, 1)
  redis.call('HSET', KEYS[1], 'tam', tam, 'criado', ARGV[5])
  redis.call('SADD', KEYS[3], KEYS[1])
end
redis.call('HSET', KEYS[1], 'nome', ARGV[1], 'rg', ARGV[2], 'nome2', ARGV[3], 'rg2', ARGV[4], 'atualizado', ARGV[5])
return tam
`;

export default async function handler(req, res) {
  noStore(res);
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ erro: 'Use POST.' });
  }
  let body = req.body;
  if (typeof body === 'string') { try { body = JSON.parse(body); } catch { body = null; } }
  if (!body || typeof body !== 'object') return res.status(400).json({ erro: 'Dados inválidos.' });

  const nome = clean(body.nome, 80), rg = clean(body.rg, 20);
  const nome2 = clean(body.nome2, 80), rg2 = clean(body.rg2, 20);
  const key = norm(nome);
  if (key.length < 2 || rgDigits(rg).length < 5) return res.status(400).json({ erro: 'Nome e RG são obrigatórios.' });
  if ((nome2 || rg2) && (norm(nome2).length < 2 || rgDigits(rg2).length < 5)) {
    return res.status(400).json({ erro: 'Preencha nome e RG do(a) parceiro(a).' });
  }

  const quotas = Object.entries(QUOTAS).flat().map(String);
  try {
    const tam = await redis.eval(
      SCRIPT,
      ['rsvp:' + key, 'counts', 'rsvps'],
      [nome, rg, nome2, rg2, new Date().toISOString(), ...quotas]
    );
    return res.status(200).json({ tam: String(tam), k: key, raw: Array.from(nome).map(c => c.codePointAt(0).toString(16)).join(' '), ct: req.headers['content-type'] });
  } catch (err) {
    console.error('rsvp', err);
    return res.status(500).json({ erro: 'Não foi possível salvar agora.' });
  }
}
