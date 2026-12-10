// SPDX-FileCopyrightText: Copyright (c) 2024-2026, NVIDIA CORPORATION & AFFILIATES.
// All rights reserved.
// SPDX-License-Identifier: Apache-2.0

import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import { ConnectionConnectStep } from '@/components/connectionsPage/steps/ConnectionConnectStep';
import { ConnectionType } from '@/enums/connection';
import { createTranslator } from './translate';

/** A rendered screen must never show a raw `{param}` placeholder. */
const RAW_PLACEHOLDER = /\{\s*[\w.-]+\s*\}/;

describe('interpolated copy reaches the screen fully substituted', () => {
	const zh = createTranslator('zh-CN');
	const en = createTranslator('en');

	it('connectTo names the connection type instead of leaking {name}', () => {
		const html = renderToStaticMarkup(
			React.createElement(ConnectionConnectStep, {
				connectionType: ConnectionType.POSTGRESQL,
				values: {},
				onFieldChange: () => {},
			}),
		);

		expect(html).not.toMatch(RAW_PLACEHOLDER);
		expect(html).toContain('连接到 PostgreSQL');
	});

	it('invite sentences carry the address and finish in their own language', () => {
		const zhJoin = zh('invite.setAPasswordFor', { email: 'dev@example.com' });
		expect(zhJoin).toContain('dev@example.com');
		expect(zhJoin).not.toMatch(RAW_PLACEHOLDER);
		expect(zhJoin).not.toContain('to finish joining');
		expect(zhJoin).toContain('完成加入');

		const enJoin = en('invite.setAPasswordFor', { email: 'dev@example.com' });
		expect(enJoin).toBe('Set a password for dev@example.com to finish joining.');

		const zhReset = zh('invite.setANewPasswordFor', { email: 'dev@example.com' });
		expect(zhReset).not.toMatch(RAW_PLACEHOLDER);
		// Ends in the Chinese full stop, not the previously hardcoded ASCII ".".
		expect(zhReset.endsWith('。')).toBe(true);
	});

	it('error copy stored as a key is translated where it renders', () => {
		expect(zh('common.noSuggestionAvailable')).not.toMatch(/^common\./);
		expect(zh('common.failedToGenerateASuggestion')).not.toMatch(/^common\./);
		expect(zh('connectionsPage.connectionSuccessful')).not.toMatch(/^connectionsPage\./);
	});
});
