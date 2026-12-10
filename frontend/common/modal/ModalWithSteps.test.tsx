// SPDX-FileCopyrightText: Copyright (c) 2024-2026, NVIDIA CORPORATION & AFFILIATES.
// All rights reserved.
// SPDX-License-Identifier: Apache-2.0

import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

// The real modal portals into `document.body`, which server rendering cannot
// do. Only the wrapper needs exercising here, so the portal is stubbed out.
vi.mock('./Modal', () => ({
	Modal: ({ children }: { children: React.ReactNode }) =>
		React.createElement('div', null, children),
}));

// Icons are inline SVG data URIs that server rendering rejects; they carry no
// copy, so they can be dropped from this render.
vi.mock('@/common/icons', () => ({
	Icon: () => null,
	IconName: new Proxy(
		{},
		{
			get: (_target, prop: string) => prop,
		},
	),
}));

import { ModalWithSteps } from './ModalWithSteps';

const BARE_KEY = /\b(?:settings|common|modal|nav|connectionsPage)\.[A-Za-z]/;

/** Rendered as a plain component so children go through the variadic overload. */
const StepWrapper = ModalWithSteps as unknown as React.ComponentType<Record<string, unknown>>;

describe('ModalWithSteps resolves the labels it is handed', () => {
	it('translates step keys and footer action keys instead of rendering them raw', () => {
		const html = renderToStaticMarkup(
			React.createElement(
				StepWrapper,
				{
					open: true,
					onClose: () => {},
					title: '连接',
					steps: ['connectionsPage.selectConnector', 'connectionsPage.connect'],
					activeStep: 0,
					footerActions: [
						{ label: 'connectionsPage.cancel', onClick: () => {}, variant: 'outline' },
						{ label: 'connectionsPage.next', onClick: () => {} },
					],
				},
				React.createElement('div'),
			),
		);

		expect(html).not.toMatch(BARE_KEY);
		expect(html).toContain('选择连接器');
		// `connectionsPage.connect` must exist as a real key, not the bare English
		// word "Connect" that used to be hardcoded in the connection wizard.
		expect(html).toContain('连接');
		expect(html).toContain('取消');
		expect(html).toContain('下一页');
	});

	it('leaves copy that is not a message key untouched', () => {
		const html = renderToStaticMarkup(
			React.createElement(
				StepWrapper,
				{
					open: true,
					onClose: () => {},
					title: '连接',
					steps: ['Snowflake'],
					activeStep: 0,
					footerActions: [{ label: 'Save', onClick: () => {} }],
				},
				React.createElement('div'),
			),
		);

		expect(html).toContain('Snowflake');
		expect(html).toContain('Save');
	});
});
