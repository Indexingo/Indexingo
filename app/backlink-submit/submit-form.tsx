"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { BACKLINK_GROUPS, BACKLINK_SUBMISSION_TYPES, countWords, getBacklinkFormConfig } from "@/lib/backlink-types";
import "./submit.css";

type SubmissionFields = Record<string, string>;
type UploadedFile = { path: string; name: string; size: number; mime: string };

function makePreviewDocument(html: string, css: string) {
  const policy = "default-src 'none'; img-src data: blob:; style-src 'unsafe-inline'; font-src data:; form-action 'none'; base-uri 'none'";
  return `<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${policy}"><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{font:15px/1.65 system-ui,sans-serif;color:#26364a;padding:22px;overflow-wrap:anywhere}img{max-width:100%;height:auto}${css}</style></head><body>${html}</body></html>`;
}

export function BacklinkSubmitForm({ embedded = false }: { embedded?: boolean }) {
  const [token, setToken] = useState("");
  const [userId, setUserId] = useState("");
  const [draftStatus, setDraftStatus] = useState("");
  const [source, setSource] = useState("");
  const [target, setTarget] = useState("");
  const [anchor, setAnchor] = useState("");
  const [typeId, setTypeId] = useState(BACKLINK_SUBMISSION_TYPES[0].id);
  const [content, setContent] = useState("");
  const [customCss, setCustomCss] = useState("");
  const [editorMode, setEditorMode] = useState<"visual" | "html" | "preview">("visual");
  const [fields, setFields] = useState<SubmissionFields>({});
  const [attachment, setAttachment] = useState<File | null>(null);
  const [externalMediaUrl, setExternalMediaUrl] = useState("");
  const [privacyConsent, setPrivacyConsent] = useState(false);
  const [typeSearch, setTypeSearch] = useState("");
  const [linkDialogOpen, setLinkDialogOpen] = useState(false);
  const [linkUrl, setLinkUrl] = useState("");
  const [linkError, setLinkError] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const editorRef = useRef<HTMLDivElement>(null);
  const selectionRangeRef = useRef<Range | null>(null);
  const skipAutosaveRef = useRef(false);
  const loadedDraftUserIdRef = useRef("");
  const fileInputRef = useRef<HTMLInputElement>(null);

  const selectedType = useMemo(() => BACKLINK_SUBMISSION_TYPES.find(item => item.id === typeId) || BACKLINK_SUBMISSION_TYPES[0], [typeId]);
  const formConfig = useMemo(() => getBacklinkFormConfig(selectedType), [selectedType]);
  const visibleGroups = BACKLINK_GROUPS.map(group => ({
    ...group,
    types: BACKLINK_SUBMISSION_TYPES.filter(item => item.group === group.id && item.label.toLowerCase().includes(typeSearch.toLowerCase()))
  })).filter(group => group.types.length);
  const words = countWords(content.replace(/<[^>]*>/g, " ").replace(/&nbsp;/g, " "));
  const plainText = content.replace(/<[^>]*>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();
  const characters = plainText.length;
  const readingMinutes = Math.max(1, Math.ceil(words / 200));
  const combinedHtmlSource = customCss.trim() ? content + "\n<style>\n" + customCss + "\n</style>" : content;
  const previewHtml = content;
  const previewDocument = useMemo(() => makePreviewDocument(previewHtml, customCss), [previewHtml, customCss]);

  useEffect(() => {
    const requestedType = new URLSearchParams(window.location.search).get("type");
    if (requestedType && BACKLINK_SUBMISSION_TYPES.some(item => item.id === requestedType)) setTypeId(requestedType);
  }, []);

  useEffect(() => {
    const client = getSupabaseBrowserClient();
    if (!client) return;
    const restoreDraft = (id: string) => {
      setUserId(id);
      if (loadedDraftUserIdRef.current === id) return;
      loadedDraftUserIdRef.current = id;
      try {
        const raw = localStorage.getItem("indexingo:backlink-draft:" + id);
        if (!raw) return;
        const draft = JSON.parse(raw) as Record<string, unknown>;
        if (draft.version !== 1) return;
        setSource(typeof draft.source === "string" ? draft.source : "");
        setTarget(typeof draft.target === "string" ? draft.target : "");
        setAnchor(typeof draft.anchor === "string" ? draft.anchor : "");
        setTypeId(typeof draft.typeId === "string" && BACKLINK_SUBMISSION_TYPES.some(item => item.id === draft.typeId) ? draft.typeId : BACKLINK_SUBMISSION_TYPES[0].id);
        setContent(typeof draft.content === "string" ? draft.content : "");
        setCustomCss(typeof draft.customCss === "string" ? draft.customCss : "");
        setFields(draft.fields && typeof draft.fields === "object" ? draft.fields as SubmissionFields : {});
        setExternalMediaUrl(typeof draft.externalMediaUrl === "string" ? draft.externalMediaUrl : "");
        setDraftStatus("A saved draft was restored from this device.");
      } catch {
        setDraftStatus("The saved local draft could not be read.");
      }
    };
    void client.auth.getSession().then(({ data }) => {
      setToken(data.session?.access_token || "");
      if (data.session?.user.id) restoreDraft(data.session.user.id);
    });
    const { data } = client.auth.onAuthStateChange((_event, session) => {
      setToken(session?.access_token || "");
      if (session?.user.id) restoreDraft(session.user.id);
      else { setUserId(""); loadedDraftUserIdRef.current = ""; }
    });
    return () => data.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!userId) return;
    if (skipAutosaveRef.current) { skipAutosaveRef.current = false; return; }
    const timer = window.setTimeout(() => {
      try {
        localStorage.setItem("indexingo:backlink-draft:" + userId, JSON.stringify({
          version: 1, source, target, anchor, typeId, content, customCss, fields, externalMediaUrl, updatedAt: new Date().toISOString()
        }));
        setDraftStatus("Draft auto-saved on this device.");
      } catch {
        setDraftStatus("Local draft storage is unavailable in this browser.");
      }
    }, 900);
    return () => window.clearTimeout(timer);
  }, [userId, source, target, anchor, typeId, content, customCss, fields, externalMediaUrl]);

  function changeType(nextId: string) {
    setTypeId(nextId);
    setContent("");
    setCustomCss("");
    setFields({});
    setAttachment(null);
    setExternalMediaUrl("");
    setEditorMode("visual");
    if (editorRef.current) editorRef.current.innerHTML = "";
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  function updateField(key: string, value: string) {
    setFields(current => ({ ...current, [key]: value }));
  }

  function runFormat(command: string, value?: string) {
    const editor = editorRef.current;
    if (!editor) return;
    editor.focus();
    const selection = window.getSelection();
    if (selectionRangeRef.current) {
      selection?.removeAllRanges();
      selection?.addRange(selectionRangeRef.current);
    }
    document.execCommand(command, false, value);
    const updatedSelection = window.getSelection();
    if (updatedSelection?.rangeCount) selectionRangeRef.current = updatedSelection.getRangeAt(0).cloneRange();
    setContent(editor.innerHTML);
  }

  function updateCombinedHtml(value: string) {
    const cssBlocks: string[] = [];
    const html = value.replace(/<style\b[^>]*>([\s\S]*?)<\/style>/gi, (_match, css: string) => {
      cssBlocks.push(css);
      return "";
    });
    setCustomCss(cssBlocks.join("\n").trim());
    setContent(html.trim());
  }

  function saveDraftNow() {
    if (!userId) {
      setError("Sign in to save a draft on this device.");
      return;
    }
    try {
      localStorage.setItem("indexingo:backlink-draft:" + userId, JSON.stringify({
        version: 1, source, target, anchor, typeId, content, customCss, fields, externalMediaUrl, updatedAt: new Date().toISOString()
      }));
      setDraftStatus("Draft saved on this device.");
      setError("");
    } catch {
      setError("Your browser could not save this local draft.");
    }
  }

  function clearDraftNow() {
    if (!userId) return;
    skipAutosaveRef.current = true;
    try {
      localStorage.removeItem("indexingo:backlink-draft:" + userId);
      setSource(""); setTarget(""); setAnchor(""); setContent(""); setCustomCss(""); setFields({});
      setExternalMediaUrl(""); setAttachment(null); setPrivacyConsent(false);
      if (editorRef.current) editorRef.current.innerHTML = "";
      if (fileInputRef.current) fileInputRef.current.value = "";
      setDraftStatus("Saved draft and current editor content cleared from this device.");
    } catch {
      setDraftStatus("Could not clear the saved local draft.");
    }
  }

  function openLinkDialog() {
    const selection = window.getSelection();
    selectionRangeRef.current = selection && selection.rangeCount > 0 ? selection.getRangeAt(0).cloneRange() : null;
    setLinkUrl("");
    setLinkError("");
    setLinkDialogOpen(true);
  }

  function insertEditorLink(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    let parsed: URL;
    try {
      parsed = new URL(linkUrl.trim());
      if (!["http:", "https:"].includes(parsed.protocol) || parsed.username || parsed.password) throw new Error();
    } catch {
      setLinkError("Enter a valid public HTTP or HTTPS URL.");
      return;
    }
    const range = selectionRangeRef.current;
    if (!range || !editorRef.current?.contains(range.commonAncestorContainer)) {
      setLinkError("Select the text you want to link in the Visual Editor, then open Insert Link again.");
      return;
    }
    editorRef.current.focus();
    const selection = window.getSelection();
    selection?.removeAllRanges();
    selection?.addRange(range);
    document.execCommand("createLink", false, parsed.toString());
    setContent(editorRef.current.innerHTML);
    selectionRangeRef.current = null;
    setLinkDialogOpen(false);
  }

  async function compressImage(file: File): Promise<File> {
    const bitmap = await createImageBitmap(file);
    try {
      const canvas = document.createElement("canvas");
      const scale = Math.min(1, 1200 / Math.max(bitmap.width, bitmap.height));
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      const context = canvas.getContext("2d");
      if (!context) throw new Error("Image compression is unavailable in this browser.");
      context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      let blob: Blob | null = null;
      for (let quality = 0.82; quality >= 0.2; quality -= 0.08) {
        blob = await new Promise(resolve => canvas.toBlob(resolve, "image/webp", quality));
        if (blob && blob.size <= formConfig.maxFileBytes) break;
      }
      if (!blob || blob.size > formConfig.maxFileBytes) {
        throw new Error("This image could not be compressed below 100 KB. Please choose a smaller image.");
      }
      return new File([blob], file.name.replace(/\.[^.]+$/, "") + ".webp", { type: "image/webp" });
    } finally {
      bitmap.close();
    }
  }

  function validateFields() {
    for (const field of formConfig.fields) {
      if (field.key === "username" && /profile|account/i.test(selectedType.label)) {
        const handle = (fields.username || "").trim().replace(/^@+/, "").toLowerCase();
        if (!handle) return "Username is required.";
        if (!/^[a-z0-9][a-z0-9._-]{1,29}$/.test(handle)) return "Username must be 2–30 characters and use letters, numbers, dots, underscores or hyphens.";
      }
      const value = (fields[field.key] || "").trim();
      if (field.required && !value) return field.label + " is required.";
      if (field.type === "url" && value) {
        try {
          const url = new URL(value);
          if (!["http:", "https:"].includes(url.protocol)) return "Enter a valid HTTP or HTTPS URL for " + field.label + ".";
        } catch {
          return "Enter a valid URL for " + field.label + ".";
        }
      }
    }
    return "";
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!token) { setError("Please sign in first."); return; }
    if (!privacyConsent) { setError("Please confirm the submission and privacy notice before continuing."); return; }
    if (words > selectedType.maxWords) { setError("This type allows up to " + selectedType.maxWords + " words."); return; }
    if (selectedType.contentRequired && !content.trim()) { setError("Please add the " + selectedType.contentLabel.toLowerCase() + "."); return; }
    const fieldError = validateFields();
    if (fieldError) { setError(fieldError); return; }
    if (formConfig.fileRequired && !attachment && !externalMediaUrl.trim()) {
      setError("Upload the required " + formConfig.fileLabel.toLowerCase() + " or provide its public URL.");
      return;
    }
    if (attachment && attachment.size > formConfig.maxFileBytes && formConfig.fileKind !== "image") {
      setError("The selected file is larger than the " + Math.round(formConfig.maxFileBytes / 1024) + " KB limit.");
      return;
    }
    if (externalMediaUrl) {
      try {
        const url = new URL(externalMediaUrl);
        if (!["http:", "https:"].includes(url.protocol)) throw new Error();
      } catch {
        setError("Enter a valid public media URL.");
        return;
      }
    }

    setBusy(true);
    setError("");
    setMessage("");
    let uploaded: UploadedFile | null = null;
    let storageClient: ReturnType<typeof getSupabaseBrowserClient> = null;
    try {
      if (attachment) {
        storageClient = getSupabaseBrowserClient();
        if (!storageClient) throw new Error("File storage is unavailable.");
        const file = formConfig.fileKind === "image" ? await compressImage(attachment) : attachment;
        if (file.size > formConfig.maxFileBytes) {
          throw new Error("File must be " + Math.round(formConfig.maxFileBytes / 1024) + " KB or smaller.");
        }
        const { data: userData } = await storageClient.auth.getUser();
        if (!userData.user) throw new Error("Please sign in again.");
        const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "-").slice(-90);
        const path = userData.user.id + "/" + crypto.randomUUID() + "-" + safeName;
        const { error: uploadError } = await storageClient.storage.from("backlink-submissions").upload(path, file, {
          contentType: file.type || "application/octet-stream",
          upsert: false
        });
        if (uploadError) throw uploadError;
        uploaded = { path, name: safeName, size: file.size, mime: file.type };
      }

      const response = await fetch("/api/public-backlinks", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: "Bearer " + token },
        body: JSON.stringify({
          sourceUrl: source,
          targetUrl: target,
          anchorText: anchor,
          backlinkType: typeId,
          content,
          contentCss: customCss,
          submissionData: /profile|account/i.test(selectedType.label) ? { ...fields, username: (fields.username || "").trim().replace(/^@+/, "").toLowerCase() } : fields,
          attachment: uploaded,
          externalMediaUrl,
          privacyConsent: true
        })
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Submission failed.");

      setMessage("Your submission has been sent for administrator review.");
      skipAutosaveRef.current = true;
      if (userId) { try { localStorage.removeItem("indexingo:backlink-draft:" + userId); } catch {} }
      setDraftStatus("Submitted for administrator review.");
      setSource("");
      setTarget("");
      setAnchor("");
      setContent("");
      setCustomCss("");
      setFields({});
      setAttachment(null);
      setExternalMediaUrl("");
      setPrivacyConsent(false);
      if (editorRef.current) editorRef.current.innerHTML = "";
      if (fileInputRef.current) fileInputRef.current.value = "";
      setEditorMode("visual");
    } catch (caught) {
      if (uploaded && storageClient) {
        await storageClient.storage.from("backlink-submissions").remove([uploaded.path]).catch(() => undefined);
      }
      setError(caught instanceof Error ? caught.message : "Submission failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className={"backlink-submit-page" + (embedded ? " backlink-submit-embedded" : "")}>
      <div className="backlink-submit-wrap">
        <span className="submit-eyebrow">INDEXINGO · COMMUNITY SUBMISSION</span>
        <h1>Submit a backlink <em>for review</em></h1>
        <p>Choose the platform type. Indexingo opens the relevant details, content editor and file requirements for that submission.</p>

        {!token ? (
          <section className="submit-card">
            <h2>Sign in required</h2>
            <p>You need an Indexingo account to submit a backlink.</p>
            <Link href={embedded ? "/account?next=%2Fdirectory%23submit-backlink" : "/account?next=%2Fbacklink-submit"}>Sign in or create account ↗</Link>
          </section>
        ) : (
          <form className="submit-card" onSubmit={submit}>
            <section className="backlink-type-picker">
              <label htmlFor="backlink-type-search">CHOOSE FROM 60 BACKLINK TYPES</label>
              <input id="backlink-type-search" type="search" value={typeSearch} onChange={event => setTypeSearch(event.target.value)} placeholder="Search profile, PDF, image, guest post…" />
              {visibleGroups.map(group => (
                <details className="backlink-type-group" key={group.id} open>
                  <summary>{group.label}<span>{group.types.length} types</span></summary>
                  <div className="backlink-type-options">
                    {group.types.map(item => (
                      <button type="button" key={item.id} className={typeId === item.id ? "selected" : ""} onClick={() => changeType(item.id)}>
                        <span>{item.label}</span>
                        <small>Up to {item.maxWords.toLocaleString()} words</small>
                      </button>
                    ))}
                  </div>
                </details>
              ))}
            </section>

            <div className="selected-type-summary">
              <strong>{selectedType.label}</strong>
              <span>{selectedType.contentLabel} · {selectedType.contentRequired ? "Required" : "Optional"} · Max {selectedType.maxWords.toLocaleString()} words</span>
              <small>{formConfig.fileKind ? formConfig.fileLabel + (formConfig.fileRequired ? " required" : " optional") + " · " + Math.round(formConfig.maxFileBytes / 1024) + " KB maximum" : "No attachment needed unless the publisher asks for supporting media."}</small>
            </div>

            <div className="submit-section-heading"><span>01</span><div><strong>BACKLINK DETAILS</strong><small>Where the backlink will appear and where it should point</small></div></div>
            <label>BACKLINK SOURCE PAGE <small>Public page URL where the backlink is placed or will be published</small>
              <input type="url" required maxLength={2048} value={source} onChange={event => setSource(event.target.value)} placeholder="https://publisher.example/your-page" />
            </label>
            <label>DESTINATION PAGE <small>Your website page visitors should reach</small>
              <input type="url" required maxLength={2048} value={target} onChange={event => setTarget(event.target.value)} placeholder="https://yourwebsite.com/target-page" />
            </label>
            <label>ANCHOR TEXT <small>Exact clickable text or brand name used for the link</small>
              <input maxLength={300} value={anchor} onChange={event => setAnchor(event.target.value)} placeholder="e.g. your brand name or relevant keyword" />
            </label>

            {formConfig.fields.length > 0 && (
              <>
                <div className="submit-section-heading"><span>02</span><div><strong>{selectedType.label.toUpperCase()} INFORMATION</strong><small>Only the fields relevant to this backlink type</small></div></div>
                <div className="submit-dynamic-fields">
                  {formConfig.fields.map(field => (
                    <label key={field.key}>{field.label.toUpperCase()} {field.required && <b className="submit-required">*</b>}
                      {field.type === "textarea" ? (
                        <textarea rows={3} required={Boolean(field.required)} maxLength={2000} value={fields[field.key] || ""} onChange={event => updateField(field.key, event.target.value)} placeholder={field.placeholder} />
                      ) : (
                        <input type={field.type || "text"} required={Boolean(field.required)} maxLength={field.type === "url" ? 2048 : 500} value={fields[field.key] || ""} onChange={event => updateField(field.key, event.target.value)} placeholder={field.placeholder} />
                      )}
                    </label>
                  ))}
                </div>
              </>
            )}

            {(formConfig.fileKind || formConfig.fileRequired) && (
              <section className="submit-upload-panel">
                <div className="submit-section-heading"><span>03</span><div><strong>ATTACHMENT</strong><small>Small files only to keep hosting and storage usage low</small></div></div>
                <label>UPLOAD {formConfig.fileLabel.toUpperCase()} {formConfig.fileRequired && <b className="submit-required">*</b>}
                  <small>Maximum {Math.round(formConfig.maxFileBytes / 1024)} KB. Images are resized and compressed to WebP before upload.</small>
                  <div className="submit-file-control"><input ref={fileInputRef} className="submit-native-file-input" id="backlink-attachment" type="file" accept={formConfig.fileAccept} onChange={event => setAttachment(event.target.files?.[0] || null)} /><label className="submit-file-picker" htmlFor="backlink-attachment"><span className="submit-file-trigger">Choose file</span><span className="submit-file-name">{attachment?.name || "No file selected"}</span></label><span className="submit-file-hint">Accepted formats: {formConfig.fileAccept.split(",").map(x => x.trim().replace(/^\./, "").toUpperCase()).filter(Boolean).slice(0,5).join(", ")}</span></div>
                </label>
                {attachment && <p className="submit-file-meta"><strong>{attachment.name}</strong><span>{(attachment.size / 1024).toFixed(1)} KB · selected</span></p>}
                <label>OR PUBLIC FILE / MEDIA URL <small>Use an already-hosted public URL to avoid uploading a file</small>
                  <input type="url" value={externalMediaUrl} onChange={event => setExternalMediaUrl(event.target.value)} placeholder="https://files.example.com/your-file.pdf" />
                </label>
              </section>
            )}

            <section className="submit-editor">
              <div className="submit-section-heading"><span>04</span><div><strong>CONTENT STUDIO</strong><small>Write, format, paste HTML and add custom CSS</small></div></div>
              <div className="submit-editor-heading"><strong>{selectedType.contentLabel.toUpperCase()}</strong><span>{words.toLocaleString()} / {selectedType.maxWords.toLocaleString()} words · {characters.toLocaleString()} characters · {readingMinutes} min read</span></div>
              <div className="submit-editor-toolbar" onMouseDown={event => { const selection = window.getSelection(); if (selection?.rangeCount && editorRef.current?.contains(selection.anchorNode)) selectionRangeRef.current = selection.getRangeAt(0).cloneRange(); if ((event.target as HTMLElement).closest("button")) event.preventDefault(); }}>
                <button type="button" title="Undo" onClick={() => runFormat("undo")}>↶</button>
                <button type="button" title="Redo" onClick={() => runFormat("redo")}>↷</button>
                <button type="button" title="Bold" onClick={() => runFormat("bold")}><b>B</b></button>
                <button type="button" title="Italic" onClick={() => runFormat("italic")}><i>I</i></button>
                <button type="button" title="Underline" onClick={() => runFormat("underline")}><u>U</u></button>
                <button type="button" title="Strikethrough" onClick={() => runFormat("strikeThrough")}><s>S</s></button>
                {(["h1","h2","h3","h4","h5","h6"] as const).map(level => <button key={level} type="button" title={"Heading " + level.slice(1)} onClick={() => runFormat("formatBlock", level)}>{level.toUpperCase()}</button>)}
                <button type="button" title="Bulleted list" onClick={() => runFormat("insertUnorderedList")}>• List</button>
                <button type="button" title="Numbered list" onClick={() => runFormat("insertOrderedList")}>1. List</button>
                <button type="button" title="Align left" onClick={() => runFormat("justifyLeft")}>⇤</button>
                <button type="button" title="Align center" onClick={() => runFormat("justifyCenter")}>↔</button>
                <button type="button" title="Align right" onClick={() => runFormat("justifyRight")}>⇥</button>
                <button type="button" title="Horizontal divider" onClick={() => runFormat("insertHorizontalRule")}>―</button>
                <button type="button" title="Block quote" onClick={() => runFormat("formatBlock", "blockquote")}>Quote</button>
                <button type="button" title="Code block" onClick={() => runFormat("formatBlock", "pre")}>Code</button>
                <button type="button" title="Insert hyperlink" onClick={openLinkDialog}>Link</button>
                <button type="button" title="Clear formatting" onClick={() => runFormat("removeFormat")}>Clear</button>
                <label className="submit-toolbar-color" title="Text color">A<input type="color" onChange={event => runFormat("foreColor", event.target.value)} aria-label="Text color" /></label>
                <label className="submit-toolbar-color" title="Text highlight">▰<input type="color" onChange={event => runFormat("hiliteColor", event.target.value)} aria-label="Text highlight color" /></label>
                <select aria-label="Font family" defaultValue="Arial" onChange={event => runFormat("fontName", event.target.value)}><option value="Arial">Arial</option><option value="Georgia">Georgia</option><option value="Verdana">Verdana</option><option value="Tahoma">Tahoma</option><option value="Times New Roman">Times New Roman</option></select>
                <button type="button" title="Insert table" onClick={() => runFormat("insertHTML", '<table><tbody><tr><td>Cell 1</td><td>Cell 2</td></tr><tr><td>Cell 3</td><td>Cell 4</td></tr></tbody></table>')}>Table</button>
                <button type="button" title="Copy HTML" onClick={() => void navigator.clipboard.writeText(combinedHtmlSource).then(() => setDraftStatus("HTML copied to clipboard.")).catch(() => setError("Clipboard access was blocked by your browser."))}>Copy HTML</button>
              </div>
              {linkDialogOpen && <div className="submit-link-modal-backdrop" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) setLinkDialogOpen(false); }}>
                <section className="submit-link-modal" role="dialog" aria-modal="true" aria-labelledby="submit-link-title">
                  <form onSubmit={insertEditorLink}>
                    <span className="submit-link-kicker">CONTENT STUDIO</span>
                    <h3 id="submit-link-title">Insert hyperlink</h3>
                    <label htmlFor="submit-link-url">Destination URL</label>
                    <input id="submit-link-url" type="url" value={linkUrl} onChange={event => setLinkUrl(event.target.value)} placeholder="https://example.com/page" autoFocus required />
                    {linkError && <p role="alert">{linkError}</p>}
                    <div className="submit-link-actions"><button type="button" onClick={() => setLinkDialogOpen(false)}>Cancel</button><button type="submit">Insert link</button></div>
                  </form>
                </section>
              </div>}
              <div className="submit-editor-tabs" role="tablist" aria-label="Content editor modes">
                <button type="button" className={editorMode === "visual" ? "active" : ""} onClick={() => { if (editorRef.current) editorRef.current.innerHTML = content; setEditorMode("visual"); }}>Visual editor</button>
                <button type="button" className={editorMode === "html" ? "active" : ""} onClick={() => { if (editorRef.current) setContent(editorRef.current.innerHTML); setEditorMode("html"); }}>HTML Editor</button>
                <button type="button" className={editorMode === "preview" ? "active" : ""} onClick={() => { if (editorRef.current) setContent(editorRef.current.innerHTML); setEditorMode("preview"); }}>Preview</button>
              </div>
              {editorMode === "visual" && (
                <div ref={editorRef} className="submit-rich-editor" contentEditable suppressContentEditableWarning onInput={event => setContent(event.currentTarget.innerHTML)} data-placeholder={"Write your " + selectedType.contentLabel.toLowerCase() + " here. Format text, add links or paste content."} />
              )}
              {editorMode === "html" && (
                <textarea className="submit-html-editor" value={combinedHtmlSource} onChange={event => updateCombinedHtml(event.target.value)} rows={14} spellCheck={false} aria-label="Combined HTML and CSS editor" placeholder="<style>\n.heading { color: #365b80; }\n</style>\n<h2 class=&quot;heading&quot;>Heading</h2>\n<p>Write or paste HTML and CSS together…</p>" />
              )}
              {editorMode === "preview" && (
                <iframe className="submit-preview-frame" title="Content preview" sandbox="" srcDoc={previewDocument} />
              )}
              <p className="submit-type-guidance">HTML and CSS are stored as content only. Scripts, forms, embeds, external resources and unsafe CSS are blocked from the preview and removed or rejected by the server.</p>
            </section>

            <details className="submit-privacy-details">
              <summary>Review the submission privacy notice</summary>
              <p>We process your account identifier, source and destination URLs, anchor text, selected backlink type, the public details you enter, your content and any optional attachment to review and administer this submission.</p>
              <p>If approved, the source URL, destination URL, anchor text and approved public-facing content may appear in Indexingo's public backlink directory. Your account identifier and private storage path are not published.</p>
              <p>Do not include passwords, private contact details or another person's personal information. You can request access, correction, erasure or withdrawal by contacting <a href="mailto:rishabhgoko@gmail.com">our privacy contact</a>. Read the full <a href="/privacy" target="_blank" rel="noopener noreferrer">Privacy Policy</a>.</p>
            </details>
            <label className="submit-privacy-consent">
              <input type="checkbox" checked={privacyConsent} onChange={event => setPrivacyConsent(event.target.checked)} />
              <span>I confirm I have permission to submit this content and file. I understand that source URL, destination URL, anchor text and approved submission details may be displayed publicly. My account contact details and uploaded file remain restricted to authorized reviewers. I have read the <a href="/privacy" target="_blank" rel="noopener noreferrer">Privacy Policy</a>.</span>
            </label>
            <div className="submit-draft-controls">
              <span role="status">{draftStatus || "Drafts are saved locally on this device while signed in."}</span>
              <button type="button" onClick={saveDraftNow}>Save Draft</button>
              <button type="button" onClick={clearDraftNow}>Clear Local Draft</button>
            </div>
            <button className="submit-primary" disabled={!privacyConsent || busy || words > selectedType.maxWords || (selectedType.contentRequired && !content.trim())}>
              {busy ? "Uploading & submitting…" : "Submit for admin approval →"}
            </button>
            {error && <p className="submit-error" role="alert">{error}</p>}
            {message && <p className="submit-success" role="status">{message}</p>}
          </form>
        )}
      </div>
    </main>
  );
}
