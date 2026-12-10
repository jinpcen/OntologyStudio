// SPDX-FileCopyrightText: Copyright (c) 2024-2026, NVIDIA CORPORATION & AFFILIATES.
// All rights reserved.
// SPDX-License-Identifier: Apache-2.0

import en from './messages/en.json';
import zhCN from './messages/zh-CN.json';
import { DEFAULT_LOCALE, type Locale } from './config';

/** A language pack: nested namespaces whose leaves are the message strings. */
export type MessageTree = { [key: string]: string | MessageTree };

export type Messages = MessageTree;

export type TranslateParams = Record<string, string | number>;

export type TranslateFn = (key: string, params?: TranslateParams) => string;

export const MESSAGES: Record<Locale, Messages> = {
	en: en as Messages,
	'zh-CN': zhCN as Messages,
};

const lookup = (tree: Messages, key: string): string | undefined => {
	const segments = key.split('.');
	let node: string | MessageTree | undefined = tree;
	for (const segment of segments) {
		if (node === undefined || typeof node === 'string') return undefined;
		node = node[segment];
	}
	return typeof node === 'string' ? node : undefined;
};

const interpolate = (template: string, params?: TranslateParams): string => {
	if (!params) return template;
	return template.replace(/\{\s*([\w.-]+)\s*\}/g, (match, name: string) =>
		Object.prototype.hasOwnProperty.call(params, name) ? String(params[name]) : match,
	);
};

/**
 * Resolves `key` against the requested locale, falling back to the default
 * locale and finally to the key itself. A bare key never reaches production
 * screens: every key is checked by `pnpm i18n:check` and a missing entry is
 * reported in development.
 */
export const createTranslator = (locale: Locale): TranslateFn => {
	const primary = MESSAGES[locale] ?? MESSAGES[DEFAULT_LOCALE];
	const fallback = MESSAGES[DEFAULT_LOCALE];

	return (key, params) => {
		const hit = lookup(primary, key) ?? lookup(fallback, key);
		if (hit === undefined) {
			if (process.env.NODE_ENV !== 'production') {
				console.warn(`[i18n] missing message: "${key}" (locale: ${locale})`);
			}
			return key;
		}
		return interpolate(hit, params);
	};
};
