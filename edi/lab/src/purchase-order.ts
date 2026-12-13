import { digest } from './guides.ts';
import type { Unit } from './guides.ts';

export type Encoding = 'x12-like' | 'json';
type Field = 'lineId' | 'quantity' | 'unit' | 'unitPriceCents';
export type Span = Readonly<{ start: number; end: number; text: string }>;
type Pieces = Record<Field, Span>;
export type PurchaseOrderLine = Readonly<{
  lineId: string;
  quantity: string;
  unit: Unit;
  unitPriceCents: number;
}>;
export type ParsedLine = Readonly<{
  value: PurchaseOrderLine;
  source: Readonly<{ encoding: Encoding; sha256: string; spans: Readonly<Pieces> }>;
}>;

const fields = new Map<string, Field>([
  ['line','lineId'], ['quantity','quantity'], ['unit','unit'], ['unitPrice','unitPriceCents'],
]);

function span(text: string, [start,end]: [number,number]): Span {
  return Object.freeze({ start, end, text: text.slice(start,end) });
}

function x12Pieces(text: string): Pieces {
  const m = /^PO1\*([^*~\r\n]*)\*([^*~\r\n]*)\*([^*~\r\n]*)\*([^*~\r\n]*)~(?:\r?\n)?$/d.exec(text);
  if (!m?.indices || m[0] !== text) throw new Error('input: expected one X12-like PO1 line');
  const [,line,qty,unit,price] = m.indices;
  return { lineId: span(text,line!), quantity: span(text,qty!), unit: span(text,unit!), unitPriceCents: span(text,price!) };
}

/**
 * Recognize just the documented JSON subset with original offsets. General
 * JSON.parse would discard the evidence for duplicate keys and raw positions.
 */
function jsonPieces(text: string): Pieces {
  let i = 0;
  function ws() { while (i < text.length && /[ \t\r\n]/.test(text[i])) i++; }
  ws();
  if (text[i++] !== '{') throw new Error('input: expected a JSON object');
  const found = new Map<Field, Span>();
  const pair = /"([a-zA-Z][a-zA-Z0-9]*)"[ \t\r\n]*:[ \t\r\n]*"([^"\\\r\n]*)"/dy;
  while (true) {
    ws(); pair.lastIndex = i;
    const m = pair.exec(text);
    if (!m?.indices) throw new Error('input: expected an unescaped JSON string field');
    const field = fields.get(m[1]);
    if (!field || found.has(field)) throw new Error('input: unknown or duplicate JSON field');
    found.set(field, span(text,m.indices[2]!));
    i = pair.lastIndex; ws();
    const next = text[i++];
    if (next === '}') break;
    if (next !== ',') throw new Error('input: expected a comma or closing brace');
  }
  ws();
  if (i !== text.length || found.size !== fields.size) {
    throw new Error('input: missing JSON field or extra input');
  }
  return Object.fromEntries(found) as Pieces;
}

export function parseLine(text: string, encoding: Encoding): ParsedLine {
  let all: Pieces;
  if (encoding === 'x12-like') all = x12Pieces(text);
  else if (encoding === 'json') all = jsonPieces(text);
  else throw new Error('input: unsupported encoding');
  const { lineId, quantity, unit, unitPriceCents } = all;
  if (!/^[1-9][0-9]{0,8}$/.test(lineId.text) || !/^[1-9][0-9]{0,8}$/.test(quantity.text)) {
    throw new Error('input: line identifier and quantity must be positive whole numbers');
  }
  if (unit.text !== 'EA' && unit.text !== 'CA') throw new Error('input: unknown unit code');
  if (!/^(?:0|[1-9][0-9]{0,5})\.[0-9]{2}$/.test(unitPriceCents.text)) {
    throw new Error('input: price must have exactly two decimal places');
  }
  const [whole,cents] = unitPriceCents.text.split('.');
  const value = Object.freeze({
    lineId: lineId.text,
    quantity: quantity.text,
    unit: unit.text,
    unitPriceCents: Number(whole) * 100 + Number(cents),
  });
  return Object.freeze({
    value,
    source: Object.freeze({ encoding, sha256: digest(text), spans: Object.freeze(all) }),
  });
}
