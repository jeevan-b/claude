import { useRef, useState } from "react";
import { uploadMaterial } from "../api.js";

export default function UploadForm({ onUploaded }) {
  const [files, setFiles] = useState([]);
  const [title, setTitle] = useState("");
  const [subject, setSubject] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [dragOver, setDragOver] = useState(false);
  const inputRef = useRef(null);

  const addFiles = (fileList) => {
    const images = Array.from(fileList).filter((f) => f.type.startsWith("image/"));
    setFiles((prev) => [...prev, ...images]);
    setError(images.length ? "" : "Please choose image files (photos of pages).");
  };

  const removeFile = (idx) => setFiles((prev) => prev.filter((_, i) => i !== idx));

  const submit = async (e) => {
    e.preventDefault();
    if (!files.length) {
      setError("Add at least one photo first.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const material = await uploadMaterial({ files, title, subject });
      setFiles([]);
      setTitle("");
      setSubject("");
      onUploaded(material);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="upload-card" onSubmit={submit}>
      <h2 className="section-title">Add New Study Material</h2>
      <div
        className={`dropzone ${dragOver ? "dropzone-active" : ""}`}
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragOver(false);
          addFiles(e.dataTransfer.files);
        }}
        onClick={() => inputRef.current?.click()}
      >
        <span className="dropzone-icon">📷</span>
        <p>
          <strong>Tap to choose photos</strong> or drag them here
        </p>
        <p className="muted small">Photos of book pages, notes, or worksheets (JPEG/PNG/WebP)</p>
        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,image/gif,image/webp"
          multiple
          hidden
          onChange={(e) => {
            addFiles(e.target.files);
            e.target.value = "";
          }}
        />
      </div>

      {files.length > 0 && (
        <ul className="file-list">
          {files.map((f, i) => (
            <li key={i}>
              <span className="file-name">{f.name}</span>
              <button type="button" className="btn-remove" onClick={() => removeFile(i)} aria-label={`Remove ${f.name}`}>
                ✕
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="form-row">
        <input
          type="text"
          placeholder="Title (optional — we'll suggest one)"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          maxLength={120}
        />
        <input
          type="text"
          placeholder="Subject (optional)"
          value={subject}
          onChange={(e) => setSubject(e.target.value)}
          maxLength={60}
        />
      </div>

      {error && <div className="alert">{error}</div>}

      <button className="btn btn-primary" disabled={busy}>
        {busy ? "Reading your pages… this can take a minute ⏳" : "Upload & Read 📖"}
      </button>
    </form>
  );
}
