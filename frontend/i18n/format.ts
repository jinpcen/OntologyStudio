// SPDX-FileCopyrightText: Copyright (c) 2024-2026, NVIDIA CORPORATION & AFFILIATES.
// All rights reserved.
// SPDX-License-Identifier: Apache-2.0

import dayjs from 'dayjs';
import 'dayjs/locale/zh-cn';
import relativeTime from 'dayjs/plugin/relativeTime';
import type { DateInput } from '@/common/date';
import type { Locale } from './config';

dayjs.extend(relativeTime);

/** dayjs locale identifiers for each supported UI language. */
const DAYJS_LOCALES: Record<Locale, string> = {
	en: 'en',
	'zh-CN': 'zh-cn',
};

/** Chinese screens use the numeric `YYYY-MM-DD` convention; English keeps the same ISO shape. */
export const formatDate = (value: DateInput, locale: Locale, pattern = 'YYYY-MM-DD'): string =>
	dayjs(value).locale(DAYJS_LOCALES[locale]).format(pattern);

export const formatDateTime = (value: DateInput, locale: Locale): string =>
	formatDate(value, locale, 'YYYY-MM-DD HH:mm');

export const formatNumber = (
	value: number,
	locale: Locale,
	options?: Intl.NumberFormatOptions,
): string => new Intl.NumberFormat(locale, options).format(value);

export const formatPercent = (value: number, locale: Locale, fractionDigits = 0): string =>
	new Intl.NumberFormat(locale, {
		style: 'percent',
		minimumFractionDigits: fractionDigits,
		maximumFractionDigits: fractionDigits,
	}).format(value);

/** e.g. 中文「3 分钟前」/ English "3 minutes ago". */
export const formatRelativeTime = (value: DateInput, locale: Locale): string =>
	dayjs(value).locale(DAYJS_LOCALES[locale]).fromNow();
