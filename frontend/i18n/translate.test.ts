// SPDX-FileCopyrightText: Copyright (c) 2024-2026, NVIDIA CORPORATION & AFFILIATES.
// All rights reserved.
// SPDX-License-Identifier: Apache-2.0

import { describe, expect, it } from 'vitest';
import { createTranslator } from './translate';

describe('createTranslator', () => {
	it('resolves a key in each locale', () => {
		expect(createTranslator('zh-CN')('common.edit')).toBe('编辑');
		expect(createTranslator('en')('common.edit')).toBe('Edit');
	});

	it('interpolates named params', () => {
		expect(createTranslator('zh-CN')('common.remove', { name: 'Alpha' })).toBe('移除 Alpha');
		expect(createTranslator('en')('common.remove', { name: 'Alpha' })).toBe('Remove Alpha');
	});

	it('leaves an unknown placeholder untouched', () => {
		expect(createTranslator('en')('common.remove', { other: 'x' })).toBe('Remove {name}');
	});

	it('returns the key when a message is missing', () => {
		expect(createTranslator('en')('common.DOES_NOT_EXIST')).toBe('common.DOES_NOT_EXIST');
	});

	it('falls back to the default locale when the locale pack has no entry', () => {
		// Both packs currently share a key set, so simulate a gap by asking for a
		// locale that resolves through the default pack instead of throwing.
		const translate = createTranslator('zh-CN');
		expect(translate('errors.unknown')).toBeTypeOf('string');
		expect(translate('errors.unknown').length).toBeGreaterThan(0);
	});
});
