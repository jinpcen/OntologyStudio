// SPDX-FileCopyrightText: Copyright (c) 2024-2026, NVIDIA CORPORATION & AFFILIATES.
// All rights reserved.
// SPDX-License-Identifier: Apache-2.0

import { describe, expect, it } from 'vitest';
import { createTranslator } from './translate';
import { localizedServerText, localizeServerMessage } from './serverMessages';

const zh = createTranslator('zh-CN');
const en = createTranslator('en');

describe('localizeServerMessage', () => {
	it('maps a known backend message to a localised sentence and keeps the original', () => {
		const result = localizeServerMessage(zh, 'Unauthorized request');
		expect(result.message).toBe('未登录或登录已过期，请重新登录。');
		expect(result.original).toBe('Unauthorized request');
	});

	it('matches every known pattern case-insensitively', () => {
		expect(localizedServerText(zh, 'resource NOT FOUND')).toBe('未找到请求的内容。');
		expect(localizedServerText(en, 'request timed out')).toBe(en('errors.timeout'));
		expect(localizedServerText(en, 'rate limit exceeded')).toBe(en('errors.rateLimited'));
	});

	it('uses the fallback key for an unrecognised message', () => {
		expect(localizedServerText(zh, 'some odd upstream payload')).toBe(zh('errors.unknown'));
	});

	it('uses the supplied fallback key when the backend sends nothing', () => {
		expect(localizedServerText(zh, undefined, 'termsPage.failedToUpdateTerm')).toBe(
			zh('termsPage.failedToUpdateTerm'),
		);
		expect(localizedServerText(zh, '   ', 'termsPage.failedToUpdateTerm')).toBe(
			zh('termsPage.failedToUpdateTerm'),
		);
	});

	it('omits the original when the backend sent no text', () => {
		const result = localizeServerMessage(zh, '');
		expect(result.original).toBeUndefined();
	});
});
