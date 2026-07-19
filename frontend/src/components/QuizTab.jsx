import { useEffect, useState } from "react";
import { generateQuiz, listQuizzes } from "../api.js";

const TYPE_OPTIONS = [
  { id: "multiple_choice", label: "Multiple choice" },
  { id: "true_false", label: "True / False" },
  { id: "short_answer", label: "Short answer" },
];

export default function QuizTab({ materialId }) {
  const [pastQuizzes, setPastQuizzes] = useState([]);
  const [quiz, setQuiz] = useState(null); // the quiz being taken
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  // config
  const [numQuestions, setNumQuestions] = useState(5);
  const [difficulty, setDifficulty] = useState("medium");
  const [types, setTypes] = useState(["multiple_choice", "true_false"]);

  useEffect(() => {
    listQuizzes(materialId).then(setPastQuizzes).catch(() => {});
  }, [materialId]);

  const toggleType = (id) =>
    setTypes((prev) => (prev.includes(id) ? prev.filter((t) => t !== id) : [...prev, id]));

  const create = async () => {
    if (!types.length) {
      setError("Pick at least one question type.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const q = await generateQuiz(materialId, {
        num_questions: numQuestions,
        difficulty,
        question_types: types,
      });
      setQuiz(q);
      setPastQuizzes((prev) => [q, ...prev]);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  if (quiz) {
    return <QuizRunner quiz={quiz} onExit={() => setQuiz(null)} />;
  }

  return (
    <section className="panel">
      <h3>Create a New Quiz</h3>
      <div className="quiz-config">
        <label>
          Questions
          <select value={numQuestions} onChange={(e) => setNumQuestions(Number(e.target.value))}>
            {[3, 5, 8, 10, 15, 20].map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </label>
        <label>
          Difficulty
          <select value={difficulty} onChange={(e) => setDifficulty(e.target.value)}>
            <option value="easy">Easy 🙂</option>
            <option value="medium">Medium 💪</option>
            <option value="hard">Hard 🔥</option>
          </select>
        </label>
        <fieldset className="type-picker">
          <legend>Question types</legend>
          {TYPE_OPTIONS.map((t) => (
            <label key={t.id} className="checkbox">
              <input type="checkbox" checked={types.includes(t.id)} onChange={() => toggleType(t.id)} />
              {t.label}
            </label>
          ))}
        </fieldset>
      </div>
      {error && <div className="alert">{error}</div>}
      <button className="btn btn-primary" onClick={create} disabled={busy}>
        {busy ? "Writing your quiz… ⏳" : "Generate Quiz ✨"}
      </button>

      {pastQuizzes.length > 0 && (
        <>
          <h3 className="section-title">Past Quizzes</h3>
          <ul className="past-quizzes">
            {pastQuizzes.map((q) => (
              <li key={q.id}>
                <span>
                  {q.questions.length} questions · {q.config.difficulty} ·{" "}
                  <span className="muted small">{q.created_at}</span>
                </span>
                <button className="btn btn-ghost" onClick={() => setQuiz(q)}>
                  Retake ↻
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

function QuizRunner({ quiz, onExit }) {
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState({}); // index -> chosen string
  const [revealed, setRevealed] = useState({}); // index -> bool (short answer self-check)
  const [selfMarks, setSelfMarks] = useState({}); // index -> bool
  const [finished, setFinished] = useState(false);
  const [shortInput, setShortInput] = useState("");

  const questions = quiz.questions;
  const q = questions[index];
  const answered = answers[index] !== undefined;

  const choose = (option) => {
    if (answered) return;
    setAnswers((prev) => ({ ...prev, [index]: option }));
  };

  const submitShort = () => {
    if (!shortInput.trim()) return;
    setAnswers((prev) => ({ ...prev, [index]: shortInput.trim() }));
    setRevealed((prev) => ({ ...prev, [index]: true }));
  };

  const next = () => {
    setShortInput("");
    if (index + 1 < questions.length) setIndex(index + 1);
    else setFinished(true);
  };

  const isCorrect = (i) => {
    const question = questions[i];
    if (question.type === "short_answer") return !!selfMarks[i];
    return answers[i] === question.correct_answer;
  };

  if (finished) {
    const score = questions.reduce((acc, _, i) => acc + (isCorrect(i) ? 1 : 0), 0);
    const pct = Math.round((score / questions.length) * 100);
    return (
      <section className="panel quiz-result">
        <h3>
          {pct >= 80 ? "🌟 Amazing!" : pct >= 50 ? "👍 Good job!" : "💪 Keep practicing!"}
        </h3>
        <p className="score">
          You scored {score} / {questions.length}
        </p>
        <ol className="review-list">
          {questions.map((question, i) => (
            <li key={i} className={isCorrect(i) ? "correct" : "incorrect"}>
              <p className="review-q">{question.question}</p>
              <p>
                Your answer: <strong>{answers[i] ?? "—"}</strong>
                {!isCorrect(i) && (
                  <>
                    {" · "}Correct: <strong>{question.correct_answer}</strong>
                  </>
                )}
              </p>
              <p className="muted small">{question.explanation}</p>
            </li>
          ))}
        </ol>
        <button className="btn btn-primary" onClick={onExit}>
          Done
        </button>
      </section>
    );
  }

  return (
    <section className="panel">
      <div className="quiz-progress">
        <button className="btn btn-ghost" onClick={onExit}>
          ← Quit
        </button>
        <span>
          Question {index + 1} of {questions.length}
        </span>
      </div>
      <h3 className="question-text">{q.question}</h3>

      {q.type !== "short_answer" && (
        <div className="options">
          {q.options.map((opt) => {
            let cls = "option";
            if (answered) {
              if (opt === q.correct_answer) cls += " option-correct";
              else if (opt === answers[index]) cls += " option-wrong";
            }
            return (
              <button key={opt} className={cls} onClick={() => choose(opt)} disabled={answered}>
                {opt}
              </button>
            );
          })}
        </div>
      )}

      {q.type === "short_answer" && !answered && (
        <div className="short-answer">
          <textarea
            rows={3}
            placeholder="Type your answer…"
            value={shortInput}
            onChange={(e) => setShortInput(e.target.value)}
          />
          <button className="btn btn-primary" onClick={submitShort}>
            Check Answer
          </button>
        </div>
      )}

      {q.type === "short_answer" && revealed[index] && (
        <div className="self-check">
          <p>
            <strong>Your answer:</strong> {answers[index]}
          </p>
          <p>
            <strong>Model answer:</strong> {q.correct_answer}
          </p>
          <p className="muted small">{q.explanation}</p>
          {selfMarks[index] === undefined ? (
            <div className="self-check-buttons">
              <span>Did you get it right?</span>
              <button
                className="btn btn-ghost"
                onClick={() => setSelfMarks((p) => ({ ...p, [index]: true }))}
              >
                ✅ Yes
              </button>
              <button
                className="btn btn-ghost"
                onClick={() => setSelfMarks((p) => ({ ...p, [index]: false }))}
              >
                ❌ Not quite
              </button>
            </div>
          ) : (
            <button className="btn btn-primary" onClick={next}>
              {index + 1 < questions.length ? "Next →" : "See Results 🎉"}
            </button>
          )}
        </div>
      )}

      {q.type !== "short_answer" && answered && (
        <div className="feedback">
          <p className={answers[index] === q.correct_answer ? "feedback-good" : "feedback-bad"}>
            {answers[index] === q.correct_answer ? "✅ Correct!" : "❌ Not quite."}
          </p>
          <p className="muted small">{q.explanation}</p>
          <button className="btn btn-primary" onClick={next}>
            {index + 1 < questions.length ? "Next →" : "See Results 🎉"}
          </button>
        </div>
      )}
    </section>
  );
}
