import { Modal, Notice, Setting, TFile, type App } from "obsidian";

import type JiraWeaverPlugin from "./main";
import { i18n, t } from "./i18n";
import type { ParseIssuesOpts } from "./types";

i18n.registerDefaults({
	"quickParse.title": "Quick Parse",
	"quickParse.inputName": "Issue key, JQL, or Jira URL",
	"quickParse.inputDesc":
		"Paste one or more issue keys (PROJ-123), a JQL query, or a Jira browse URL.",
	"quickParse.inputPlaceholder":
		"PROJ-123  •  project = DEMO  •  https://…/browse/PROJ-123",
	"quickParse.folderName": "Target folder",
	"quickParse.openFirst": "Open the first created note",
	"quickParse.parse": "Parse",
	"quickParse.parsing": "Parsing…",
	"quickParse.empty": "Enter an issue key, JQL, or Jira URL.",
	"quickParse.unrecognized":
		"Could not recognize the input as a key, JQL, or Jira URL.",
	"quickParse.result":
		"Jira Weaver: created {{created}}, updated {{updated}}, skipped {{skipped}}, errors {{errors}}.",
	"quickParse.resultTruncated":
		" Result truncated — raise the max-results setting or narrow the query.",
});

type ResolvedInput =
	| { keys?: string[]; jql?: string }
	| { error: "empty" | "unrecognized" };

/**
 * Quick Parse modal (PRD §v0.6.0, capability 4). Accepts three input
 * shapes, detects which one, and delegates to {@link JiraWeaverPlugin.api.parseIssues}
 * so it reuses the exact same code path as the programmatic API.
 *
 *   1. Bare issue key(s):  PROJ-123  /  PROJ-1, PROJ-2
 *   2. A JQL string:       project = DEMO AND status = Open
 *   3. A Jira browse URL:  https://…/browse/PROJ-123  (or …?jql=…)
 */
export class QuickParseModal extends Modal {
	private inputText: string;
	private targetFolder: string;
	private openFirst = true;

	constructor(app: App, private plugin: JiraWeaverPlugin, initialInput = "") {
		super(app);
		this.inputText = initialInput;
		this.targetFolder = plugin.settings.targetFolder || "Jira/Issues";
	}

	onOpen(): void {
		const { contentEl } = this;
		contentEl.empty();
		contentEl.createEl("h3", { text: t("quickParse.title") });

		new Setting(contentEl)
			.setName(t("quickParse.inputName"))
			.setDesc(t("quickParse.inputDesc"))
			.addTextArea((area) => {
				area
					.setPlaceholder(t("quickParse.inputPlaceholder"))
					.setValue(this.inputText)
					.onChange((v) => {
						this.inputText = v;
					});
				area.inputEl.rows = 4;
				area.inputEl.addClass("jira-weaver-jql-textarea");
				area.inputEl.spellcheck = false;
			});

		new Setting(contentEl)
			.setName(t("quickParse.folderName"))
			.addText((text) =>
				text
					.setPlaceholder("Jira/Issues")
					.setValue(this.targetFolder)
					.onChange((v) => {
						this.targetFolder = v.trim();
					}),
			);

		new Setting(contentEl)
			.setName(t("quickParse.openFirst"))
			.addToggle((tg) =>
				tg.setValue(this.openFirst).onChange((v) => {
					this.openFirst = v;
				}),
			);

		const buttons = contentEl.createDiv({
			cls: "modal-button-container jira-weaver-modal-buttons",
		});

		buttons
			.createEl("button", { text: t("modal.cancel") })
			.addEventListener("click", () => this.close());

		const parseBtn = buttons.createEl("button", {
			text: t("quickParse.parse"),
			cls: "mod-cta",
		});
		parseBtn.addEventListener("click", () => void this.runParse(parseBtn));
	}

	private async runParse(btn: HTMLButtonElement): Promise<void> {
		const resolved = resolveInput(this.inputText);
		if ("error" in resolved) {
			new Notice(
				resolved.error === "empty"
					? t("quickParse.empty")
					: t("quickParse.unrecognized"),
			);
			return;
		}

		const opts: ParseIssuesOpts = {
			targetFolder: this.targetFolder,
			...resolved,
		};

		const originalLabel = btn.textContent;
		btn.disabled = true;
		btn.textContent = t("quickParse.parsing");
		try {
			const result = await this.plugin.api.parseIssues(opts);

			const processed = result.created + result.updated + result.skipped;
			if (processed === 0 && result.errors.length > 0) {
				// Request-level failure (e.g. connection incomplete) — surface
				// the first reason rather than a confusing zero-count summary.
				new Notice(result.errors[0], 8000);
			} else {
				let msg = t("quickParse.result", {
					created: result.created,
					updated: result.updated,
					skipped: result.skipped,
					errors: result.errors.length,
				});
				if (result.truncated) msg += t("quickParse.resultTruncated");
				new Notice(msg, 6000);
			}

			for (const reason of result.errors) {
				console.warn("[Jira Weaver] quick parse:", reason);
			}

			if (this.openFirst && (result.created > 0 || result.updated > 0)) {
				const firstPath = result.paths[0];
				if (firstPath) {
					const file = this.plugin.app.vault.getAbstractFileByPath(firstPath);
					if (file instanceof TFile) {
						await this.plugin.app.workspace.getLeaf(false).openFile(file);
					}
				}
			}

			this.close();
		} finally {
			btn.disabled = false;
			btn.textContent = originalLabel;
		}
	}

	onClose(): void {
		this.contentEl.empty();
	}
}

/* -------------------------------------------------------------------------- */
/*  Input-shape detection                                                     */
/* -------------------------------------------------------------------------- */

/**
 * Classify free-text input into a {@link ParseIssuesOpts} fragment.
 *
 *   - http(s) URL with `?jql=` → jql
 *   - http(s) URL with `/browse/KEY` → keys
 *   - whitespace/comma-separated tokens that are ALL issue keys → keys
 *   - anything else → treated as a raw JQL query
 */
export function resolveInput(raw: string): ResolvedInput {
	const text = raw.trim();
	if (!text) return { error: "empty" };

	// Jira browse URL.
	if (/^https?:\/\//i.test(text)) {
		const jqlMatch = /[?&]jql=([^&]+)/i.exec(text);
		if (jqlMatch) {
			const decoded = safeDecode(jqlMatch[1]);
			if (decoded) return { jql: decoded };
		}
		const browseMatch = /\/browse\/([A-Z][A-Z0-9_]*-\d+)/i.exec(text);
		if (browseMatch) {
			return { keys: [browseMatch[1].toUpperCase()] };
		}
		return { error: "unrecognized" };
	}

	// One or more bare issue keys (PROJ-1, PROJ-2 ...).
	const tokens = text
		.split(/[\s,]+/)
		.map((s) => s.trim())
		.filter((s) => s.length > 0);
	if (tokens.length > 0 && tokens.every((tok) => isIssueKey(tok))) {
		return { keys: tokens.map((tok) => tok.toUpperCase()) };
	}

	// Fall back to raw JQL.
	return { jql: text };
}

function isIssueKey(tok: string): boolean {
	return /^[A-Z][A-Z0-9_]*-\d+$/i.test(tok);
}

function safeDecode(component: string): string {
	try {
		return decodeURIComponent(component).trim();
	} catch {
		return component.trim();
	}
}
