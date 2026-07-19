import { useEffect, useRef, useState } from "react";
import { askDoubt, clearChat, getChatHistory } from "../api.js";

export default function ChatTab({ materialId }) {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const bottomRef = useRef(null);

  useEffect(() => {
    getChatHistory(materialId)
      .then(setMessages)
      .catch((e) => setError(e.message));
  }, [materialId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, busy]);

  const send = async (e) => {
    e.preventDefault();
    const question = input.trim();
    if (!question || busy) return;
    setInput("");
    setError("");
    setMessages((prev) => [...prev, { role: "user", content: question }]);
    setBusy(true);
    try {
      const { answer } = await askDoubt(materialId, question);
      setMessages((prev) => [...prev, { role: "assistant", content: answer }]);
    } catch (err) {
      setError(err.message);
      setMessages((prev) => prev.slice(0, -1)); // roll back optimistic user message
      setInput(question);
    } finally {
      setBusy(false);
    }
  };

  const reset = async () => {
    if (!window.confirm("Clear this conversation?")) return;
    try {
      await clearChat(materialId);
      setMessages([]);
    } catch (e) {
      setError(e.message);
    }
  };

  return (
    <section className="panel chat-panel">
      <div className="chat-toolbar">
        <p className="muted small">
          Ask anything about this material — or beyond it! Your tutor is happy to explain. 😊
        </p>
        {messages.length > 0 && (
          <button className="btn btn-ghost" onClick={reset}>
            Clear chat
          </button>
        )}
      </div>

      <div className="chat-messages">
        {messages.length === 0 && !busy && (
          <div className="empty-state">
            No questions yet. Try: <em>"Can you explain this in a simpler way?"</em>
          </div>
        )}
        {messages.map((m, i) => (
          <div key={i} className={`bubble ${m.role === "user" ? "bubble-user" : "bubble-assistant"}`}>
            {m.content}
          </div>
        ))}
        {busy && <div className="bubble bubble-assistant bubble-typing">Thinking… 🤔</div>}
        <div ref={bottomRef} />
      </div>

      {error && <div className="alert">{error}</div>}

      <form className="chat-input" onSubmit={send}>
        <input
          type="text"
          placeholder="Type your question…"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          maxLength={4000}
        />
        <button className="btn btn-primary" disabled={busy || !input.trim()}>
          Ask
        </button>
      </form>
    </section>
  );
}
