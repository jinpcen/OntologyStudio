// SPDX-FileCopyrightText: Copyright (c) 2026, NVIDIA CORPORATION & AFFILIATES.
// All rights reserved.
// SPDX-License-Identifier: Apache-2.0

'use client';

import { Suspense, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Button } from '@/common/Button';
import { Icon, IconName } from '@/common/icons';
import { authClient } from '@/auth/auth-client';
import {
	deliverLoopbackCallback,
	followOAuthRedirect,
	isLoopbackCallback,
} from '@/auth/oauth-loopback';
import { OauthStatus } from '@/app/oauth/OauthStatus';
import { ButtonTheme, Size } from '@/enums/button';
import { useI18n } from '@/i18n/useI18n';
import { localizedServerText } from '@/i18n/serverMessages';

const ConsentForm = () => {
	const { t } = useI18n();
	const params = useSearchParams();
	const [submitting, setSubmitting] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const [outcome, setOutcome] = useState<'granted' | 'denied' | null>(null);
	const clientId = params.get('client_id') ?? t('oauth.theMcpClient');
	const scopes = (params.get('scope') ?? '')
		.split(' ')
		.map((scope) => scope.trim())
		.filter(Boolean);

	const submit = async (accept: boolean) => {
		setSubmitting(true);
		setError(null);
		const result = await authClient.oauth2.consent({ accept });
		if (result.data?.redirect && result.data.url) {
			let callback: URL | null = null;
			try {
				callback = new URL(result.data.url, window.location.origin);
			} catch {
				callback = null;
			}
			if (callback && isLoopbackCallback(callback)) {
				await deliverLoopbackCallback(callback.toString());
				setOutcome(accept ? 'granted' : 'denied');
				setSubmitting(false);
				return;
			}
			followOAuthRedirect(result.data.url);
			return;
		}
		setError(
			localizedServerText(t, result.error?.message, 'oauth.couldNotCompleteAuthorization'),
		);
		setSubmitting(false);
	};

	if (outcome === 'granted') {
		return (
			<OauthStatus title={t('oauth.thankYou')}>
				{t('oauth.authenticationSuccessfulYouCanCloseThisPage')}
			</OauthStatus>
		);
	}

	if (outcome === 'denied') {
		return (
			<OauthStatus title={t('oauth.authorizationCancelled')}>
				{t('oauth.youCanCloseThisPageAndReturnToTheApplicationThatStartedSignIn')}
			</OauthStatus>
		);
	}

	return (
		<div className="flex w-full max-w-md flex-col gap-5">
			<div className="space-y-2 text-center">
				<h1 className="text-xl font-semibold text-heading">
					{t('oauth.authorizeMcpAccess')}
				</h1>
				<p className="text-sm text-body dark:text-secondary">
					{t('oauth.isRequestingAccessToAutoOntology', { client: clientId })}
				</p>
			</div>

			{scopes.length ? (
				<div className="rounded-md border border-zinc-200 p-4 dark:border-zinc-700">
					<p className="mb-2 text-xs font-semibold text-body dark:text-secondary">
						{t('oauth.requestedAccess')}
					</p>
					<ul className="space-y-1 text-sm text-heading">
						{scopes.map((scope) => (
							<li key={scope}>{scope}</li>
						))}
					</ul>
				</div>
			) : null}

			{error ? <p className="text-center text-xs text-error-text">{error}</p> : null}

			<div className="flex justify-center gap-3">
				<Button
					theme={ButtonTheme.Minimal}
					size={Size.REGULAR}
					type="button"
					disabled={submitting}
					onClick={() => submit(false)}
				>
					{t('oauth.cancel')}
				</Button>
				<Button
					theme={ButtonTheme.Primary}
					size={Size.REGULAR}
					type="button"
					disabled={submitting}
					onClick={() => submit(true)}
				>
					{submitting ? t('oauth.authorizing') : t('oauth.authorize')}
				</Button>
			</div>
		</div>
	);
};

const ConsentPage = () => {
	const { t } = useI18n();
	return (
		<div className="flex h-full w-full items-center justify-center bg-surface-default p-6 dark:bg-zinc-950">
			<div className="flex flex-col items-center gap-6">
				<div className="flex items-center gap-2">
					<Icon name={IconName.NvidiaLogo} className="h-6 w-6" />
					<span className="text-xl font-semibold text-heading">
						{t('oauth.autoOntology')}
					</span>
				</div>
				<Suspense fallback={null}>
					<ConsentForm />
				</Suspense>
			</div>
		</div>
	);
};

export default ConsentPage;
