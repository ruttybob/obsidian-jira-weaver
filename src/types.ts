import type { JiraClientError } from "./jiraClient";

/**
 * Jira Weaver - shared type definitions.
 *
 * v0.1.0 MVP defines the minimum types needed for connection settings
 * and the manual sync command. v0.2.0 introduces the FieldMapping
 * system; later versions extend with i18n (v0.3.0), memo protection
 * options (v0.4.0) and trigger options (v0.4.0).
 */

export type SupportedLocale = "en" | "ko" | "ja" | "zh";
export type LanguageSetting = "auto" | SupportedLocale;
export type AuthMode = "bearer" | "basic";

export const SUPPORTED_LOCALES: SupportedLocale[] = ["en", "ko", "ja", "zh"];

/* -------------------------------------------------------------------------- */
/*  Field Mapping (PRD §3.7)                                                   */
/* -------------------------------------------------------------------------- */

export type FieldValueType =
	| "text"
	| "number"
	| "date"
	| "datetime"
	| "boolean"
	| "array"
	| "user"
	| "user_array";

export interface FieldMapping {
	jiraFieldId: string; // "summary", "customfield_10016"
	jiraFieldName: string; // human-readable label from /rest/api/2/field
	obsidianKey: string; // YAML key written into Frontmatter
	valueType: FieldValueType;
	isWikiLink: boolean;
	jsonPath: string | null; // null → auto-extract per valueType
	isEnabled: boolean;
	order: number;
	/**
	 * Set when the field was discovered from /field at some point but is
	 * no longer returned by Jira. Surfaced as a warning badge in the
	 * mapping panel; mapping itself is preserved (PRD §3.7.6).
	 */
	missing?: boolean;
}

export type NoMarkerBehavior = "overwrite" | "skip" | "append";
export type NullFieldBehavior = "omit" | "explicit";
export type SyncTrigger = "manual" | "onStartup" | "interval";

/* -------------------------------------------------------------------------- */
/*  JQL Profiles (PRD §v0.5.0)                                                */
/* -------------------------------------------------------------------------- */

export interface JqlProfile {
	id: string;
	name: string;
	jqlQuery: string;
	targetFolder: string;
	maxResults: number;
	enabled: boolean;
}

/* -------------------------------------------------------------------------- */
/*  Sync Log (PRD §v0.5.0)                                                    */
/* -------------------------------------------------------------------------- */

export interface SyncLogEntry {
	id: string;
	timestamp: string; // ISO string
	profileName: string;
	result: SyncResult;
	durationMs: number;
	mode: string; // RunMode
}

/* -------------------------------------------------------------------------- */
/*  Plugin settings                                                            */
/* -------------------------------------------------------------------------- */

export interface JiraPluginSettings {
	// Connection
	jiraDomain: string;
	personalAccessToken: string;

	// Auth (v0.5.0) — bearer for Server/DC, basic for Cloud
	authMode: AuthMode;
	jiraEmail: string; // used when authMode === "basic"

	// Sync (single-profile legacy — kept for migration)
	targetFolder: string;
	jqlQuery: string;
	maxResults: number;

	// JQL Profiles (v0.5.0) — replaces single-profile fields in UI
	jqlProfiles: JqlProfile[];

	// Field mapping (v0.2.0)
	fieldMappings: FieldMapping[];
	nullFieldBehavior: NullFieldBehavior;

	// i18n (v0.3.0) — "auto" defers to Obsidian app language detection.
	language: LanguageSetting;

	// Triggers + memo protection (v0.4.0)
	syncTrigger: SyncTrigger;
	syncInterval: number; // minutes, used when syncTrigger === "interval"
	noMarkerBehavior: NoMarkerBehavior;

	// Timezone (v0.5.3) — "local" uses system timezone; IANA string overrides
	dateTimezone: string;

	// Cached field catalog from /rest/api/2/field. Populated by the
	// "Reload Field List" command; consumed by the mapping panel to
	// list "Available Fields".
	fieldCatalog: FieldCatalogEntry[];
	fieldCatalogFetchedAt: string | null; // ISO string
}

export interface FieldCatalogEntry {
	id: string;
	name: string;
	custom: boolean;
	schema?: { type?: string; items?: string };
}

/* -------------------------------------------------------------------------- */
/*  Default mappings (PRD §3.7.4)                                              */
/* -------------------------------------------------------------------------- */

/**
 * Default field mappings shipped with the plugin. Order is preserved
 * in the UI and in the rendered Frontmatter. Description is special-
 * cased and rendered into the body region rather than via mapping.
 */
export function buildDefaultFieldMappings(): FieldMapping[] {
	const rows: Array<Omit<FieldMapping, "order">> = [
		{
			jiraFieldId: "summary",
			jiraFieldName: "Summary",
			obsidianKey: "title",
			valueType: "text",
			isWikiLink: false,
			jsonPath: null,
			isEnabled: true,
		},
		{
			jiraFieldId: "issuetype",
			jiraFieldName: "Issue Type",
			obsidianKey: "type",
			valueType: "text",
			isWikiLink: false,
			jsonPath: null,
			isEnabled: true,
		},
		{
			jiraFieldId: "status",
			jiraFieldName: "Status",
			obsidianKey: "status",
			valueType: "text",
			isWikiLink: false,
			jsonPath: null,
			isEnabled: true,
		},
		{
			jiraFieldId: "priority",
			jiraFieldName: "Priority",
			obsidianKey: "priority",
			valueType: "text",
			isWikiLink: false,
			jsonPath: null,
			isEnabled: true,
		},
		{
			jiraFieldId: "assignee",
			jiraFieldName: "Assignee",
			obsidianKey: "assignee",
			valueType: "user",
			isWikiLink: true,
			jsonPath: null,
			isEnabled: true,
		},
		{
			jiraFieldId: "reporter",
			jiraFieldName: "Reporter",
			obsidianKey: "reporter",
			valueType: "user",
			isWikiLink: true,
			jsonPath: null,
			isEnabled: true,
		},
		{
			jiraFieldId: "created",
			jiraFieldName: "Created",
			obsidianKey: "created",
			valueType: "date",
			isWikiLink: false,
			jsonPath: null,
			isEnabled: true,
		},
		{
			jiraFieldId: "updated",
			jiraFieldName: "Updated",
			obsidianKey: "updated",
			valueType: "datetime",
			isWikiLink: false,
			jsonPath: null,
			isEnabled: true,
		},
		{
			jiraFieldId: "duedate",
			jiraFieldName: "Due Date",
			obsidianKey: "due_date",
			valueType: "date",
			isWikiLink: false,
			jsonPath: null,
			isEnabled: true,
		},
		{
			jiraFieldId: "labels",
			jiraFieldName: "Labels",
			obsidianKey: "labels",
			valueType: "array",
			isWikiLink: false,
			jsonPath: null,
			isEnabled: true,
		},
		{
			jiraFieldId: "components",
			jiraFieldName: "Components",
			obsidianKey: "components",
			valueType: "array",
			isWikiLink: true,
			jsonPath: null,
			isEnabled: true,
		},
		{
			jiraFieldId: "fixVersions",
			jiraFieldName: "Fix Versions",
			obsidianKey: "fix_versions",
			valueType: "array",
			isWikiLink: false,
			jsonPath: null,
			isEnabled: true,
		},
		{
			jiraFieldId: "issuelinks",
			jiraFieldName: "Linked Issues",
			obsidianKey: "linked_issues",
			valueType: "array",
			isWikiLink: true,
			jsonPath: null,
			isEnabled: true,
		},
		{
			jiraFieldId: "epic",
			jiraFieldName: "Epic",
			obsidianKey: "epic",
			valueType: "text",
			isWikiLink: true,
			jsonPath: null,
			isEnabled: true,
		},
	];
	return rows.map((r, i) => ({ ...r, order: i + 1 }));
}

export const DEFAULT_SETTINGS: JiraPluginSettings = {
	jiraDomain: "",
	personalAccessToken: "",
	authMode: "bearer",
	jiraEmail: "",
	targetFolder: "Jira/Issues",
	jqlQuery: "",
	maxResults: 50,
	jqlProfiles: [],
	fieldMappings: buildDefaultFieldMappings(),
	nullFieldBehavior: "omit",
	fieldCatalog: [],
	fieldCatalogFetchedAt: null,
	language: "auto",
	syncTrigger: "manual",
	syncInterval: 30,
	noMarkerBehavior: "overwrite",
	dateTimezone: "local",
};

/* -------------------------------------------------------------------------- */
/*  Region marker                                                              */
/* -------------------------------------------------------------------------- */

/**
 * Marker that separates the synced Jira region (B) from the user's
 * private memo region (C). Language-independent — never translate.
 */
export const SECTION_MARKER = "<!-- jira-weaver:end -->";

/* -------------------------------------------------------------------------- */
/*  Jira REST shapes (subset consumed by the renderer)                         */
/* -------------------------------------------------------------------------- */

export interface JiraUser {
	displayName?: string;
	emailAddress?: string;
	accountId?: string;
	name?: string;
}

export interface JiraIssueLinkRef {
	key: string;
	fields?: { summary?: string };
}

export interface JiraIssueLink {
	type?: { inward?: string; outward?: string };
	inwardIssue?: JiraIssueLinkRef;
	outwardIssue?: JiraIssueLinkRef;
}

/**
 * Atlassian Document Format (ADF) — minimal structural shape shared by
 * the renderer (markdownBuilder.adfToMarkdown) and the rich-text fields
 * (description, comment bodies). Single source of truth.
 */
export type AdfNode = {
	type?: string;
	text?: string;
	content?: AdfNode[];
	attrs?: Record<string, unknown>;
	marks?: Array<{ type: string; attrs?: Record<string, unknown> }>;
};

export interface JiraCommentAuthor {
	displayName?: string;
	accountId?: string;
	name?: string; // Jira Server / Data Center uses 'name'
	avatarUrls?: Record<string, string>;
}

export interface JiraComment {
	id: string;
	author?: JiraCommentAuthor;
	/** ADF document (Cloud / rich-text DC) or plain text. */
	body: string | AdfNode;
	created: string;
	updated?: string;
	updatedBy?: JiraCommentAuthor;
}

export interface JiraCommentField {
	comments: JiraComment[];
	maxResults?: number;
	total?: number;
	startAt?: number;
}

export interface JiraIssueFields {
	summary?: string;
	status?: { name?: string };
	priority?: { name?: string };
	issuetype?: { name?: string };
	assignee?: JiraUser | null;
	reporter?: JiraUser | null;
	created?: string;
	updated?: string;
	duedate?: string | null;
	labels?: string[];
	components?: Array<{ name?: string }>;
	fixVersions?: Array<{ name?: string }>;
	issuelinks?: JiraIssueLink[];
	description?: string | null;
	/** Issue comments, included when "comment" is in the requested fields. */
	comment?: JiraCommentField;
	[key: string]: unknown;
}

export interface JiraIssue {
	key: string;
	id?: string;
	self?: string;
	fields: JiraIssueFields;
}

export interface JiraSearchResponse {
	issues: JiraIssue[];
	total?: number;
	startAt?: number;
	maxResults?: number;
}

/* -------------------------------------------------------------------------- */
/*  Sync result                                                                */
/* -------------------------------------------------------------------------- */

export interface SyncResult {
	created: number;
	updated: number;
	skipped: number;
	errors: number;
	errorDetails: Array<{ key: string; reason: string }>;
	/**
	 * Files synced under {@link NoMarkerBehavior} fallback because the
	 * marker was missing. Surfaced in the result Notice (PRD §3.5.4).
	 */
	markerWarnings: Array<{ key: string; path: string; behavior: NoMarkerBehavior }>;
}

export function emptySyncResult(): SyncResult {
	return {
		created: 0,
		updated: 0,
		skipped: 0,
		errors: 0,
		errorDetails: [],
		markerWarnings: [],
	};
}

/* -------------------------------------------------------------------------- */
/*  Public API (v0.6.0) — programmatic contract for other plugins             */
/*                                                                            */
/*  Exposed as `app.plugins.plugins["jira-weaver"].api`. Consumers (e.g.      */
/*  another Obsidian plugin) MUST guard on `apiVersion` before calling any    */
/*  method — see D4 (graceful degradation). Additive changes keep the same    */
/*  number; the constant is bumped only on breaking shape changes.            */
/* -------------------------------------------------------------------------- */

export const JIRA_WEAVER_API_VERSION = 1 as const;

/** Input to {@link JiraWeaverApi.parseIssues}. Provide exactly one of keys/jql. */
export interface ParseIssuesOpts {
	/**
	 * One or more issue keys (e.g. `["PROJ-1", "PROJ-2"]`). Converted to a
	 * `key in (...)` JQL query. Keys are validated against the standard
	 * issue-key shape and upper-cased before quoting.
	 */
	keys?: string[];
	/** A raw JQL query, used verbatim. Takes precedence over {@link keys}. */
	jql?: string;
	/**
	 * Vault folder to write notes into. Defaults to the plugin's default
	 * target folder (`settings.targetFolder`).
	 */
	targetFolder?: string;
	/**
	 * Page size for the single-page search (D3 — no auto-pagination).
	 * Defaults to the plugin's `maxResults`.
	 */
	maxResults?: number;
	/** Skip the `updated` comparison and always rewrite (memo protection still applies). */
	force?: boolean;
}

/**
 * Structured, side-effect-free result of {@link JiraWeaverApi.parseIssues}.
 * The method never fires a Notice — the caller owns the UI.
 */
export interface ParseResult {
	created: number;
	updated: number;
	skipped: number;
	/** Human-readable error reasons (per-issue or request-level). Empty on success. */
	errors: string[];
	/** Vault paths of notes that were created or updated. */
	paths: string[];
	/** True when the single page was truncated by `maxResults` (D3). */
	truncated: boolean;
}

/**
 * Read-only view of the connection / sync configuration.
 *
 * SECURITY (D1): this NEVER includes the raw token. {@link hasToken}
 * reports presence only, so it is safe to hand to untrusted consumers.
 */
export interface ConnectionConfig {
	jiraDomain: string;
	authMode: AuthMode;
	/** True when a personal access token is configured. The token itself is never exposed. */
	hasToken: boolean;
	language: LanguageSetting;
	syncTrigger: SyncTrigger;
	syncInterval: number;
	defaultTargetFolder: string;
}

/**
 * Whitelisted mutable fields for {@link JiraWeaverApi.updateConnectionConfig}.
 * Only these keys are honoured; unknown keys are ignored. An empty
 * `personalAccessToken` is ignored (use the settings UI to clear a token).
 */
export interface ConnectionConfigPatch {
	jiraDomain?: string;
	authMode?: AuthMode;
	jiraEmail?: string;
	personalAccessToken?: string;
	syncTrigger?: SyncTrigger;
	syncInterval?: number;
	defaultTargetFolder?: string;
	dateTimezone?: string;
}

/** Result of {@link JiraWeaverApi.testConnection}. Never throws. */
export interface TestConnectionResult {
	ok: boolean;
	/** Present when the probe reached Jira but failed (auth, network, JQL…). */
	error?: JiraClientError;
}

/**
 * Stable, frozen programmatic surface of the plugin. All members are
 * readonly because the object is `Object.freeze`d at construction.
 */
export interface JiraWeaverApi {
	readonly apiVersion: typeof JIRA_WEAVER_API_VERSION;
	readonly parseIssues: (opts: ParseIssuesOpts) => Promise<ParseResult>;
	readonly listSyncRules: () => JqlProfile[];
	readonly upsertSyncRule: (profile: Partial<JqlProfile>) => JqlProfile;
	readonly deleteSyncRule: (id: string) => boolean;
	readonly setSyncRuleEnabled: (id: string, enabled: boolean) => void;
	readonly getConnectionConfig: () => ConnectionConfig;
	readonly updateConnectionConfig: (patch: ConnectionConfigPatch) => void;
	readonly testConnection: () => Promise<TestConnectionResult>;
}
