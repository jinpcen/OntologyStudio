// SPDX-FileCopyrightText: Copyright (c) 2024-2026, NVIDIA CORPORATION & AFFILIATES.
// All rights reserved.
// SPDX-License-Identifier: Apache-2.0

import { cookies } from 'next/headers';
import { DEFAULT_LOCALE, LOCALE_COOKIE, isLocale, type Locale } from './config';
import { MESSAGES, createTranslator, type MessageTree, type TranslateFn } from './translate';

/** Locale for the current request, read from the `NEXT_LOCALE` cookie (defaults to zh-CN). */
export const getLocale = async (): Promise<Locale> => {
	const store = await cookies();
	const value = store.get(LOCALE_COOKIE)?.value;
	return isLocale(value) ? value : DEFAULT_LOCALE;
};

/** Language pack for a locale, for Server Components that render messages directly. */
export const getMessages = (locale: Locale): MessageTree =>
	MESSAGES[locale] ?? MESSAGES[DEFAULT_LOCALE];

/** Translator bound to the request locale, for Server Components. */
export const getT = async (): Promise<TranslateFn> => createTranslator(await getLocale());

/** Convenience for the common case: the request locale and its translator together. */
export const getI18n = async (): Promise<{ locale: Locale; t: TranslateFn }> => {
	const locale = await getLocale();
	return { locale, t: createTranslator(locale) };
};
