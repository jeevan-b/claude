import { useEffect, useState } from "react";
import { deleteMaterial, getMaterial } from "../api.js";
import ContentTab from "./ContentTab.jsx";
import QuizTab from "./QuizTab.jsx";
import ChatTab from "./ChatTab.jsx";

const TABS = [
  { id: "content", label: "📄 Content" },
  { id: "quiz", label: "📝 Quiz" },
  { id: "chat", label: "💬 Ask a Doubt" },
];

export default function MaterialView({ materialId, onDeleted }) {
  const [material, setMaterial] = useState(null);
  const [tab, setTab] = useState("content");
  const [error, setError] = useState("");

  useEffect(() => {
    setMaterial(null);
    getMaterial(materialId)
      .then(setMaterial)
      .catch((e) => setError(e.message));
  }, [materialId]);

  const handleDelete = async () => {
    if (!window.confirm(`Delete "${material.title}" and its quizzes and chats?`)) return;
    try {
      await deleteMaterial(materialId);
      onDeleted();
    } catch (e) {
      setError(e.message);
    }
  };

  if (error) return <div className="alert">{error}</div>;
  if (!material) return <div className="muted">Loading…</div>;

  return (
    <div className="material-view">
      <div className="material-header">
        <div>
          <span className="chip">{material.subject || "General"}</span>
          <h2>{material.title}</h2>
          <p className="muted">{material.summary}</p>
        </div>
        <button className="btn btn-danger-ghost" onClick={handleDelete}>
          🗑 Delete
        </button>
      </div>

      <nav className="tabs" role="tablist">
        {TABS.map((t) => (
          <button
            key={t.id}
            role="tab"
            aria-selected={tab === t.id}
            className={`tab ${tab === t.id ? "tab-active" : ""}`}
            onClick={() => setTab(t.id)}
          >
            {t.label}
          </button>
        ))}
      </nav>

      {tab === "content" && <ContentTab material={material} />}
      {tab === "quiz" && <QuizTab materialId={materialId} />}
      {tab === "chat" && <ChatTab materialId={materialId} />}
    </div>
  );
}
