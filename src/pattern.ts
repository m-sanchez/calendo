/** Large patterns trimmed to the words of each text: same matches, fast compiles. */

type GroupKind =
  | "group"
  | "capture"
  | "ahead"
  | "notAhead"
  | "behind"
  | "notBehind";

interface Memo {
  seen: number;
  can: boolean;
  wrote: number;
  out: string;
  groups?: readonly (string | null)[];
  /** The capture groups of a group not parsed yet, read from its text. */
  names?: () => (string | null)[];
}

type Node = Memo &
  (
    | { readonly t: "lit"; readonly src: string; readonly need: number[] }
    | { readonly t: "set"; readonly src: string; readonly any?: number[] }
    | { readonly t: "raw"; readonly src: string }
    | {
        readonly t: "quant";
        readonly min: number;
        readonly child: Node;
        readonly q: string;
      }
    | {
        readonly t: "group";
        readonly kind: GroupKind;
        readonly name?: string;
        readonly open: string;
        readonly child: Node;
      }
    | { readonly t: "alt"; readonly alts: Node[] }
    | { readonly t: "seq"; readonly items: Node[] }
  );

/** Case folding as the pattern matches: none, ASCII, or Unicode. */
type Mode = "c" | "i" | "u" | "iu";

interface Trie {
  readonly next: Map<number, Trie>;
  ids: number[] | null;
}

/** The words branches need, by number; 0 is any digit. */
const DIGIT = 0;
const atomList: { readonly text: string; readonly mode: Mode }[] = [
  { text: "", mode: "c" }
];
let atomCount = 1;
const atomIds = new Map<string, number>();
const tries = new Map<Mode, Trie>();

function atomOf(text: string, mode: Mode): number {
  const key = `${mode}:${text}`;
  let id = atomIds.get(key);
  if (id !== undefined) return id;
  id = atomCount++;
  atomList.push({ text, mode });
  atomIds.set(key, id);
  let trie: Trie | undefined = tries.get(mode);
  if (!trie) tries.set(mode, (trie = { next: new Map(), ids: null }));
  for (let at = 0; at < text.length; at++) {
    const code = text.charCodeAt(at);
    let step: Trie | undefined = trie.next.get(code);
    if (!step) trie.next.set(code, (step = { next: new Map(), ids: null }));
    trie = step;
  }
  (trie.ids ??= []).push(id);
  words.clear();
  return id;
}

export const TRIMMING = {
  /** A pattern this short is compiled whole once its trimmed copies cost as much. */
  wholeUpTo: 24_000,
  /** Groups at least this long are parsed only when a text needs their parts. */
  lazyFrom: 160
};
/** Groups at least this long are parsed once and shared between patterns. */
const SHARED_FROM = 48;
const shared = new Map<string, Node>();

/** Where the group that opens at `start` closes, or -1. */
function groupEnd(source: string, start: number): number {
  let depth = 0;
  for (let at = start; at < source.length; at++) {
    const code = source.charCodeAt(at);
    if (code === 0x5c) at++;
    else if (code === 0x5b) {
      for (at++; at < source.length && source.charCodeAt(at) !== 0x5d; at++)
        if (source.charCodeAt(at) === 0x5c) at++;
    } else if (code === 0x28) depth++;
    else if (code === 0x29 && --depth === 0) return at;
  }
  return -1;
}

/** The capture groups between two places, in order, without parsing them. */
function groupNames(
  source: string,
  from: number,
  to: number
): (string | null)[] {
  const names: (string | null)[] = [];
  for (let at = from; at < to; at++) {
    const code = source.charCodeAt(at);
    if (code === 0x5c) at++;
    else if (code === 0x5b) {
      for (at++; at < to && source.charCodeAt(at) !== 0x5d; at++)
        if (source.charCodeAt(at) === 0x5c) at++;
    } else if (code === 0x28) {
      if (source.charCodeAt(at + 1) !== 0x3f) names.push(null);
      else if (
        source.charCodeAt(at + 2) === 0x3c &&
        source[at + 3] !== "=" &&
        source[at + 3] !== "!"
      )
        names.push(source.slice(at + 3, source.indexOf(">", at)));
    }
  }
  return names;
}

const QUANTIFIER = /^\{(\d+)(?:,(\d*))?\}/;
const printable = (code: number): boolean => code > 0x20 && code < 0x7f;

/** Throws on syntax it does not trim, so the pattern is used whole. */
function parse(source: string, mode: Mode, from: number, to: number): Node {
  const fold = mode === "i" || mode === "iu";
  const unicode = mode === "u" || mode === "iu";
  let at = from;

  // Only printable ASCII is looked for, which no case folding can miss.
  const needs = (text: string): number[] => {
    const found: number[] = [];
    let word = "";
    for (const mark of text) {
      if (printable(mark.charCodeAt(0)))
        word += fold ? mark.toLowerCase() : mark;
      else {
        if (word) found.push(atomOf(word, mode));
        word = "";
      }
    }
    if (word) found.push(atomOf(word, mode));
    return found;
  };

  const node = (fields: object): Node =>
    ({ seen: 0, can: false, wrote: 0, out: "", ...fields }) as Node;

  function disjunction(): Node {
    const alts = [alternative()];
    while (at < to && source.charCodeAt(at) === 0x7c) {
      at++;
      alts.push(alternative());
    }
    return alts.length === 1 ? alts[0] : node({ t: "alt", alts });
  }

  function alternative(): Node {
    const items: Node[] = [];
    let text = "";
    let first = -1;
    let last = -1;
    const flush = (): void => {
      if (first >= 0)
        items.push(
          node({ t: "lit", src: source.slice(first, last), need: needs(text) })
        );
      text = "";
      first = -1;
    };
    for (
      let mark = source.charCodeAt(at);
      at < to && mark !== 0x7c && mark !== 0x29;
      mark = source.charCodeAt(at)
    ) {
      const start = at;
      const item = term();
      if (typeof item === "string") {
        if (first < 0) first = start;
        last = at;
        text += item;
      } else {
        flush();
        items.push(item);
      }
    }
    flush();
    return items.length === 1 ? items[0] : node({ t: "seq", items });
  }

  function quantified(atom: Node | string, start: number): Node | string {
    const begin = at;
    let min: number;
    const mark = source[at];
    if (mark === "*" || mark === "?") min = 0;
    else if (mark === "+") min = 1;
    else if (mark === "{") {
      const found = QUANTIFIER.exec(source.slice(at, at + 24));
      if (!found) return atom;
      min = Number(found[1]);
      at += found[0].length - 1;
    } else return atom;
    at++;
    if (source[at] === "?") at++;
    const child =
      typeof atom === "string"
        ? node({ t: "lit", src: source.slice(start, begin), need: needs(atom) })
        : atom;
    return node({ t: "quant", min, child, q: source.slice(begin, at) });
  }

  function group(start: number): Node {
    const end = groupEnd(source, start);
    if (end < 0 || end >= to) throw new SyntaxError("unbalanced group");
    const key =
      end - start >= SHARED_FROM ? mode + source.slice(start, end + 1) : "";
    const known = key ? shared.get(key) : undefined;
    if (known) {
      at = end + 1;
      return known;
    }
    let kind: GroupKind;
    let name: string | undefined;
    if (source.startsWith("(?:", at)) {
      kind = "group";
      at += 3;
    } else if (source.startsWith("(?=", at) || source.startsWith("(?!", at)) {
      kind = source[at + 2] === "=" ? "ahead" : "notAhead";
      at += 3;
    } else if (source.startsWith("(?<=", at) || source.startsWith("(?<!", at)) {
      kind = source[at + 3] === "=" ? "behind" : "notBehind";
      at += 4;
    } else if (source.startsWith("(?<", at)) {
      const gt = source.indexOf(">", at);
      if (gt < 0) throw new SyntaxError("unnamed group");
      name = source.slice(at + 3, gt);
      kind = "capture";
      at = gt + 1;
    } else if (source[at + 1] === "?") throw new SyntaxError("other group");
    else {
      kind = "capture";
      at++;
    }
    const open = source.slice(start, at);
    let made: Node;
    if (end - start >= TRIMMING.lazyFrom) {
      const inner = at;
      let child: Node | undefined;
      made = node({ t: "group", kind, name, open });
      Object.defineProperty(made, "child", {
        get: (): Node => (child ??= parse(source, mode, inner, end))
      });
      made.names = () => [
        ...(kind === "capture" ? [name ?? null] : []),
        ...groupNames(source, inner, end)
      ];
      at = end + 1;
    } else {
      const child = disjunction();
      if (at !== end) throw new SyntaxError("unbalanced group");
      at++;
      made = node({ t: "group", kind, name, open, child });
    }
    if (key) shared.set(key, made);
    return made;
  }

  function charSet(start: number): Node {
    at++;
    while (source[at] !== "]") {
      if (at >= to) throw new SyntaxError("unclosed class");
      if (source[at] === "\\") at++;
      at++;
    }
    at++;
    const src = source.slice(start, at);
    const inner = src.slice(1, -1);
    if (src === "[0-9]") return node({ t: "set", src, any: [DIGIT] });
    const plain =
      inner.length > 0 &&
      [...inner].every(
        (char) => printable(char.charCodeAt(0)) && !"\\-]^[".includes(char)
      );
    if (!plain) return node({ t: "set", src });
    const ids = [...inner].map((char) =>
      atomOf(fold ? char.toLowerCase() : char, mode)
    );
    return node({ t: "set", src, any: [...new Set(ids)] });
  }

  function escape(start: number): Node | string {
    const kind = source[at + 1];
    at += 2;
    if (kind === undefined) throw new SyntaxError("lone backslash");
    if (kind === "b" || kind === "B")
      return node({ t: "raw", src: source.slice(start, at) });
    if (kind === "d") return node({ t: "set", src: "\\d", any: [DIGIT] });
    if ("DsSwWnrtfv".includes(kind))
      return node({ t: "set", src: source.slice(start, at) });
    if (/[1-9k]/.test(kind)) throw new SyntaxError("back reference");
    if (unicode && (kind === "p" || kind === "P" || kind === "u")) {
      if (source[at] === "{") at = source.indexOf("}", at) + 1;
      else if (kind === "u") at += 4;
      else throw new SyntaxError("property escape");
      if (at <= start) throw new SyntaxError("escape");
      return node({ t: "set", src: source.slice(start, at) });
    }
    if (kind === "u" && /^[0-9a-f]{4}/i.test(source.slice(at, at + 4))) {
      at += 4;
      return node({ t: "set", src: source.slice(start, at) });
    }
    if (kind === "x" && /^[0-9a-f]{2}/i.test(source.slice(at, at + 2))) {
      at += 2;
      return node({ t: "set", src: source.slice(start, at) });
    }
    if (kind === "c" || kind === "0") throw new SyntaxError("control escape");
    return kind;
  }

  function term(): Node | string {
    const start = at;
    const mark = source[at];
    if (mark === "^" || mark === "$") {
      at++;
      return node({ t: "raw", src: mark });
    }
    if (mark === "(") return quantified(group(start), start);
    if (mark === "[") return quantified(charSet(start), start);
    if (mark === "\\") {
      const found = escape(start);
      return typeof found !== "string" && found.t === "raw"
        ? found
        : quantified(found, start);
    }
    if (mark === "{" && QUANTIFIER.test(source.slice(at, at + 24)))
      throw new SyntaxError("nothing to repeat");
    if ("*+?".includes(mark)) throw new SyntaxError("nothing to repeat");
    at++;
    if (mark === ".") return quantified(node({ t: "set", src: "." }), start);
    return quantified(mark, start);
  }

  const root = disjunction();
  if (at !== to) throw new SyntaxError("unbalanced group");
  return root;
}

/** The words found in one text, as bits by word number. */
interface Words {
  readonly id: number;
  readonly text: string;
  bits: Uint32Array;
  /** Words numbered from here on were made after the text was searched. */
  upTo: number;
  /** The bits as a string, to look up the copies made for these words. */
  readonly key: string;
  lower?: string;
  unicodeLower?: string;
}

const words = new Map<string, Words>();
const WORDS_KEPT = 64;
let wordsMade = 0;

function within(found: Words, mode: Mode): string {
  if (mode === "c" || mode === "u") return found.text;
  found.lower ??= found.text.toLowerCase();
  return mode === "i"
    ? found.lower
    : (found.unicodeLower ??= found.lower.replace(/ſ/g, "s"));
}

/** A part of a text, or a copy with parts blanked, has no word the text lacks. */
export function partOf(text: string, from: string): void {
  if (text === from) return;
  const source = wordsIn(from);
  if (words.size >= WORDS_KEPT) words.delete(words.keys().next().value!);
  words.set(text, source);
}

function wordsIn(text: string): Words {
  const known = words.get(text);
  if (known) return known;
  const bits = new Uint32Array((atomCount >>> 5) + 1);
  if (/[0-9]/.test(text)) bits[0] |= 1;
  const found: Words = {
    id: ++wordsMade,
    text,
    bits,
    upTo: atomCount,
    key: ""
  };
  for (const [mode, root] of tries) {
    const searched = within(found, mode);
    for (let start = 0; start < searched.length; start++) {
      let trie: Trie | undefined = root;
      for (let at = start; at < searched.length; at++) {
        trie = trie.next.get(searched.charCodeAt(at));
        if (!trie) break;
        if (trie.ids)
          for (const id of trie.ids) bits[id >>> 5] |= 1 << (id & 31);
      }
    }
  }
  let key = "";
  for (const value of bits)
    key += String.fromCharCode(value & 0xffff, value >>> 16);
  const made = { ...found, key };
  if (words.size >= WORDS_KEPT) words.delete(words.keys().next().value!);
  words.set(text, made);
  return made;
}

/** The words of the text being trimmed for. */
let current: Words = {
  id: 0,
  text: "",
  bits: new Uint32Array(1),
  upTo: 1,
  key: ""
};

/** Words made while a pattern was parsed for this text are looked for as they come. */
function has(id: number): boolean {
  if (id >= current.upTo) {
    const bits = new Uint32Array((atomCount >>> 5) + 1);
    bits.set(current.bits);
    for (let next = current.upTo; next < atomCount; next++) {
      const { text, mode } = atomList[next];
      if (within(current, mode).includes(text))
        bits[next >>> 5] |= 1 << (next & 31);
    }
    current.bits = bits;
    current.upTo = atomCount;
  }
  return ((current.bits[id >>> 5] ?? 0) >>> (id & 31)) % 2 === 1;
}

/** Whether a node can match anywhere in the current text. */
function can(node: Node): boolean {
  if (node.seen === current.id) return node.can;
  let value = true;
  switch (node.t) {
    case "lit":
      value = node.need.every(has);
      break;
    case "set":
      value = node.any ? node.any.some(has) : true;
      break;
    case "quant":
      value = node.min === 0 || can(node.child);
      break;
    case "group":
      value =
        node.kind === "group" || node.kind === "capture"
          ? can(node.child)
          : true;
      break;
    case "alt":
      value = node.alts.some(can);
      break;
    case "seq":
      value = node.items.every(can);
      break;
  }
  node.seen = current.id;
  node.can = value;
  return value;
}

function groupsOf(node: Node): readonly (string | null)[] {
  if (node.groups) return node.groups;
  let found: readonly (string | null)[] = [];
  if (node.names) found = node.names();
  else if (node.t === "group")
    found =
      node.kind === "capture"
        ? [node.name ?? null, ...groupsOf(node.child)]
        : groupsOf(node.child);
  else if (node.t === "quant") found = groupsOf(node.child);
  else if (node.t === "alt") found = node.alts.flatMap(groupsOf);
  else if (node.t === "seq") found = node.items.flatMap(groupsOf);
  node.groups = found;
  return found;
}

/** Empty groups that never take part, so group numbers stay as written. */
const placeholders = (node: Node): string =>
  groupsOf(node)
    .map((name) => (name === null ? "()" : `(?<${name}>)`))
    .join("");

const never = (node: Node): string => `(?!)${placeholders(node)}`;

const nothing = (node: Node): string => {
  const groups = placeholders(node);
  return groups ? `(?:(?!)${groups})?` : "";
};

/** The node as a pattern for the current text. */
function write(node: Node): string {
  if (node.wrote === current.id) return node.out;
  let out: string;
  if (node.t === "alt") {
    const kept: string[] = [];
    for (const alt of node.alts)
      if (can(alt)) kept.push(write(alt));
      else if (groupsOf(alt).length) kept.push(never(alt));
    out = node.alts.some(can) ? kept.join("|") : never(node);
  } else if (node.t === "seq")
    out = can(node) ? node.items.map(write).join("") : never(node);
  else if (node.t === "quant")
    out = can(node.child)
      ? write(node.child) + node.q
      : node.min === 0
        ? nothing(node.child)
        : never(node.child);
  else if (node.t === "group")
    out =
      (node.kind === "notAhead" || node.kind === "notBehind") &&
      !can(node.child)
        ? nothing(node.child)
        : `${node.open}${write(node.child)})`;
  else out = node.src;
  node.wrote = current.id;
  node.out = out;
  return out;
}

interface Entry {
  readonly source: string;
  readonly flags: string;
  readonly mode: Mode;
  root?: Node;
  whole?: RegExp;
  fitted: Map<string, RegExp | null>;
  compiled: number;
  lastText?: string;
  lastPattern?: RegExp | null;
  untrimmed?: boolean;
}

const FITTED_KEPT = 256;
const COMPILED_KEPT = 3_000_000;
let compiledTotal = 0;
const compiledBySource = new Map<string, RegExp>();
const entries = new Map<string, Map<string, Entry>>();

function entryFor(source: string, flags: string): Entry {
  let byFlags = entries.get(flags);
  if (!byFlags) entries.set(flags, (byFlags = new Map()));
  let entry = byFlags.get(source);
  if (!entry) {
    const fold = flags.includes("i") ? "i" : "";
    const mode = (fold + (flags.includes("u") ? "u" : "") || "c") as Mode;
    entry = { source, flags, mode, fitted: new Map(), compiled: 0 };
    byFlags.set(source, entry);
  }
  return entry;
}

function compile(source: string, flags: string): RegExp {
  const key = `${flags}/${source}`;
  let made = compiledBySource.get(key);
  if (made) return made;
  if (compiledTotal > COMPILED_KEPT) {
    compiledBySource.clear();
    for (const byFlags of entries.values())
      for (const entry of byFlags.values()) {
        entry.fitted.clear();
        entry.lastText = undefined;
      }
    compiledTotal = 0;
  }
  made = new RegExp(source, flags);
  compiledBySource.set(key, made);
  compiledTotal += source.length;
  return made;
}

/** A copy of the pattern for the words of a text, or null when it cannot match the text. */
function trimmed(entry: Entry, found: Words): RegExp | null {
  current = found;
  entry.root ??= parse(entry.source, entry.mode, 0, entry.source.length);
  if (!can(entry.root)) return null;
  const pattern = compile(write(entry.root), entry.flags);
  entry.compiled += pattern.source.length;
  if (
    entry.source.length <= TRIMMING.wholeUpTo &&
    entry.compiled >= entry.source.length
  ) {
    entry.whole = compile(entry.source, entry.flags);
    entry.fitted.clear();
  }
  return pattern;
}

/** The pattern that matches a text like the whole one, or null when it cannot match. */
function fitted(entry: Entry, text: string): RegExp | null {
  if (entry.lastText === text) return entry.lastPattern!;
  let pattern: RegExp | null;
  if (entry.whole) pattern = entry.whole;
  else {
    const found = wordsIn(text);
    const known = entry.fitted.get(found.key);
    if (known !== undefined) pattern = known;
    else {
      try {
        pattern = trimmed(entry, found);
      } catch (error) {
        if (!(error instanceof SyntaxError)) throw error;
        entry.whole = new RegExp(entry.source, entry.flags);
        pattern = entry.whole;
      }
      if (!entry.whole) {
        if (entry.fitted.size >= FITTED_KEPT) entry.fitted.clear();
        entry.fitted.set(found.key, pattern);
      }
    }
  }
  entry.lastText = text;
  entry.lastPattern = pattern;
  return pattern;
}

/** The entry regExp has looked up, for the RegExp it makes next. */
let made: Entry | undefined;

/** A RegExp that matches through a copy of itself trimmed to each subject. */
export class TrimmedRegExp extends RegExp {
  readonly #entry: Entry;

  constructor(pattern: string | TrimmedRegExp, flags?: string) {
    const entry =
      made ??
      (pattern instanceof TrimmedRegExp
        ? flags === undefined || flags === pattern.flags
          ? pattern.#entry
          : entryFor(pattern.#entry.source, flags)
        : entryFor(pattern, flags ?? ""));
    made = undefined;
    super("(?:)", entry.flags);
    this.#entry = entry;
  }

  get source(): string {
    return this.#entry.source;
  }

  exec(text: string): RegExpExecArray | null {
    const subject = String(text);
    const pattern = fitted(this.#entry, subject);
    if (!pattern) {
      if (this.global || this.sticky) this.lastIndex = 0;
      return null;
    }
    pattern.lastIndex = this.lastIndex;
    const found = pattern.exec(subject);
    this.lastIndex = pattern.lastIndex;
    return found;
  }
}

/** Shorter patterns compile quickly as they are. */
const TRIM_FROM = 160;
const UNTRIMMED = /\\[1-9kc0]|\(\?[^:=!<]/;

/** A RegExp, trimmed to each text it reads when it is large. */
export function regExp(source: string, flags = ""): RegExp {
  if (source.length < TRIM_FROM) return new RegExp(source, flags);
  const entry = entryFor(source, flags);
  entry.untrimmed ??= UNTRIMMED.test(source);
  if (entry.untrimmed) return new RegExp(source, flags);
  made = entry;
  return new TrimmedRegExp(source, flags);
}
