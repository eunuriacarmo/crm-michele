/**
 * Lê o corpo de um webhook de qualquer plataforma (Eduzz, Hotmart, Kiwify, formulários...)
 * e descobre sozinho nome, e-mail, telefone e o nome do evento.
 */

export type FlatPayload = Record<string, string>;

const EVENT_KEYS = ['event', 'event_name', 'webhook_event_type', 'type', 'evento', 'trigger', 'status'];

const EMAIL_KEYS = ['email', 'e-mail', 'buyer.email', 'customer.email', 'contact.email', 'client.email', 'data.buyer.email', 'data.customer.email', 'data.email', 'lead.email'];
const NAME_KEYS = ['name', 'nome', 'full_name', 'fullname', 'buyer.name', 'customer.name', 'contact.name', 'client.name', 'data.buyer.name', 'data.customer.name', 'data.name', 'lead.name'];
const PHONE_KEYS = ['phone', 'telefone', 'whatsapp', 'celular', 'mobile', 'phone_number', 'buyer.phone', 'buyer.checkout_phone', 'customer.phone', 'contact.phone', 'client.phone', 'data.buyer.phone', 'data.buyer.checkout_phone', 'data.customer.phone', 'data.phone'];

/** Transforma {a:{b:1}} em {"a.b":"1"} (até 4 níveis), tudo em texto. */
export function flatten(input: unknown, prefix = '', depth = 0, out: FlatPayload = {}): FlatPayload {
  if (input === null || input === undefined) return out;
  if (typeof input !== 'object') {
    if (prefix) out[prefix] = String(input);
    return out;
  }
  if (depth >= 4) return out;
  if (Array.isArray(input)) {
    input.slice(0, 20).forEach((v, i) => flatten(v, prefix ? `${prefix}.${i}` : String(i), depth + 1, out));
    return out;
  }
  for (const [k, v] of Object.entries(input as Record<string, unknown>)) {
    flatten(v, prefix ? `${prefix}.${k}` : k, depth + 1, out);
  }
  return out;
}

function pick(flat: FlatPayload, exact: string[]): string | undefined {
  const lower: Record<string, string> = {};
  for (const [k, v] of Object.entries(flat)) lower[k.toLowerCase()] = v;

  for (const key of exact) {
    const v = lower[key];
    if (v && v.trim()) return v.trim();
  }
  // Plano B: qualquer chave cujo último trecho seja igual a um dos nomes simples
  const simple = exact.filter((k) => !k.includes('.'));
  for (const [k, v] of Object.entries(lower)) {
    const last = k.split('.').pop() as string;
    if (simple.includes(last) && v && v.trim()) return v.trim();
  }
  return undefined;
}

export interface ExtractedPayload {
  event?: string;
  name?: string;
  email?: string;
  phone?: string;
  flat: FlatPayload;
}

export function extractPayload(body: unknown): ExtractedPayload {
  const flat = flatten(body);
  const lowerTop: Record<string, string> = {};
  for (const [k, v] of Object.entries(flat)) lowerTop[k.toLowerCase()] = v;

  let event: string | undefined;
  for (const k of EVENT_KEYS) {
    if (lowerTop[k] && lowerTop[k].trim()) {
      event = lowerTop[k].trim();
      break;
    }
  }

  const email = pick(flat, EMAIL_KEYS)?.toLowerCase();
  const name = pick(flat, NAME_KEYS);
  const rawPhone = pick(flat, PHONE_KEYS);
  const phone = rawPhone ? rawPhone.replace(/\D/g, '') || undefined : undefined;

  return { event, name, email: email && email.includes('@') ? email : undefined, phone, flat };
}
