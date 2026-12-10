// SPDX-FileCopyrightText: Copyright (c) 2024-2026, NVIDIA CORPORATION & AFFILIATES.
// All rights reserved.
// SPDX-License-Identifier: Apache-2.0

'use client';

import { useState } from 'react';
import { Button } from '@/common/Button';
import { Modal } from '@/common/modal';
import { Role } from '@/enums/auth';
import { Size, ButtonTheme } from '@/enums/button';
import type { UpdateUserInput, User } from '@/types/auth';
import { useI18n } from '@/i18n/useI18n';

const inputClass =
	'w-full rounded-lg border border-zinc-200 bg-surface-default px-3 py-2 text-sm text-heading outline-none focus:border-action focus:ring-1 focus:ring-action disabled:cursor-not-allowed disabled:bg-zinc-100 disabled:text-secondary dark:border-zinc-700 dark:bg-zinc-900 dark:disabled:bg-zinc-800';

type EditUserModalProps = {
	user: User;
	roleLockedReason: string | null;
	submitting: boolean;
	error: string | null;
	onClose: () => void;
	onEdit: (input: UpdateUserInput) => void;
};

export const EditUserModal = ({
	user,
	roleLockedReason,
	submitting,
	error,
	onClose,
	onEdit,
}: EditUserModalProps) => {
	const { t } = useI18n();
	const [name, setName] = useState(user.name);
	const [role, setRole] = useState<Role>(user.role);

	return (
		<Modal open onClose={onClose} className="w-full max-w-md">
			<form
				className="space-y-4 p-5"
				onSubmit={(event) => {
					event.preventDefault();
					onEdit({ name: name.trim(), role });
				}}
			>
				<h2 className="text-sm font-semibold text-heading">{t('settings.editUser')}</h2>
				<p className="text-xs text-secondary">{user.email}</p>

				<label className="block space-y-1.5" htmlFor="edit-user-name">
					<span className="text-xs font-semibold text-body">{t('settings.name')}</span>
					<input
						id="edit-user-name"
						className={inputClass}
						type="text"
						required
						autoComplete="off"
						value={name}
						onChange={(event) => setName(event.target.value)}
					/>
				</label>

				<label className="block space-y-1.5" htmlFor="edit-user-role">
					<span className="text-xs font-semibold text-body">{t('settings.role')}</span>
					<select
						id="edit-user-role"
						className={inputClass}
						value={role}
						disabled={roleLockedReason !== null}
						onChange={(event) =>
							setRole(event.target.value === Role.Admin ? Role.Admin : Role.Viewer)
						}
					>
						<option value={Role.Viewer}>{t('settings.viewer')}</option>
						<option value={Role.Admin}>{t('settings.admin')}</option>
					</select>
				</label>

				{roleLockedReason ? (
					<p className="text-xs text-secondary">{roleLockedReason}</p>
				) : null}
				{error ? <p className="text-xs text-error-text">{error}</p> : null}

				<div className="flex justify-end gap-2">
					<Button
						theme={ButtonTheme.Secondary}
						size={Size.SMALL}
						type="button"
						disabled={submitting}
						onClick={onClose}
					>
						{t('settings.cancel')}
					</Button>
					<Button
						theme={ButtonTheme.Primary}
						size={Size.SMALL}
						type="submit"
						disabled={submitting || !name.trim()}
					>
						{submitting ? t('settings.saving') : t('settings.save')}
					</Button>
				</div>
			</form>
		</Modal>
	);
};
