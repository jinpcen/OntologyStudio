// SPDX-FileCopyrightText: Copyright (c) 2024-2026, NVIDIA CORPORATION & AFFILIATES.
// All rights reserved.
// SPDX-License-Identifier: Apache-2.0

import type { Metadata } from 'next';
import { getT } from '@/i18n/server';

export const generateMetadata = async (): Promise<Metadata> => {
	const t = await getT();
	return { title: t('nav.analytics') };
};

export default function AnalyticsLayout({ children }: { children: React.ReactNode }) {
	return children;
}
