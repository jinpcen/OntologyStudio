// SPDX-FileCopyrightText: Copyright (c) 2024-2026, NVIDIA CORPORATION & AFFILIATES.
// All rights reserved.
// SPDX-License-Identifier: Apache-2.0

import dayjs from 'dayjs';
import 'dayjs/locale/zh-cn';

// Chinese screens read dates as `YYYY-MM-DD`; legacy `MMM DD YYYY`-style patterns
// passed by existing callers are normalised so every surface stays numeric.
dayjs.locale('zh-cn');

const FORMAT_ALIASES: Record<string, string> = {
	'MMM DD YYYY': 'YYYY-MM-DD',
	'MMM DD, YYYY': 'YYYY-MM-DD',
	'DD MMM, YYYY': 'YYYY-MM-DD',
	'MMM DD YYYY HH:mm': 'YYYY-MM-DD HH:mm',
};

export const normalizeDateFormat = (format: string): string => FORMAT_ALIASES[format] ?? format;

export type DateInput = string | number | Date;

export const formatDate = (value: DateInput, format = 'YYYY-MM-DD'): string =>
	dayjs(value).format(normalizeDateFormat(format));
