// SPDX-FileCopyrightText: Copyright (c) 2024-2026, NVIDIA CORPORATION & AFFILIATES.
// All rights reserved.
// SPDX-License-Identifier: Apache-2.0

'use client';

import { type ReactNode } from 'react';
import { BackPanelLayout } from '@/common/BackPanelLayout';
import { SettingsNav } from '@/components/settings/SettingsNav';
import { useI18n } from '@/i18n/useI18n';

type SettingsPanelLayoutProps = {
	children: ReactNode;
	/** Passed straight to the nav, which drops Connections when it is set. */
	connectionsEnvManaged: boolean;
};

export const SettingsPanelLayout = ({
	children,
	connectionsEnvManaged,
}: SettingsPanelLayoutProps) => {
	const { t } = useI18n();
	return (
		<BackPanelLayout
			panelAriaLabel={t('settings.settingsSections')}
			expandAriaLabel={t('settings.expandSettingsMenu')}
			collapseAriaLabel={t('settings.collapseSettingsMenu')}
			panel={<SettingsNav connectionsEnvManaged={connectionsEnvManaged} />}
		>
			{children}
		</BackPanelLayout>
	);
};
