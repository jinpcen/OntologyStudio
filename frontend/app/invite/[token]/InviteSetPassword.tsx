// SPDX-FileCopyrightText: Copyright (c) 2024-2026, NVIDIA CORPORATION & AFFILIATES.
// All rights reserved.
// SPDX-License-Identifier: Apache-2.0

'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { invitationsApi } from '@/api/invitations';
import { authApi } from '@/api/auth';
import { Button } from '@/common/Button';
import { Icon, IconName } from '@/common/icons';
import { Size, ButtonTheme } from '@/enums/button';
import { InvitationKind } from '@/enums/invitation';
import { useI18n } from '@/i18n/useI18n';
import { localizedServerText } from '@/i18n/serverMessages';

const inputClass =
	'w-full rounded-md border border-zinc-200 bg-surface-default px-3 py-2 text-sm text-body outline-none transition-colors placeholder:text-secondary focus:border-action focus:ring-2 focus:ring-action/30 dark:border-zinc-700 dark:bg-zinc-900';

const MIN_PASSWORD_LENGTH = 8;
const MAX_PASSWORD_LENGTH = 128;

type InviteSetPasswordProps = {
	token: string;
	email: string;
	kind: InvitationKind;
};

export const InviteSetPassword = ({ token, email, kind }: InviteSetPasswordProps) => {
	const { t } = useI18n();
	const router = useRouter();
	const [password, setPassword] = useState('');
	const [confirm, setConfirm] = useState('');
	const [error, setError] = useState<string | null>(null);
	const [submitting, setSubmitting] = useState(false);
	const [savedWithoutSession, setSavedWithoutSession] = useState(false);

	const handleSubmit = async (event: React.FormEvent) => {
		event.preventDefault();
		if (password !== confirm) {
			setError(t('invite.passwordsDoNotMatch'));
			return;
		}
		if (password.length < MIN_PASSWORD_LENGTH) {
			setError(t('invite.passwordTooShort', { min: MIN_PASSWORD_LENGTH }));
			return;
		}
		if (password.length > MAX_PASSWORD_LENGTH) {
			setError(t('invite.passwordTooLong', { max: MAX_PASSWORD_LENGTH }));
			return;
		}

		setSubmitting(true);
		setError(null);
		const accepted = await invitationsApi.accept(token, password);
		if (accepted.error) {
			setError(
				localizedServerText(t, accepted.message, 'invite.couldNotAcceptTheInvitation'),
			);
			setSubmitting(false);
			return;
		}

		const signedIn = await authApi.signInWithPassword(email, password);
		if (signedIn.error) {
			setSavedWithoutSession(true);
			setSubmitting(false);
			return;
		}

		router.push('/chat');
		router.refresh();
	};

	const sentence =
		kind === InvitationKind.Reset
			? t('invite.setANewPasswordFor', { email })
			: t('invite.setAPasswordFor', { email });
	// The address stays emphasised: split the translated sentence on the address
	// itself instead of concatenating hardcoded fragments around it.
	const emailStart = email === '' ? -1 : sentence.indexOf(email);

	return (
		<div className="flex h-full w-full items-center justify-center bg-surface-default p-6 dark:bg-zinc-950">
			<div className="flex w-full max-w-sm flex-col items-center gap-6">
				<div className="flex items-center gap-2">
					<Icon name={IconName.NvidiaLogo} className="h-6 w-6" />
					<span className="text-xl font-semibold text-heading">
						{t('invite.autoOntology')}
					</span>
				</div>
				{savedWithoutSession ? (
					<div className="flex w-full flex-col gap-4">
						<p className="text-sm text-body">
							{kind === InvitationKind.Reset
								? t('invite.passwordUpdatedSignInToContinue')
								: t('invite.accountCreatedSignInToContinue')}
						</p>
						<Button
							theme={ButtonTheme.Primary}
							size={Size.REGULAR}
							type="button"
							onClick={() => router.push('/login')}
						>
							{t('invite.signIn')}
						</Button>
					</div>
				) : (
					<form
						onSubmit={(event) => void handleSubmit(event)}
						className="flex w-full flex-col gap-4"
					>
						<p className="text-xs text-secondary">
							{emailStart < 0 ? (
								sentence
							) : (
								<>
									{sentence.slice(0, emailStart)}
									<span className="font-semibold text-body">{email}</span>
									{sentence.slice(emailStart + email.length)}
								</>
							)}
						</p>
						<div className="flex flex-col gap-1.5">
							<label
								htmlFor="invite-email"
								className="text-xs font-semibold text-body dark:text-secondary"
							>
								{t('invite.email')}
							</label>
							<input
								id="invite-email"
								type="email"
								readOnly
								value={email}
								className={`${inputClass} cursor-not-allowed bg-zinc-50 dark:bg-zinc-800/60`}
							/>
						</div>
						<div className="flex flex-col gap-1.5">
							<label
								htmlFor="invite-password"
								className="text-xs font-semibold text-body dark:text-secondary"
							>
								{t('invite.password')}
							</label>
							<input
								id="invite-password"
								type="password"
								required
								minLength={MIN_PASSWORD_LENGTH}
								maxLength={MAX_PASSWORD_LENGTH}
								autoComplete="new-password"
								value={password}
								onChange={(event) => setPassword(event.target.value)}
								className={inputClass}
							/>
						</div>
						<div className="flex flex-col gap-1.5">
							<label
								htmlFor="invite-password-confirm"
								className="text-xs font-semibold text-body dark:text-secondary"
							>
								{t('invite.confirmPassword')}
							</label>
							<input
								id="invite-password-confirm"
								type="password"
								required
								minLength={MIN_PASSWORD_LENGTH}
								maxLength={MAX_PASSWORD_LENGTH}
								autoComplete="new-password"
								value={confirm}
								onChange={(event) => setConfirm(event.target.value)}
								className={inputClass}
							/>
						</div>
						{error ? <p className="text-xs text-error-text">{error}</p> : null}
						<Button
							theme={ButtonTheme.Primary}
							size={Size.REGULAR}
							type="submit"
							disabled={submitting}
						>
							{submitting
								? t('invite.saving')
								: kind === InvitationKind.Reset
									? t('invite.savePassword')
									: t('invite.createPassword')}
						</Button>
					</form>
				)}
			</div>
		</div>
	);
};
