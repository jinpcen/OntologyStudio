// SPDX-FileCopyrightText: Copyright (c) 2024-2026, NVIDIA CORPORATION & AFFILIATES.
// All rights reserved.
// SPDX-License-Identifier: Apache-2.0

/**
 * Core locale configuration shared by the server helpers, the client provider
 * and the build-time i18n guard script.
 */

export const DEFAULT_LOCALE = 'zh-CN' as const;

export const EN_LOCALE = 'en' as const;

export const SUPPORTED_LOCALES = [DEFAULT_LOCALE, EN_LOCALE] as const;

export type Locale = (typeof SUPPORTED_LOCALES)[number];

/** Cookie name read on the server and written by the language switcher. */
export const LOCALE_COOKIE = 'NEXT_LOCALE';

/** `localStorage` key mirroring the cookie, for client-side reads that cannot await the server. */
export const LOCALE_STORAGE_KEY = 'auto-ontology-locale';

/** Cookie lifetime for the persisted language choice (one year). */
export const LOCALE_COOKIE_MAX_AGE = 60 * 60 * 24 * 365;

export const isLocale = (value: unknown): value is Locale =>
	typeof value === 'string' && (SUPPORTED_LOCALES as readonly string[]).includes(value);

/** Human-readable names shown by the language switcher; each label stays in its own language. */
export const LOCALE_LABELS: Record<Locale, string> = {
	'zh-CN': '中文',
	en: 'English',
};
