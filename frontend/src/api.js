async function handle(res) {
  if (!res.ok) {
    let detail = `Request failed (${res.status})`;
    try {
      const body = await res.json();
      if (body.detail) detail = typeof body.detail === "string" ? body.detail : JSON.stringify(body.detail);
    } catch {
      /* non-JSON error body */
    }
    throw new Error(detail);
  }
  return res.json();
}

export function listMaterials() {
  return fetch("/api/materials").then(handle);
}

export function getMaterial(id) {
  return fetch(`/api/materials/${id}`).then(handle);
}

export function deleteMaterial(id) {
  return fetch(`/api/materials/${id}`, { method: "DELETE" }).then(handle);
}

export function uploadMaterial({ files, title, subject }) {
  const form = new FormData();
  for (const f of files) form.append("files", f);
  form.append("title", title);
  form.append("subject", subject);
  return fetch("/api/materials", { method: "POST", body: form }).then(handle);
}

export function generateQuiz(materialId, config) {
  return fetch(`/api/materials/${materialId}/quiz`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(config),
  }).then(handle);
}

export function listQuizzes(materialId) {
  return fetch(`/api/materials/${materialId}/quizzes`).then(handle);
}

export function getChatHistory(materialId) {
  return fetch(`/api/materials/${materialId}/chat`).then(handle);
}

export function askDoubt(materialId, question) {
  return fetch(`/api/materials/${materialId}/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ question }),
  }).then(handle);
}

export function clearChat(materialId) {
  return fetch(`/api/materials/${materialId}/chat`, { method: "DELETE" }).then(handle);
}
