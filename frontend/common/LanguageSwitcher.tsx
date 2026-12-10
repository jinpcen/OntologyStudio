// SPDX-FileCopyrightText: Copyright (c) 2024-2026, NVIDIA CORPORATION & AFFILIATES.
// All rights reserved.
// SPDX-License-Identifier: Apache-2.0

'use client';

import { LOCALE_LABELS, SUPPORTED_LOCALES, isLocale } from '@/i18n/config';
import { useI18n } from '@/i18n/useI18n';

/**
 * Language picker. Each option is labelled in its own language (中文 / English)
 * so the choice is readable whichever language is active; selecting one writes
 * the cookie and refreshes the server tree so both RSC and client copy change.
 */
export const LanguageSwitcher = ({ compact = false }: { compact?: boolean }) => {
	const { locale, t, setLocale } = useI18n();

	return (
		<label className="inline-flex items-center gap-2 text-sm text-body">
			<span className={compact ? 'sr-only' : 'text-sm text-body'}>
				{t('common.language')}
			</span>
			<select
				value={locale}
				onChange={(event) => {
					if (isLocale(event.target.value)) setLocale(event.target.value);
				}}
				aria-label={t('common.language')}
				title={t('common.switchLanguage')}
				className="h-8 rounded-md border border-zinc-200 bg-surface-default px-2 text-sm text-body outline-none focus:border-action focus:ring-1 focus:ring-action dark:border-zinc-700 dark:bg-zinc-900"
			>
				{SUPPORTED_LOCALES.map((item) => (
					<option key={item} value={item}>
						{LOCALE_LABELS[item]}
					</option>
				))}
			</select>
		</label>
	);
};
