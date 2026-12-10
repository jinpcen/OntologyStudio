// SPDX-FileCopyrightText: Copyright (c) 2024-2026, NVIDIA CORPORATION & AFFILIATES.
// All rights reserved.
// SPDX-License-Identifier: Apache-2.0

import type { TranslateFn } from './translate';

/**
 * Backend responses are English and are part of the API contract, so they are
 * not translated at the source. Known messages are mapped to a localised
 * message here; anything unrecognised falls back to a Chinese sentence while
 * the raw text stays available for the technical details disclosure.
 */
const KNOWN_SERVER_MESSAGES: { pattern: RegExp; key: string }[] = [
	{ pattern: /unauthori[sz]ed/i, key: 'errors.unauthorized' },
	{ pattern: /forbidden|not allowed|permission/i, key: 'errors.forbidden' },
	{ pattern: /not found/i, key: 'errors.notFound' },
	{ pattern: /already exists|duplicate|unique constraint/i, key: 'errors.alreadyExists' },
	{ pattern: /invalid (credentials|password|token)/i, key: 'errors.invalidCredentials' },
	{ pattern: /timed? ?out|timeout/i, key: 'errors.timeout' },
	{ pattern: /connection (failed|refused|error)/i, key: 'errors.connectionFailed' },
	{ pattern: /network|fetch failed|ECONNREFUSED/i, key: 'errors.network' },
	{ pattern: /validation|required|must be/i, key: 'errors.validation' },
	{ pattern: /rate limit/i, key: 'errors.rateLimited' },
];

export type LocalizedServerMessage = {
	/** Text safe to show on screen: Chinese for zh-CN, mapped English otherwise. */
	message: string;
	/** Raw backend text, kept for the expandable technical details. */
	original?: string;
};

/**
 * @param raw      message returned by the API (may be undefined)
 * @param fallbackKey message key used when the API returned no text at all
 */
export const localizeServerMessage = (
	t: TranslateFn,
	raw: string | undefined | null,
	fallbackKey = 'errors.unknown',
): LocalizedServerMessage => {
	const original = raw?.trim() || undefined;
	if (!original) return { message: t(fallbackKey) };

	const known = KNOWN_SERVER_MESSAGES.find(({ pattern }) => pattern.test(original));
	if (known) return { message: t(known.key), original };
	return { message: t(fallbackKey), original };
};

/** Convenience for callers that only render a single line. */
export const localizedServerText = (
	t: TranslateFn,
	raw: string | undefined | null,
	fallbackKey = 'errors.unknown',
): string => localizeServerMessage(t, raw, fallbackKey).message;
