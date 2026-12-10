// SPDX-FileCopyrightText: Copyright (c) 2024-2026, NVIDIA CORPORATION & AFFILIATES.
// All rights reserved.
// SPDX-License-Identifier: Apache-2.0

import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import { EmptyState } from '@/common/EmptyState/EmptyState';
import { Table } from '@/common/Table';
import { EmptyStateVariant } from '@/enums/emptyState';
import { createTranslator } from './translate';
import { isMessageKey, translateIfKey } from './translate';

/** A rendered screen must never show a bare `settings.` / `common.` key. */
const BARE_KEY = /\b(?:settings|common|modal|nav|dataPage)\.[A-Za-z]/;

describe('shared display components translate bare keys', () => {
	it('renders Table headers and cell strings instead of the raw key', () => {
		const html = renderToStaticMarkup(
			React.createElement(Table as unknown as React.ComponentType<Record<string, unknown>>, {
				columns: [
					{ key: 'user', header: 'settings.user', cell: () => 'x' },
					{ key: 'role', header: 'settings.role', cell: () => 'settings.admin' },
				],
				rows: [{ id: '1' }],
				rowKey: (row: { id: string }) => row.id,
			}),
		);

		expect(html).not.toMatch(BARE_KEY);
		expect(html).toContain('用户');
		expect(html).toContain('管理员');
	});

	it('renders EmptyState title, description and action label instead of raw keys', () => {
		const html = renderToStaticMarkup(
			React.createElement(EmptyState, {
				variant: EmptyStateVariant.Dashed,
				title: 'settings.noRulesCreatedYet',
				description: 'settings.noRulesMatchYourSearch',
				action: { label: 'settings.goToDiscovery', onClick: () => {} },
			}),
		);

		expect(html).not.toMatch(BARE_KEY);
		expect(html).toContain('尚未创建规则');
		expect(html).toContain('前往发现');
	});
});

describe('translateIfKey', () => {
	const t = createTranslator('zh-CN');

	it('translates a known message key', () => {
		expect(translateIfKey(t, 'settings.user')).toBe('用户');
	});

	it('leaves ordinary copy untouched', () => {
		expect(translateIfKey(t, 'Snowflake')).toBe('Snowflake');
		expect(translateIfKey(t, 'settings.notARealKey')).toBe('settings.notARealKey');
	});

	it('recognises only keys that both packs define', () => {
		expect(isMessageKey('common.save')).toBe(true);
		expect(isMessageKey('common.notARealKey')).toBe(false);
	});
});
