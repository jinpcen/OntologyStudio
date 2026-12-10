// SPDX-FileCopyrightText: Copyright (c) 2024-2026, NVIDIA CORPORATION & AFFILIATES.
// All rights reserved.
// SPDX-License-Identifier: Apache-2.0

import type { Metadata } from 'next';
import { requireUser } from '@/auth/auth-guards';
import { getT } from '@/i18n/server';

export const generateMetadata = async (): Promise<Metadata> => {
	const t = await getT();
	return { title: t('nav.discovery') };
};

export default async function DiscoveryLayout({ children }: { children: React.ReactNode }) {
	await requireUser();
	return children;
}
