// SPDX-FileCopyrightText: Copyright (c) 2024-2026, NVIDIA CORPORATION & AFFILIATES.
// All rights reserved.
// SPDX-License-Identifier: Apache-2.0

import { entitySidePanel } from '@/common/SidePanel';
import type { SinglePageFormat } from '@/common/SinglePageView';
import { IconName } from '@/common/icons';
import { catalogNodeInfo } from '@/components/dataPage/catalog-node-utils';
import { getTableType } from '@/components/dataPage/get-table-type';
import {
	ComposerColumnType,
	ComposerSectionKind,
	DataModels,
	TreeFocusState,
} from '@/enums/datasources';
import type { Column, Database, Schema, Table } from '@/types/datasources';
import type { ComposerCertification, ComposerSection } from '@/types/composer-section';
import type { TagChip } from '@/types/tags';
import { isCatalogBranchLoadedForFocus } from '@/lib/data/catalog-branch-loaded';
import { fieldStatus } from '@/lib/certification';
import { entityOwnerSection } from '@/lib/owners';
import { entityTagsSection } from '@/lib/tags';
import { OwnerPermission, type Owner } from '@/types/owners';
import type { TableType } from '@/enums/datasources';
import type { TranslateFn } from '@/i18n/translate';
import { sampleValuesEditable, sampleValuesReadOnlyHint } from '@/lib/column-types';

const TABLE_TYPE_LABEL: Record<TableType, string> = {
	'base table': 'treeFocus.typeBaseTable',
	view: 'treeFocus.typeView',
	'materialized view': 'treeFocus.typeMaterializedView',
};

export type TreeResolved =
	| { type: TreeFocusState.NONE }
	| { type: TreeFocusState.LOADING }
	| { type: DataModels.DB; database: Database }
	| { type: DataModels.SCHEMA; database: Database; schema: Schema }
	| { type: DataModels.TABLE; database: Database; schema: Schema; table: Table }
	| {
			type: DataModels.COLUMN;
			database: Database;
			schema: Schema;
			table: Table;
			column: Column;
	  };

function splitFocusSegments(focusId: string): string[] {
	return focusId.split('|').filter((segment) => segment.length > 0);
}

function resolvePendingColumnFocus(focusId: string, databases: Database[]): TreeResolved {
	const segments = splitFocusSegments(focusId);
	if (segments.length !== 4) return { type: TreeFocusState.NONE };
	const databaseId = segments[0];
	if (!databaseId || !databases.some((database) => database.id === databaseId))
		return { type: TreeFocusState.NONE };
	if (isCatalogBranchLoadedForFocus(databases, focusId)) return { type: TreeFocusState.NONE };
	return { type: TreeFocusState.LOADING };
}

export function resolveTreeNode(focusId: string | null, databases: Database[]): TreeResolved {
	if (!focusId) return { type: TreeFocusState.NONE };
	const segments = splitFocusSegments(focusId);
	if (segments.length === 0) return { type: TreeFocusState.NONE };

	for (const database of databases) {
		if (segments[0] !== database.id) continue;
		if (segments.length === 1) return { type: DataModels.DB, database };

		for (const schema of database.schemas) {
			if (segments[1] !== schema.id) continue;
			if (segments.length === 2) return { type: DataModels.SCHEMA, database, schema };

			for (const table of schema.tables) {
				if (segments[2] !== table.id) continue;
				if (segments.length === 3)
					return { type: DataModels.TABLE, database, schema, table };

				for (const column of table.columns) {
					if (segments.length === 4 && segments[3] === column.id) {
						return { type: DataModels.COLUMN, database, schema, table, column };
					}
				}
			}
		}
	}

	if (segments.length === 4 && databases.some((database) => database.id === segments[0])) {
		return resolvePendingColumnFocus(focusId, databases);
	}

	return { type: TreeFocusState.NONE };
}

function baseCardsForEntity(
	t: TranslateFn,
	description: string,
	items: { label: string; value: string; icon?: IconName }[],
	certification?: ComposerCertification,
): ComposerSection[] {
	return [
		{
			type: ComposerSectionKind.TEXT_CARD,
			id: 'description',
			title: t('treeFocus.description'),
			body: description,
			editable: true,
			certification,
		},
		{
			type: ComposerSectionKind.INFO_GRID,
			id: 'information',
			title: t('treeFocus.information'),
			items,
		},
	];
}

/**
 * The page for whichever catalog node *focusId* names, built from the tree the
 * caller already holds.
 *
 * *tagOptions* is every tag that exists, which the picker on a table's or a
 * column's page offers; the other kinds carry no tags, so an empty list is the
 * right answer for a caller that knows the focus is one of those.
 */
export function buildTreeFocusPageFormat(
	t: TranslateFn,
	focusId: string | null,
	databases: Database[],
	tagOptions: TagChip[] = [],
	owners: Owner[] = [],
): SinglePageFormat {
	const resolvedFocus = resolveTreeNode(focusId, databases);

	if (resolvedFocus.type === TreeFocusState.LOADING) {
		const sections: ComposerSection[] = [
			{
				type: ComposerSectionKind.LOADING_PANEL,
				id: 'tree-focus-loading',
				message: t('treeFocus.loadingCatalogDetails'),
			},
		];
		return {
			sections,
			header: { header: { title: t('treeFocus.loading') } },
		};
	}

	if (resolvedFocus.type === TreeFocusState.NONE) {
		const sections: ComposerSection[] = [
			{
				type: ComposerSectionKind.TEXT_CARD,
				id: 'catalog-intro',
				title: t('treeFocus.catalog'),
				body:
					databases.length === 0
						? t('treeFocus.noDatabasesAvailable')
						: t('treeFocus.chooseADatabase'),
			},
		];
		if (databases.length > 0) {
			sections.push({
				type: ComposerSectionKind.DATA_TABLE,
				id: 'all-databases',
				title: t('treeFocus.databasesCount', { count: databases.length }),
				rowIdKey: 'id',
				columns: [
					{ key: 'name', label: t('dataPage.name') },
					{ key: 'schemas', label: t('treeFocus.schemas') },
				],
				rows: databases.map((database) => ({
					id: database.id,
					name: database.name,
					schemas: String(database.num_of_schemas),
				})),
			});
		}
		return {
			sections,
			header: { header: { title: t('dataPage.allData'), icon: IconName.Database } },
		};
	}

	const sections: ComposerSection[] = [];

	switch (resolvedFocus.type) {
		case DataModels.DB: {
			const { database } = resolvedFocus;
			sections.push(
				...baseCardsForEntity(t, database.description ?? '', [
					{ label: t('treeFocus.schemas'), value: String(database.schemas.length) },
				]),
			);
			sections.push({
				type: ComposerSectionKind.DATA_TABLE,
				id: 'child-schemas',
				title: t('treeFocus.schemasCount', { count: database.schemas.length }),
				rowIdKey: 'id',
				columns: [
					{ key: 'name', label: t('dataPage.name') },
					{ key: 'tables', label: t('dataPage.tables') },
				],
				rows: database.schemas.map((schema) => ({
					id: schema.id,
					name: schema.schema_name,
					tables: String(schema.tables_count),
				})),
			});
			return {
				sections,
				header: {
					header: {
						title: database.name,
						icon: catalogNodeInfo[DataModels.DB].icon,
						entityId: database.id,
					},
				},
			};
		}
		case DataModels.SCHEMA: {
			const { database, schema } = resolvedFocus;
			sections.push(
				...baseCardsForEntity(t, schema.description ?? '', [
					{ label: t('dataPage.schema'), value: schema.schema_name },
					{ label: t('dataPage.database'), value: database.name },
					{ label: t('dataPage.tables'), value: String(schema.tables_count) },
				]),
			);
			sections.push({
				type: ComposerSectionKind.DATA_TABLE,
				id: 'child-tables',
				title: t('treeFocus.tablesCount', { count: schema.tables.length }),
				rowIdKey: 'id',
				columns: [
					{ key: 'name', label: t('dataPage.name') },
					{ key: 'columns', label: t('dataPage.columns') },
					{
						key: 'certification',
						label: t('dataPage.certification'),
						type: ComposerColumnType.CERTIFICATION,
						align: 'center',
					},
				],
				rows: schema.tables.map((table) => ({
					id: table.id,
					name: table.name,
					columns: String(table.columns_count),
					certification: fieldStatus(table.description_certified === true),
					owner_id: table.owner_id ?? '',
				})),
			});
			return {
				sections,
				header: {
					header: {
						title: schema.schema_name,
						icon: catalogNodeInfo[DataModels.SCHEMA].icon,
						entityId: schema.id,
					},
				},
			};
		}
		case DataModels.TABLE: {
			const { table } = resolvedFocus;
			const tableType = getTableType(table.table_type);
			const tableInfo = catalogNodeInfo[tableType];
			const tableTypeLabel = t(TABLE_TYPE_LABEL[tableType] ?? 'dataPage.type');
			sections.push(
				...baseCardsForEntity(
					t,
					table.description ?? '',
					[
						{ label: t('dataPage.type'), value: tableTypeLabel, icon: tableInfo.icon },
						{
							label: t('dataPage.schema'),
							value: table.schema_name,
							icon: IconName.Schema,
						},
						{
							label: t('dataPage.database'),
							value: table.database_name,
							icon: IconName.Database,
						},
						{
							label: t('dataPage.columns'),
							value: String(table.columns_count),
							icon: IconName.Column,
						},
					],
					{
						certified: table.description_certified === true,
						entity: { label: t('dataPage.table'), icon: IconName.Table },
					},
				),
			);
			sections.push({
				type: ComposerSectionKind.DATA_TABLE,
				id: 'child-columns',
				title: t('treeFocus.columnsCount', { count: table.columns.length }),
				rowIdKey: 'id',
				columns: [
					{
						key: 'data_type',
						label: t('dataPage.type'),
						type: ComposerColumnType.DATA_TYPE,
						align: 'center',
					},
					{ key: 'name', label: t('dataPage.name') },
					{
						key: 'certification',
						label: t('dataPage.certification'),
						type: ComposerColumnType.CERTIFICATION,
						align: 'center',
					},
					{ key: 'tags', label: t('dataPage.tags'), type: ComposerColumnType.TAGS },
				],
				rows: table.columns.map((column) => ({
					id: column.id,
					name: column.column_name,
					data_type: column.data_type?.trim() ? column.data_type : '—',
					certification: fieldStatus(column.description_certified === true),
					tags: (column.tags ?? []).map((tag) => tag.name),
				})),
			});
			return {
				sections,
				header: {
					header: {
						title: table.name,
						icon: tableInfo.icon,
						entityId: table.id,
						status: fieldStatus(table.description_certified === true),
					},
				},
				rightPanel: entitySidePanel({
					owner: entityOwnerSection(
						table.owner_id,
						owners,
						OwnerPermission.catalog,
						undefined,
						t('treeFocus.tableOwner'),
					),
					tags: entityTagsSection(table.tags, tagOptions),
				}),
			};
		}
		case DataModels.COLUMN: {
			const { column, table } = resolvedFocus;
			const samplesEditable = sampleValuesEditable(column.data_type);
			sections.push(
				{
					type: ComposerSectionKind.TEXT_CARD,
					id: 'description',
					title: t('treeFocus.description'),
					body: column.description ?? '',
					editable: true,
					certification: {
						certified: column.description_certified === true,
						entity: { label: t('treeFocus.column'), icon: IconName.Column },
					},
				},
				{
					type: ComposerSectionKind.TAG_LIST,
					id: 'sample_values',
					title: t('treeFocus.sampleValues'),
					values: Array.isArray(column.sample_values) ? column.sample_values : [],
					editable: samplesEditable,
					hint: samplesEditable ? undefined : sampleValuesReadOnlyHint(column.data_type),
				},
				{
					type: ComposerSectionKind.INFO_GRID,
					id: 'information',
					title: t('treeFocus.information'),
					items: [
						{
							label: t('treeFocus.column'),
							value: column.column_name,
							icon: IconName.Column,
						},
						{
							label: t('treeFocus.dataType'),
							value: column.data_type?.trim() ? column.data_type : '—',
							icon: IconName.Info,
						},
						{
							label: t('dataPage.table'),
							value: column.table_name,
							icon: IconName.Table,
						},
						{
							label: t('treeFocus.position'),
							value: String(column.ordinal_position),
							icon: IconName.Description,
						},
					],
				},
			);
			return {
				sections,
				header: {
					header: {
						title: column.column_name,
						icon: catalogNodeInfo[DataModels.COLUMN].icon,
						entityId: column.id,
						status: fieldStatus(column.description_certified === true),
					},
				},
				rightPanel: entitySidePanel({
					owner: entityOwnerSection(
						table.owner_id,
						owners,
						OwnerPermission.catalog,
						false,
						t('treeFocus.tableOwner'),
					),
					tags: entityTagsSection(column.tags, tagOptions),
				}),
			};
		}
	}
}
