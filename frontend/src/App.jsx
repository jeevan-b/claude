import { useState } from "react";
import Library from "./components/Library.jsx";
import MaterialView from "./components/MaterialView.jsx";

export default function App() {
  const [selectedId, setSelectedId] = useState(null);

  return (
    <div className="app">
      <header className="app-header">
        <button className="brand" onClick={() => setSelectedId(null)}>
          📚 Study Buddy
        </button>
        {selectedId && (
          <button className="btn btn-ghost" onClick={() => setSelectedId(null)}>
            ← My Library
          </button>
        )}
      </header>
      <main className="app-main">
        {selectedId === null ? (
          <Library onOpen={setSelectedId} />
        ) : (
          <MaterialView materialId={selectedId} onDeleted={() => setSelectedId(null)} />
        )}
      </main>
    </div>
  );
}
