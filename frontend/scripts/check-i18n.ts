// SPDX-FileCopyrightText: Copyright (c) 2024-2026, NVIDIA CORPORATION & AFFILIATES.
// All rights reserved.
// SPDX-License-Identifier: Apache-2.0

/**
 * i18n guard: `pnpm i18n:check`
 *
 *  1. `zh-CN.json` and `en.json` carry exactly the same key set (no missing, no extra).
 *  2. Every `t('...')` key used in `app/`, `components/`, `common/` and `contexts/`
 *     exists in both packs.
 *  3. No `t('...')` key in the packs is left unused (dead keys accumulate quickly when
 *     copy is migrated or replaced).
 *  4. No bare, user-visible English literal is left in a component. The scan covers the
 *     contexts where copy actually reaches a user — JSX text nodes, user-facing
 *     attributes (`title`, `placeholder`, `aria-label`, `label`, `description`,
 *     `message`, …) and error/toast setter calls — including interpolated template
 *     literals (`Failed to delete ${name} analysis`) and sentences that start with a
 *     lowercase word. Brand and technical vocabulary is listed in `EXEMPT`.
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const ROOT = process.cwd();
const MESSAGES_DIR = join(ROOT, 'i18n', 'messages');
const SCAN_DIRS = ['app', 'components', 'common', 'contexts'];
/** Backend route handlers and OpenAPI builders live under `app/api`; their
 * prose is not part of the UI and is out of scope for this guard. */
const EXCLUDED_DIR = join(ROOT, 'app', 'api');

type Tree = { [key: string]: string | Tree };

const isTree = (value: unknown): value is Tree =>
	typeof value === 'object' && value !== null && !Array.isArray(value);

const flatten = (tree: Tree, prefix = ''): Map<string, string> => {
	const out = new Map<string, string>();
	for (const [key, value] of Object.entries(tree)) {
		const path = prefix ? `${prefix}.${key}` : key;
		if (isTree(value)) {
			for (const [k, v] of flatten(value, path)) out.set(k, v);
		} else {
			out.set(path, value);
		}
	}
	return out;
};

/** Every `.ts`/`.tsx` under `dir` (used for the repo-wide dead-key scan). */
const walkAll = (dir: string): string[] => {
	const out: string[] = [];
	for (const entry of readdirSync(dir)) {
		const full = join(dir, entry);
		if (statSync(full).isDirectory()) {
			if (entry === 'node_modules' || entry === '.next' || entry === '.git') continue;
			out.push(...walkAll(full));
		} else if (/\.tsx?$/.test(entry)) out.push(full);
	}
	return out;
};

const walk = (dir: string): string[] => {
	const out: string[] = [];
	for (const entry of readdirSync(dir)) {
		const full = join(dir, entry);
		if (statSync(full).isDirectory()) out.push(...walk(full));
		else if (/\.tsx?$/.test(entry)) out.push(full);
	}
	return out;
};

/** Strings that stay in English by design (brand and technical vocabulary). */
const EXEMPT = new Set([
	'NVIDIA',
	'Auto Ontology',
	'OntologyStudio',
	'API',
	'API Token',
	'Token',
	'OAuth',
	'JSON',
	'Graph',
	'SQL',
	'PQL',
	'YAML',
	'CSV',
	'MCP',
	'SSO',
	'OIDC',
	'Snowflake',
	'Apache Ossie',
	'Ossie',
	'ID',
	'URL',
	'NVIDIA Auto Ontology',
	'Auto Ontology Agent',
	'Auto Ontology - %s',
	// TypeScript type names that a naive JSX-text scan can pick up from generics.
	'Promise',
	'Set',
	'Map',
	'Record',
	'Array',
	'Partial',
	'Pick',
	'ReturnType',
	'KeyboardEvent',
	'None',
	// Chart captions computed from data, not static copy.
	'across all',
]);

/** Tailwind-ish utility tokens, so plain class strings are not read as prose. */
const UTILITY_TOKENS = new Set([
	'flex',
	'grid',
	'inline',
	'block',
	'hidden',
	'items',
	'justify',
	'gap',
	'rounded',
	'border',
	'text',
	'bg',
	'font',
	'p',
	'px',
	'py',
	'pt',
	'pr',
	'pb',
	'pl',
	'm',
	'mx',
	'my',
	'mt',
	'mr',
	'mb',
	'ml',
	'w',
	'h',
	'min',
	'max',
	'space',
	'overflow',
	'pointer',
	'cursor',
	'transition',
	'hover',
	'focus',
	'dark',
	'sm',
	'lg',
	'xl',
	'shrink',
	'grow',
	'truncate',
	'uppercase',
	'lowercase',
	'capitalize',
	'opacity',
	'absolute',
	'relative',
	'fixed',
	'sticky',
	'top',
	'bottom',
	'left',
	'right',
	'z',
	'col',
	'row',
	'order',
	'aspect',
	'object',
	'ring',
	'divide',
	'placeholder',
	'first',
	'last',
]);

const ALLOWED_PATTERNS = [
	/^\//, // paths
	/^https?:/,
	/^[A-Z_]+$/, // enum members
	/^[A-Za-z0-9]+\.[A-Za-z.]+$/, // i18n keys / file names
	/^M[-0-9]/, // SVG path data
	/^[YMDHhmsAaZ\-/:, .]+$/, // date format tokens
	/^\[/, // CSS grid template areas
	/^\d/, // leading number / range
];

const KEY_LIKE = /^[A-Za-z][\w]*(?:\.[\w]+)+$/;
const CODE_LIKE = /=>|[;{}]|&&|\|\||\?\?|function\b|\breturn\b|\bconst\b|\bclass=/;
const TS_FRAGMENT = /^[A-Za-z]+$/;

const isEnglishWord = (token: string): boolean => /[A-Za-z]{2,}/.test(token);
const isUtilityToken = (token: string): boolean =>
	UTILITY_TOKENS.has(token) || /[-:[\]/0-9]/.test(token);

/** User-facing attributes whose literal value is copy, not behaviour. */
const UI_ATTRS = [
	'title',
	'placeholder',
	'aria-label',
	'aria-valuetext',
	'alt',
	'label',
	'description',
	'message',
	'emptyMessage',
	'searchLabel',
	'confirmLabel',
	'submitLabel',
	'hint',
	'tooltip',
	'sub',
	'helpText',
];

/** Setters that render their argument directly on screen. */
const MESSAGE_SETTER = String.raw`(?:set\w+Error|setAlert|setMessage|setSubmitError|showError|showMessage|messages\.push|window\.confirm|window\.alert)`;

const stripInterpolation = (value: string): string =>
	value
		.replace(/\$\{[^}]*\}/g, ' ')
		.replace(/\s+/g, ' ')
		.trim();

/** JavaScript string/template literals are the only carriers of copy in JSX. */
const collectCandidates = (code: string): string[] => {
	const literals: string[] = [];

	// JSX text nodes: text between a closing `>` and the next `<`, with no braces.
	for (const match of code.matchAll(/>([ \t]*[A-Za-z][A-Za-z0-9 ,.'’!?%…;\-]*[ \t]*)</g)) {
		literals.push(match[1]);
	}

	// User-facing attribute values: `attr="..."`, `attr={'...'}` or `attr={`...`}`.
	const attrPattern = new RegExp(
		`(?:${UI_ATTRS.join('|')})\\s*=\\s*(?:"([^"]*)"|'([^']*)'|\\{\`([^\`]*)\`\\}|\\{'([^']*)'\\}|\\{"([^"]*)"\\})`,
		'g',
	);
	for (const match of code.matchAll(attrPattern)) {
		const value = match.slice(1).find((group) => group !== undefined);
		if (value !== undefined) literals.push(value);
	}

	// Error/toast setters whose first argument is shown verbatim.
	const setterPattern = new RegExp(
		`${MESSAGE_SETTER}\\(\\s*(?:\`([^\`]*)\`|"([^"]*)"|'([^']*)')`,
		'g',
	);
	for (const match of code.matchAll(setterPattern)) {
		const value = match.slice(1).find((group) => group !== undefined);
		if (value !== undefined) literals.push(value);
	}

	return literals;
};

const errors: string[] = [];
const warnings: string[] = [];

// 1) key parity
const en = flatten(JSON.parse(readFileSync(join(MESSAGES_DIR, 'en.json'), 'utf8')) as Tree);
const zh = flatten(JSON.parse(readFileSync(join(MESSAGES_DIR, 'zh-CN.json'), 'utf8')) as Tree);
for (const key of en.keys()) if (!zh.has(key)) errors.push(`zh-CN.json 缺少 key: ${key}`);
for (const key of zh.keys()) if (!en.has(key)) errors.push(`zh-CN.json 多余 key: ${key}`);
if (en.size !== zh.size) errors.push(`key 数量不一致: en=${en.size} zh-CN=${zh.size}`);

// 2) and 3) source scan
const KEY_RE = /\bt\(\s*['"]([\w.]+)['"]/g;
const files = SCAN_DIRS.flatMap((dir) => walk(join(ROOT, dir))).filter(
	(file) =>
		!file.startsWith(`${EXCLUDED_DIR}/`) &&
		!/route\.ts$/.test(file) &&
		!/openapi\.ts$/.test(file) &&
		!/\.test\.tsx?$|__tests__/.test(file),
);

// Any literal naming an existing key keeps that key alive, wherever it lives under
// `frontend/` (message maps, server-side mappings, tests, …). This is broader than
// the prose scan so dynamic references such as `FORMAT_LABEL[...]` stay alive.
const usedKeys = new Set<string>();
const allSources = walkAll(ROOT).filter(
	(file) => !/node_modules|\/\.next\//.test(file) && !/scripts\/check-i18n\.ts$/.test(file),
);
for (const file of allSources) {
	const source = readFileSync(file, 'utf8');
	for (const match of source.matchAll(KEY_RE)) usedKeys.add(match[1]);
	const quoteRe = /(['"`])((?:[^'"`\\\n]|\\.)*?)\1/g;
	for (const literal of source.matchAll(quoteRe)) {
		const value = literal[2].trim();
		if (KEY_LIKE.test(value) && en.has(value)) usedKeys.add(value);
	}
}

for (const file of files) {
	const rel = relative(ROOT, file);
	const source = readFileSync(file, 'utf8');

	// strip comments and imports so their prose does not register as UI copy
	const code = source
		.replace(/\/\*[\s\S]*?\*\//g, '')
		.replace(/^\s*\/\/.*$/gm, '')
		.replace(/^\s*import[\s\S]*?;$/gm, '');

	for (const raw of collectCandidates(code)) {
		const value = stripInterpolation(raw);
		if (!/[A-Za-z]/.test(value) || EXEMPT.has(value)) continue;
		if (ALLOWED_PATTERNS.some((re) => re.test(value))) continue;
		if (KEY_LIKE.test(value) || en.has(value)) continue;
		if (CODE_LIKE.test(value)) continue;
		if (TS_FRAGMENT.test(value) && value.length < 4) continue;

		const words = value.split(/\s+/).filter(isEnglishWord);
		if (words.length === 0) continue;
		if (words.length === 1) {
			// Only capitalised single words are labels; lowercase tokens are identifiers.
			if (/^[A-Z]/.test(value)) {
				warnings.push(`${rel}: 疑似未翻译的界面文案: ${JSON.stringify(value)}`);
			}
			continue;
		}
		// Multi-word copy. Skip strings made entirely of utility-class tokens.
		if (words.length >= 2 && words.every((word) => isUtilityToken(word))) continue;
		warnings.push(`${rel}: 疑似未翻译的界面文案: ${JSON.stringify(value)}`);
	}
}

// 3) unused-key report (dead keys accumulate without this)
for (const key of en.keys()) {
	if (!usedKeys.has(key)) errors.push(`en.json 中未被引用的死 key: ${key}`);
}
for (const key of zh.keys()) {
	if (!usedKeys.has(key)) errors.push(`zh-CN.json 中未被引用的死 key: ${key}`);
}

const uniqueWarnings = [...new Set(warnings)];
if (uniqueWarnings.length > 0) {
	console.error(`\n✗ 发现 ${uniqueWarnings.length} 处疑似未翻译的界面文案：`);
	for (const warning of uniqueWarnings.slice(0, 200)) console.error(`  - ${warning}`);
}
if (errors.length > 0) {
	console.error(`\n✗ 发现 ${errors.length} 处 i18n key 问题：`);
	for (const error of errors.slice(0, 200)) console.error(`  - ${error}`);
}

if (errors.length === 0 && uniqueWarnings.length === 0) {
	console.log(`✓ i18n 检查通过：en/zh-CN 各 ${en.size} 个 key，扫描 ${files.length} 个文件`);
	process.exit(0);
}
process.exit(1);
