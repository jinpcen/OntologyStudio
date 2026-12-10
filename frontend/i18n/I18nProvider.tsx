// SPDX-FileCopyrightText: Copyright (c) 2024-2026, NVIDIA CORPORATION & AFFILIATES.
// All rights reserved.
// SPDX-License-Identifier: Apache-2.0

'use client';

import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import {
	DEFAULT_LOCALE,
	LOCALE_COOKIE,
	LOCALE_COOKIE_MAX_AGE,
	LOCALE_STORAGE_KEY,
	type Locale,
} from './config';
import { createTranslator, type TranslateFn } from './translate';

type I18nContextValue = {
	locale: Locale;
	t: TranslateFn;
	setLocale: (locale: Locale) => void;
};

const I18nContext = createContext<I18nContextValue | null>(null);

type I18nProviderProps = {
	locale: Locale;
	children: ReactNode;
};

/**
 * Client-side language context. The initial locale comes from the cookie read
 * by the root layout, so server and client render the same language on the
 * first pass; switching only writes the choice and refreshes the server tree.
 */
export const I18nProvider = ({ locale: initialLocale, children }: I18nProviderProps) => {
	const router = useRouter();
	const [locale, setLocaleState] = useState<Locale>(initialLocale);

	const setLocale = useCallback(
		(next: Locale) => {
			setLocaleState(next);
			document.cookie = `${LOCALE_COOKIE}=${next}; path=/; max-age=${LOCALE_COOKIE_MAX_AGE}; samesite=lax`;
			try {
				window.localStorage.setItem(LOCALE_STORAGE_KEY, next);
			} catch {
				// Storage can be unavailable (private mode); the cookie already carried the choice.
			}
			router.refresh();
		},
		[router],
	);

	const value = useMemo<I18nContextValue>(
		() => ({ locale, t: createTranslator(locale), setLocale }),
		[locale, setLocale],
	);

	return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
};

/** Falls back to the default locale when used outside the provider (e.g. isolated tests). */
export const useI18n = (): I18nContextValue => {
	const context = useContext(I18nContext);
	const fallback = useMemo<I18nContextValue>(
		() => ({
			locale: DEFAULT_LOCALE,
			t: createTranslator(DEFAULT_LOCALE),
			setLocale: () => {},
		}),
		[],
	);
	return context ?? fallback;
};
