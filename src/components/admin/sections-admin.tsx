import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { uploadImage } from "@/lib/articles";
import { resolveImageUrl } from "@/lib/assets";
import {
  SECTION_TEMPLATES,
  buildSection,
  insertSection,
  listSections,
  moveSection,
  removeSection,
  type SectionValues,
} from "@/lib/page-sections";
import { Panel, field } from "./ui-bits";

function readFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

/**
 * The "Sections" tab of the page editor: add a section from a template, move
 * sections up or down, or remove one. Every action is saved straight away.
 */
export function SectionsAdmin({
  html,
  locked,
  paths,
  save,
}: {
  html: string;
  /** True while the Text/Links/Images tabs hold unsaved edits. */
  locked: boolean;
  paths: string[];
  save: (html: string, message: string) => Promise<boolean>;
}) {
  const sections = useMemo(() => listSections(html), [html]);
  const [templateId, setTemplateId] = useState("");
  const [after, setAfter] = useState<number>(-2);
  const [values, setValues] = useState<SectionValues>({});
  const [shaded, setShaded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState("");
  const template = SECTION_TEMPLATES.find((t) => t.id === templateId);
  // Default position: just before the last section (usually the closing call to action).
  const position = after === -2 ? Math.max(-1, sections.length - 2) : after;

  async function run(next: string, message: string) {
    setBusy(true);
    const ok = await save(next, message);
    setBusy(false);
    return ok;
  }
  async function add() {
    if (!template) return;
    const ok = await run(
      insertSection(html, position, buildSection(template.id, values, shaded)),
      `Section "${values.heading || template.name}" added.`,
    );
    if (ok) {
      setTemplateId("");
      setValues({});
      setShaded(false);
      setAfter(-2);
    }
  }
  async function upload(key: string, file: File) {
    setUploading(true);
    setUploadError("");
    const res = await uploadImage(file.name, await readFile(file));
    setUploading(false);
    if ("error" in res) return setUploadError(res.error);
    setValues((v) => ({ ...v, [key]: res.url }));
  }

  if (locked)
    return (
      <Panel>
        <p className="text-sm text-muted-foreground">
          Save or undo your unsaved text, link and image changes first, then
          come back to add or move sections.
        </p>
      </Panel>
    );

  return (
    <div className="space-y-5">
      <Panel className="space-y-4">
        <div>
          <h3 className="text-base font-semibold">Add a section</h3>
          <p className="text-sm text-muted-foreground">
            Pick a layout, fill in the text and add it to the page. It uses the
            site's own design. You can edit its text later in the Text tab.
          </p>
        </div>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {SECTION_TEMPLATES.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTemplateId(t.id)}
              className={`rounded-md border p-3 text-left text-sm transition-colors ${
                templateId === t.id
                  ? "border-primary bg-accent"
                  : "hover:border-primary"
              }`}
            >
              <span className="block font-medium">{t.name}</span>
              <span className="text-muted-foreground">{t.description}</span>
            </button>
          ))}
        </div>

        {template && (
          <div className="space-y-3 border-t pt-4">
            {template.fields.map((f) => (
              <label key={f.key} className="block text-sm">
                {f.label}
                {f.kind === "textarea" || f.kind === "lines" ? (
                  <textarea
                    className={`${field} mt-1`}
                    rows={f.kind === "lines" ? 5 : 4}
                    placeholder={f.placeholder}
                    value={values[f.key] ?? ""}
                    onChange={(e) =>
                      setValues((v) => ({ ...v, [f.key]: e.target.value }))
                    }
                  />
                ) : (
                  <input
                    className={`${field} mt-1`}
                    placeholder={
                      f.kind === "image"
                        ? "/uploads/… or https://…"
                        : f.placeholder
                    }
                    list={f.kind === "link" ? "admin-section-paths" : undefined}
                    value={values[f.key] ?? ""}
                    onChange={(e) =>
                      setValues((v) => ({ ...v, [f.key]: e.target.value }))
                    }
                  />
                )}
                {f.hint && (
                  <span className="mt-1 block text-xs text-muted-foreground">
                    {f.hint}
                  </span>
                )}
                {f.kind === "image" && (
                  <span className="mt-2 flex flex-wrap items-center gap-3">
                    {values[f.key] && (
                      <img
                        src={resolveImageUrl(values[f.key]!)}
                        alt=""
                        className="h-20 rounded border bg-muted object-contain"
                      />
                    )}
                    <span className="inline-flex cursor-pointer items-center text-primary underline">
                      {uploading ? "Uploading…" : "Upload an image"}
                      <input
                        type="file"
                        accept="image/*"
                        className="sr-only"
                        disabled={uploading}
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          e.target.value = "";
                          if (file) void upload(f.key, file);
                        }}
                      />
                    </span>
                    {uploadError && (
                      <span className="text-destructive">{uploadError}</span>
                    )}
                  </span>
                )}
              </label>
            ))}
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={shaded}
                onChange={(e) => setShaded(e.target.checked)}
              />
              Shaded background
            </label>
            <label className="block text-sm">
              Place it
              <select
                className={`${field} mt-1`}
                value={position}
                onChange={(e) => setAfter(Number(e.target.value))}
              >
                <option value={-1}>At the top of the page</option>
                {sections.map((s) => (
                  <option key={s.index} value={s.index}>
                    After {s.index + 1}. {s.label}
                  </option>
                ))}
              </select>
            </label>
            <div className="flex gap-2">
              <Button onClick={() => void add()} disabled={busy || uploading}>
                {busy ? "Adding…" : "Add section"}
              </Button>
              <Button
                variant="outline"
                onClick={() => {
                  setTemplateId("");
                  setValues({});
                }}
              >
                Cancel
              </Button>
            </div>
            <datalist id="admin-section-paths">
              {paths.map((p) => (
                <option key={p} value={p} />
              ))}
            </datalist>
          </div>
        )}
      </Panel>

      <div className="space-y-2">
        <h3 className="text-base font-semibold">Sections on this page</h3>
        {sections.map((s) => (
          <Panel key={s.index} className="flex items-center gap-3 p-3">
            <span className="w-6 shrink-0 text-sm text-muted-foreground">
              {s.index + 1}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-medium">
                {s.label}
              </span>
              <span className="text-[11px] uppercase tracking-wide text-muted-foreground">
                {s.cls || "section"}
                {s.added && " · added in admin"}
              </span>
            </span>
            <Button
              size="sm"
              variant="outline"
              disabled={busy || s.index === 0}
              aria-label={`Move section ${s.index + 1} up`}
              onClick={() =>
                void run(moveSection(html, s.index, -1), "Section moved up.")
              }
            >
              ↑
            </Button>
            <Button
              size="sm"
              variant="outline"
              disabled={busy || s.index === sections.length - 1}
              aria-label={`Move section ${s.index + 1} down`}
              onClick={() =>
                void run(moveSection(html, s.index, 1), "Section moved down.")
              }
            >
              ↓
            </Button>
            <Button
              size="sm"
              variant="ghost"
              disabled={busy}
              onClick={() => {
                if (
                  window.confirm(
                    `Remove section "${s.label}" from this page? "Reset page" brings back the original sections.`,
                  )
                )
                  void run(removeSection(html, s.index), "Section removed.");
              }}
            >
              Remove
            </Button>
          </Panel>
        ))}
      </div>
    </div>
  );
}
