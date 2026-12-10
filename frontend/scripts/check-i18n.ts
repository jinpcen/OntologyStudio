// SPDX-FileCopyrightText: Copyright (c) 2024-2026, NVIDIA CORPORATION & AFFILIATES.
// All rights reserved.
// SPDX-License-Identifier: Apache-2.0

/**
 * i18n guard: `pnpm i18n:check`
 *
 *  1. `zh-CN.json` and `en.json` carry exactly the same key set (no missing, no extra).
 *  2. Every `t('...')` key used in `app/`, `components/` and `common/` exists in both packs.
 *  3. No bare, user-visible English literal is left in a component — the strings that
 *     legitimately stay in English (brand and technical terms, class names, code
 *     identifiers) are listed in EXEMPT below, mirroring the exemption list in the PR.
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
]);

const ALLOWED_PATTERNS = [
	/^[A-Z][A-Za-z]+$/, // single CamelCase identifier: `ArrowDown`, `Backspace`, `Promise`
	/^[a-z0-9:_\-[\]/ .]+$/, // class names / keys
	/^\//, // paths
	/^https?:/,
	/^[A-Z_]+$/, // enum members
	/\$\{/, // template expressions
	/^[A-Za-z]+\.[A-Za-z.]+$/, // i18n keys
	/^M[-0-9]/, // SVG path data
	/^[YMDHhmsAaZ\-/:, ]+$/, // date format tokens
];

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
		!/openapi\.ts$/.test(file),
);

for (const file of files) {
	const rel = relative(ROOT, file);
	const source = readFileSync(file, 'utf8');
	const used = new Set<string>();
	for (const match of source.matchAll(KEY_RE)) used.add(match[1]);
	for (const key of used) {
		if (!en.has(key)) errors.push(`${rel}: 使用的 key 不存在于 en.json: ${key}`);
		if (!zh.has(key)) errors.push(`${rel}: 使用的 key 不存在于 zh-CN.json: ${key}`);
	}

	// strip comments and imports so their prose does not register as UI copy
	const code = source
		.replace(/\/\*[\s\S]*?\*\//g, '')
		.replace(/^\s*\/\/.*$/gm, '')
		.replace(/^\s*import[\s\S]*?;$/gm, '');

	const jsxText = [...code.matchAll(/>([^<>{}]*[A-Za-z][^<>{}]*)</g)]
		.map((m) => m[1].trim())
		.filter(Boolean);
	const attrs = [
		...code.matchAll(/\b(title|placeholder|aria-label|alt|label|description)\s*=\s*"([^"]*)"/g),
	].map((m) => m[2].trim());
	const literals = [...code.matchAll(/(['"])((?:[^'"\\\n]|\\.){3,}?)\1/g)].map((m) => m[2]);

	for (const rawValue of [...jsxText, ...attrs, ...literals]) {
		const value = rawValue.replace(/\s+/g, ' ').trim();
		if (!/[A-Za-z]/.test(value) || EXEMPT.has(value)) continue;
		// code, not copy: statements, template expressions, API payload keys
		if (/=>|[;{}]|\$\{|\breturn\b|\bconst\b/.test(value)) continue;
		if (/\.test\.tsx?$|__tests__/.test(rel)) continue;
		if (ALLOWED_PATTERNS.some((re) => re.test(value))) continue;
		if (!/^[A-Z]/.test(value)) continue;
		// only sentences and UI phrases: two words, or a capitalised single word
		const wordCount = value.trim().split(/\s+/).length;
		if (wordCount === 1 && value.length < 4) continue;
		if (value.includes(' ') || /[.!?]$/.test(value) || wordCount === 1) {
			warnings.push(`${rel}: 疑似未翻译的界面文案: ${JSON.stringify(value)}`);
		}
	}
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
