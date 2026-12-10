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
import ts from 'typescript';

const ROOT = process.cwd();
const MESSAGES_DIR = join(ROOT, 'i18n', 'messages');
const SCAN_DIRS = ['app', 'components', 'common', 'contexts', 'lib', 'hooks', 'enums'];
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
	// Chart captions computed from data, not static copy.
	'across all',
]);

/**
 * Files that intentionally keep message *keys* as data (label maps, table
 * headers, option lists) and hand them to a component or helper that resolves
 * them through `t()` / `translateIfKey`. Listing a file here is an explicit
 * assertion that every key it stores is consumed by such a sink. New files
 * that put keys in object literals, arrays or variable initialisers are
 * reported by the bare-key scan until they are either translated at render
 * time or added here with a matching translating consumer.
 */
const KEY_DATA_ALLOWED = new Set<string>([
	'app/settings/import-export/ImportExportView.tsx',
	'app/settings/rules/page.tsx',
	'app/settings/tags/TagDetailView.tsx',
	'app/settings/users/GroupsSection.tsx',
	'app/settings/users/UsersManager.tsx',
	'common/SidePanel.tsx',
	'common/SinglePageComposer.tsx',
	'common/SortMenu.tsx',
	'common/Table.tsx',
	'common/PopoverMenu.tsx',
	'common/EmptyState/EmptyState.tsx',
	'common/EmptyState/NoResults.tsx',
	'common/modal/ConfirmModal.tsx',
	'common/modal/ModalCreateNewItem.tsx',
	'components/termsPage/TermStats.tsx',
	'components/settings/ColorPicker.tsx',
	'components/dataPage/CatalogListParts.tsx',
	'components/dataPage/DataConnectorCards.tsx',
	'components/connectionsPage/ConnectionModal.tsx',
	'app/admin/layout.tsx',
	'app/settings/management/ManagementForm.tsx',
	'common/CertificationBadge.tsx',
	'common/globalSearchMeta.ts',
	'common/NavRail.tsx',
	'common/UserMenu.tsx',
	'components/explorationPage/ActiveExpansionCard.tsx',
	'components/settings/SettingsNav.tsx',
	'components/termsPage/TermsToolbar.tsx',
	'contexts/BreadcrumbContext.tsx',
	'lib/data/tree-focus-page.ts',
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

// 1b) zh-CN values must be translated. A value with no CJK character left over
// from the en pack is untranslated English; brand/technical terms and pure
// placeholder templates are explicitly allowed to stay in Latin script.
const CJK = /[\u4e00-\u9fff]/;
const ZH_ALLOW_ENGLISH = new Set([
	'API Token',
	'API Tokens',
	'Token',
	'SQL',
	'PQL',
	'PQL Analysis',
	'CSV',
	'Schema',
	'SELECT ...',
	'Auto Ontology',
	'Apache Ossie',
	'NVIDIA',
	'NVIDIA Auto Ontology',
	'Meta+/ Control+/',
]);
for (const [key, value] of zh) {
	if (CJK.test(value)) continue;
	const stripped = stripInterpolation(value)
		.replace(/\{[^}]*\}/g, ' ')
		.trim();
	if (!/[A-Za-z]/.test(stripped)) continue;
	if (ZH_ALLOW_ENGLISH.has(stripped) || ZH_ALLOW_ENGLISH.has(value.trim())) continue;
	errors.push(`zh-CN.json ${key} 值疑似未翻译（仍为英文）: ${JSON.stringify(value)}`);
}

// 2) and 3) source scan
const KEY_RE = /\bt\(\s*['"]([\w.]+)['"]/g;
/** Placeholders a message expects, so `t('x', ...)` can be checked for arity. */
const PARAM_RE = /\{\s*([\w.-]+)\s*\}/g;
const paramsByKey = new Map<string, Set<string>>();
for (const [key, value] of [...en, ...zh]) {
	const params = paramsByKey.get(key) ?? new Set<string>();
	for (const match of value.matchAll(PARAM_RE)) params.add(match[1]);
	paramsByKey.set(key, params);
}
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

// 2b) AST scan: multi-line JSX text and i18n keys rendered literally.
//
// The regex pass above only sees a single line and deliberately skips literals
// that happen to equal a message key, which is exactly how a missing `t()` used
// to slip through. TypeScript's JSX AST gives the real text nodes (however many
// lines), attributes and expression containers, so we can tell "a key that is
// passed to t()" from "a key that is rendered as-is".
const UI_ATTR_SET = new Set(UI_ATTRS);
const TRANSLATOR_CALLS = new Set([
	't',
	'translateIfKey',
	'localizedServerText',
	'localizeServerMessage',
]);
const isKey = (value: string): boolean => en.has(value) || zh.has(value);

type AstFindings = { warn: string[]; bad: string[] };

const scanJsx = (rel: string, source: string): AstFindings => {
	const warn: string[] = [];
	const bad: string[] = [];
	const scriptKind = rel.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS;
	const sf = ts.createSourceFile(rel, source, ts.ScriptTarget.Latest, true, scriptKind);
	const lineOf = (node: ts.Node): number =>
		sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1;

	const reportText = (node: ts.Node, raw: string) => {
		const value = stripInterpolation(raw.replace(/&[a-z]+;/gi, ' ')).trim();
		if (!/[A-Za-z]/.test(value) || EXEMPT.has(value)) return;
		if (isKey(value)) {
			reportKey(node, value);
			return;
		}
		if (ALLOWED_PATTERNS.some((re) => re.test(value))) return;
		if (CODE_LIKE.test(value)) return;
		if (TS_FRAGMENT.test(value) && value.length < 4) return;
		const words = value.split(/\s+/).filter(isEnglishWord);
		if (words.length === 0) return;
		if (words.length === 1 && !/^[A-Z]/.test(value)) return;
		if (words.length >= 2 && words.every((word) => isUtilityToken(word))) return;
		warn.push(`${rel}:${lineOf(node)} 疑似未翻译的界面文案: ${JSON.stringify(value)}`);
	};

	const reportKey = (node: ts.Node, value: string) => {
		if (!isKey(value)) return;
		const line = lineOf(node);
		bad.push(`${rel}:${line} 直接渲染 i18n key（缺少 t()）: ${JSON.stringify(value)}`);
	};

	// Keys stored as data in object literals, arrays or variable initialisers
	// are only safe when a translating sink consumes them. Files that legitimately
	// do so are listed in `KEY_DATA_ALLOWED`; anywhere else is a probable bare key.
	const reportBareKeyData = (node: ts.Node, value: string) => {
		if (KEY_DATA_ALLOWED.has(rel)) return;
		if (!isKey(value)) return;
		bad.push(
			`${rel}:${lineOf(node)} 对象/数组中直接存放 i18n key（需由 t()/translateIfKey 消费）: ${JSON.stringify(value)}`,
		);
	};

	// Identifiers this file hands to a translator (`t(error)`), so a key parked
	// in state is only flagged when nothing translates it on the way out.
	const translatedIdentifiers = new Set<string>();
	for (const match of source.matchAll(/\bt\(\s*([A-Za-z_$][\w$]*)\s*[,)]/g)) {
		translatedIdentifiers.add(match[1]);
	}

	/** A literal first argument that names an existing key. */
	const literalKey = (node: ts.Node | undefined): string | undefined => {
		if (node === undefined) return undefined;
		if (!ts.isStringLiteral(node) && !ts.isNoSubstitutionTemplateLiteral(node))
			return undefined;
		return isKey(node.text) ? node.text : undefined;
	};

	// `t('key')` must carry every placeholder the message declares; otherwise the
	// raw `{name}` reaches the screen (the wizard "connect to" regression).
	const checkPlaceholders = (node: ts.CallExpression, key: string) => {
		const required = paramsByKey.get(key);
		if (required === undefined || required.size === 0) return;
		const params = node.arguments[1];
		let provided: Set<string> | null;
		if (params === undefined) provided = new Set();
		else if (ts.isObjectLiteralExpression(params)) {
			provided = params.properties.some(ts.isSpreadAssignment)
				? null
				: new Set(
						params.properties.flatMap((prop) => {
							if (ts.isShorthandPropertyAssignment(prop))
								return [prop.name.getText(sf)];
							if (ts.isPropertyAssignment(prop))
								return [prop.name.getText(sf).replace(/^['"]|['"]$/g, '')];
							return [];
						}),
					);
		} else provided = null; // computed params object — cannot verify statically
		if (provided === null) return;
		const missing = [...required].filter((param) => !provided.has(param));
		if (missing.length > 0) {
			bad.push(
				`${rel}:${lineOf(node)} t('${key}') 未传插值参数: ${missing.map((m) => `{${m}}`).join(', ')}`,
			);
		}
	};

	// A key stored into state (`setX('common.foo')`) only works if the state it
	// feeds is translated where it is rendered. Ignoring the object/array
	// allowlist on purpose: this is the sink that leaked a bare key to the UI.
	const checkSetterArgument = (node: ts.CallExpression, callee: string, key: string) => {
		const state = callee.slice(3);
		const identifier = state.charAt(0).toLowerCase() + state.slice(1);
		if (translatedIdentifiers.has(identifier)) return;
		bad.push(
			`${rel}:${lineOf(node)} ${callee}() 存入裸 i18n key 且未在渲染处翻译: ${JSON.stringify(key)}`,
		);
	};

	// Literals inside a JSX expression container. Translator calls are skipped;
	// nested JSX is left to the main walk so text nodes keep their own line.
	const walkExpression = (node: ts.Node | undefined, reportEnglish: boolean) => {
		if (node === undefined) return;
		if (ts.isJsxElement(node) || ts.isJsxSelfClosingElement(node) || ts.isJsxFragment(node)) {
			return;
		}
		if (
			ts.isCallExpression(node) &&
			ts.isIdentifier(node.expression) &&
			TRANSLATOR_CALLS.has(node.expression.text)
		) {
			return;
		}
		if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
			reportKey(node, node.text);
			if (reportEnglish) reportText(node, node.text);
			return;
		}
		// Copy chosen by a ternary/`??`/`||` is still literal UI text.
		const branchLike =
			ts.isConditionalExpression(node) ||
			(ts.isBinaryExpression(node) &&
				(node.operatorToken.kind === ts.SyntaxKind.AmpersandAmpersandToken ||
					node.operatorToken.kind === ts.SyntaxKind.BarBarToken ||
					node.operatorToken.kind === ts.SyntaxKind.QuestionQuestionToken)) ||
			ts.isParenthesizedExpression(node) ||
			ts.isAsExpression(node);
		ts.forEachChild(node, (child) => walkExpression(child, reportEnglish && branchLike));
	};

	const visit = (node: ts.Node) => {
		if (ts.isJsxText(node)) {
			reportText(node, node.getText(sf));
		} else if (ts.isJsxAttribute(node)) {
			const attr = node.name.getText(sf);
			const init = node.initializer;
			if (init !== undefined) {
				if (ts.isStringLiteral(init)) {
					reportKey(init, init.text);
					if (UI_ATTR_SET.has(attr)) reportText(init, init.text);
				} else if (ts.isJsxExpression(init) && init.expression !== undefined) {
					const expr = init.expression;
					if (ts.isStringLiteral(expr) || ts.isNoSubstitutionTemplateLiteral(expr)) {
						reportKey(expr, expr.text);
						if (UI_ATTR_SET.has(attr)) reportText(expr, expr.text);
					} else {
						walkExpression(expr, false);
					}
				}
			}
		} else if (ts.isJsxExpression(node) && node.expression !== undefined) {
			const expr = node.expression;
			if (ts.isStringLiteral(expr) || ts.isNoSubstitutionTemplateLiteral(expr)) {
				reportKey(expr, expr.text);
				reportText(expr, expr.text);
			} else {
				walkExpression(expr, true);
			}
		} else if (ts.isCallExpression(node)) {
			const callee = ts.isIdentifier(node.expression) ? node.expression.text : undefined;
			if (callee === 't') {
				const key = literalKey(node.arguments[0]);
				if (key !== undefined) checkPlaceholders(node, key);
			} else if (callee !== undefined && /^set[A-Z]/.test(callee)) {
				const key = literalKey(node.arguments[0]);
				if (key !== undefined) checkSetterArgument(node, callee, key);
			}
		} else if (ts.isParameter(node)) {
			const init = node.initializer;
			if (
				init !== undefined &&
				(ts.isStringLiteral(init) || ts.isNoSubstitutionTemplateLiteral(init))
			) {
				reportBareKeyData(init, init.text);
			}
		} else if (ts.isVariableDeclaration(node)) {
			const init = node.initializer;
			if (
				init !== undefined &&
				(ts.isStringLiteral(init) || ts.isNoSubstitutionTemplateLiteral(init))
			) {
				reportBareKeyData(init, init.text);
			}
		} else if (ts.isPropertyAssignment(node)) {
			const init = node.initializer;
			if (ts.isStringLiteral(init) || ts.isNoSubstitutionTemplateLiteral(init)) {
				reportBareKeyData(init, init.text);
			}
		} else if (ts.isArrayLiteralExpression(node)) {
			for (const element of node.elements) {
				if (ts.isStringLiteral(element) || ts.isNoSubstitutionTemplateLiteral(element)) {
					reportBareKeyData(element, element.text);
				}
			}
		}
		ts.forEachChild(node, visit);
	};

	visit(sf);
	return { warn, bad };
};

for (const file of files) {
	const rel = relative(ROOT, file);
	try {
		const { warn: w, bad: b } = scanJsx(rel, readFileSync(file, 'utf8'));
		warnings.push(...w);
		errors.push(...b);
	} catch (error) {
		errors.push(`${rel}: JSX AST 解析失败: ${(error as Error).message}`);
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
const uniqueErrors = [...new Set(errors)];
if (uniqueWarnings.length > 0) {
	console.error(`\n✗ 发现 ${uniqueWarnings.length} 处疑似未翻译的界面文案：`);
	for (const warning of uniqueWarnings.slice(0, 200)) console.error(`  - ${warning}`);
}
if (uniqueErrors.length > 0) {
	console.error(`\n✗ 发现 ${uniqueErrors.length} 处 i18n key 问题：`);
	for (const error of uniqueErrors.slice(0, 200)) console.error(`  - ${error}`);
}

if (uniqueErrors.length === 0 && uniqueWarnings.length === 0) {
	console.log(`✓ i18n 检查通过：en/zh-CN 各 ${en.size} 个 key，扫描 ${files.length} 个文件`);
	process.exit(0);
}
process.exit(1);
