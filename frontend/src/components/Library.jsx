import { useEffect, useState } from "react";
import { listMaterials } from "../api.js";
import UploadForm from "./UploadForm.jsx";

export default function Library({ onOpen }) {
  const [materials, setMaterials] = useState(null);
  const [error, setError] = useState("");

  const refresh = () => {
    listMaterials()
      .then(setMaterials)
      .catch((e) => setError(e.message));
  };

  useEffect(refresh, []);

  return (
    <div className="library">
      <UploadForm onUploaded={(m) => onOpen(m.id)} />

      <h2 className="section-title">My Study Materials</h2>
      {error && <div className="alert">{error}</div>}
      {materials === null && !error && <div className="muted">Loading…</div>}
      {materials && materials.length === 0 && (
        <div className="empty-state">
          Nothing here yet! Upload photos of a book page or notes above to get started. 🚀
        </div>
      )}
      <div className="card-grid">
        {materials?.map((m) => (
          <button key={m.id} className="material-card" onClick={() => onOpen(m.id)}>
            <div className="material-card-top">
              <span className="chip">{m.subject || "General"}</span>
              <span className="muted small">
                {m.page_count} page{m.page_count === 1 ? "" : "s"}
              </span>
            </div>
            <h3>{m.title}</h3>
            <p className="muted">{m.summary}</p>
          </button>
        ))}
      </div>
    </div>
  );
}
