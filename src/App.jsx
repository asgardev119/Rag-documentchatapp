
import { useEffect, useState } from "react";

const API = "https://rag-documentchatappp.vercel.app/api";

export default function App() {
  const [user, setUser] = useState(
    JSON.parse(localStorage.getItem("ragUser") || "null")
  );

  const [mode, setMode] = useState("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const [files, setFiles] = useState([]);
  const [documents, setDocuments] = useState([]);
  const [question, setQuestion] = useState("");
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");

  // Local demo signup/login
  async function handleAuth(e) {
    e.preventDefault();
    setError("");

    if (!email || !password) {
      return setError("Enter email and password");
    }

    const users = JSON.parse(
      localStorage.getItem("ragUsers") || "{}"
    );

    const hash = await crypto.subtle.digest(
      "SHA-256",
      new TextEncoder().encode(password)
    );

    const passwordHash = Array.from(new Uint8Array(hash))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");

    if (mode === "signup") {
      if (users[email]) {
        return setError("Account already exists. Please login.");
      }

      users[email] = passwordHash;
      localStorage.setItem("ragUsers", JSON.stringify(users));
    } else {
      if (users[email] !== passwordHash) {
        return setError("Invalid email or password");
      }
    }

    const currentUser = { email };
    localStorage.setItem("ragUser", JSON.stringify(currentUser));
    setUser(currentUser);
  }

  function logout() {
    localStorage.removeItem("ragUser");
    setUser(null);
    setMessages([]);
    setDocuments([]);
    setFiles([]);
  }

  // Load saved PDFs from backend
  async function loadDocuments() {
    try {
      const res = await fetch(`${API}/documents`);
      const data = await res.json();

      if (!res.ok) throw new Error(data.error);

      setDocuments(data.documents || []);
    } catch (err) {
      setError(err.message || "Cannot connect to backend");
    }
  }

  useEffect(() => {
    if (user) loadDocuments();
  }, [user]);

  // Upload PDFs
  async function uploadPDFs(e) {
    e.preventDefault();

    if (!files.length) {
      return setError("Please select PDF files");
    }

    setUploading(true);
    setError("");

    try {
      const formData = new FormData();

      files.forEach((file) => {
        formData.append("pdfs", file);
      });

      const res = await fetch(`${API}/documents`, {
        method: "POST",
        body: formData,
      });

      const data = await res.json();

      if (!res.ok) throw new Error(data.error);

      setFiles([]);
      document.getElementById("pdfInput").value = "";

      await loadDocuments();

      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: `${data.uploadedDocuments.length} PDF(s) uploaded successfully! You can now ask questions.`,
        },
      ]);
    } catch (err) {
      setError(err.message || "PDF upload failed");
    } finally {
      setUploading(false);
    }
  }

  // Ask questions from all uploaded PDFs
  async function askQuestion(e) {
    e.preventDefault();

    if (!question.trim()) return;

    const userQuestion = question.trim();

    setMessages((prev) => [
      ...prev,
      { role: "user", content: userQuestion },
    ]);

    setQuestion("");
    setLoading(true);
    setError("");

    try {
      const res = await fetch(`${API}/chat`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          question: userQuestion,
        }),
      });

      const data = await res.json();

      if (!res.ok) throw new Error(data.error);

      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: data.answer,
          sources: data.sources || [],
        },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: err.message || "Something went wrong",
        },
      ]);
    } finally {
      setLoading(false);
    }
  }

  // Delete a PDF
  async function deleteDocument(id) {
    if (!window.confirm("Delete this PDF?")) return;

    try {
      const res = await fetch(`${API}/documents/${id}`, {
        method: "DELETE",
      });

      const data = await res.json();

      if (!res.ok) throw new Error(data.error);

      loadDocuments();
    } catch (err) {
      setError(err.message);
    }
  }

  // Authentication screen
  if (!user) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center p-4">
        <form
          onSubmit={handleAuth}
          className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-2xl p-8 shadow-xl"
        >
          <div className="text-center mb-8">
            <div className="text-4xl mb-3">📚</div>
            <h1 className="text-2xl font-bold text-white">
              PDF RAG Assistant
            </h1>
            <p className="text-slate-400 mt-2 text-sm">
              Chat with your PDF documents
            </p>
          </div>

          <h2 className="text-xl font-semibold text-white mb-5">
            {mode === "login" ? "Welcome Back" : "Create Account"}
          </h2>

          <input
            type="email"
            placeholder="Email address"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full mb-4 p-3 rounded-lg bg-slate-800 text-white border border-slate-700 outline-none focus:border-blue-500"
          />

          <input
            type="password"
            placeholder="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full mb-4 p-3 rounded-lg bg-slate-800 text-white border border-slate-700 outline-none focus:border-blue-500"
          />

          {error && (
            <p className="text-red-400 text-sm mb-4">{error}</p>
          )}

          <button className="w-full bg-blue-600 hover:bg-blue-700 text-white p-3 rounded-lg font-semibold">
            {mode === "login" ? "Login" : "Sign Up"}
          </button>

          <p className="text-center text-slate-400 text-sm mt-6">
            {mode === "login"
              ? "Don't have an account?"
              : "Already have an account?"}

            <button
              type="button"
              onClick={() => {
                setMode(mode === "login" ? "signup" : "login");
                setError("");
              }}
              className="text-blue-400 ml-2 font-semibold"
            >
              {mode === "login" ? "Sign Up" : "Login"}
            </button>
          </p>
        </form>
      </div>
    );
  }

  // Main application
  return (
    <div className="min-h-screen bg-slate-950 text-white">
      <header className="border-b border-slate-800 bg-slate-900 px-5 py-4">
        <div className="max-w-7xl mx-auto flex justify-between items-center gap-3">
          <div>
            <h1 className="text-xl font-bold">
              📚 PDF RAG Assistant
            </h1>
            <p className="text-xs text-slate-400 mt-1">
              Upload once, ask anytime
            </p>
          </div>

          <div className="flex items-center gap-3">
            <span className="hidden sm:block text-sm text-slate-400">
              {user.email}
            </span>
            <button
              onClick={logout}
              className="bg-red-600 hover:bg-red-700 px-4 py-2 rounded-lg text-sm"
            >
              Logout
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto p-4 md:p-6 grid md:grid-cols-3 gap-6">
        {/* Upload and document section */}
        <aside className="md:col-span-1 space-y-5">
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
            <h2 className="font-semibold text-lg mb-4">
              Upload PDF
            </h2>

            <form onSubmit={uploadPDFs}>
              <label className="block border-2 border-dashed border-slate-700 hover:border-blue-500 rounded-xl p-6 text-center cursor-pointer">
                <div className="text-3xl mb-2">📄</div>
                <p className="text-sm text-slate-300">
                  Select PDF documents
                </p>
                <p className="text-xs text-slate-500 mt-1">
                  Maximum 10 MB per file
                </p>

                <input
                  id="pdfInput"
                  type="file"
                  accept="application/pdf"
                  multiple
                  onChange={(e) =>
                    setFiles(Array.from(e.target.files || []))
                  }
                  className="hidden"
                />
              </label>

              {files.length > 0 && (
                <div className="mt-3 space-y-2">
                  {files.map((file, index) => (
                    <p
                      key={index}
                      className="text-xs text-slate-300 truncate"
                    >
                      📎 {file.name}
                    </p>
                  ))}
                </div>
              )}

              <button
                disabled={uploading || !files.length}
                className="w-full mt-4 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 p-3 rounded-lg font-semibold"
              >
                {uploading ? "Uploading..." : "Upload Documents"}
              </button>
            </form>
          </div>

          <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
            <div className="flex justify-between items-center mb-4">
              <h2 className="font-semibold">My Documents</h2>
              <span className="text-xs bg-blue-600 px-2 py-1 rounded-full">
                {documents.length}
              </span>
            </div>

            {documents.length === 0 ? (
              <p className="text-sm text-slate-500">
                No PDFs uploaded yet.
              </p>
            ) : (
              <div className="space-y-3">
                {documents.map((doc) => (
                  <div
                    key={doc.id}
                    className="flex items-center justify-between gap-2 bg-slate-800 p-3 rounded-lg"
                  >
                    <div className="min-w-0">
                      <p className="text-sm truncate">
                        📄 {doc.name}
                      </p>
                      <p className="text-xs text-slate-500 mt-1">
                        {doc.totalChunks} chunks
                      </p>
                    </div>

                    <button
                      onClick={() => deleteDocument(doc.id)}
                      className="text-red-400 hover:text-red-300 text-xs"
                    >
                      Delete
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {error && (
            <p className="text-sm text-red-400 break-words">
              {error}
            </p>
          )}
        </aside>

        {/* Chat section */}
        <section className="md:col-span-2 bg-slate-900 border border-slate-800 rounded-xl flex flex-col min-h-[650px]">
          <div className="p-5 border-b border-slate-800">
            <h2 className="text-lg font-semibold">
              Chat with your PDFs
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              Answers are generated from your uploaded documents.
            </p>
          </div>

          <div className="flex-1 p-5 space-y-5 overflow-y-auto max-h-[550px]">
            {messages.length === 0 && (
              <div className="text-center mt-24">
                <div className="text-5xl mb-4">💬</div>
                <h3 className="font-semibold text-slate-200">
                  Ask anything about your PDFs
                </h3>
                <p className="text-sm text-slate-500 mt-2">
                  Upload your documents and start chatting.
                </p>
              </div>
            )}

            {messages.map((msg, index) => (
              <div
                key={index}
                className={`flex ${
                  msg.role === "user"
                    ? "justify-end"
                    : "justify-start"
                }`}
              >
                <div
                  className={`max-w-[90%] rounded-xl p-4 ${
                    msg.role === "user"
                      ? "bg-blue-600"
                      : "bg-slate-800"
                  }`}
                >
                  <p className="text-sm whitespace-pre-wrap break-words">
                    {msg.content}
                  </p>

                  {msg.sources?.length > 0 && (
                    <div className="mt-4 border-t border-slate-600 pt-3">
                      <p className="text-xs font-semibold text-blue-300 mb-2">
                        Sources
                      </p>

                      {msg.sources.map((source, i) => (
                        <div
                          key={i}
                          className="mb-3 text-xs text-slate-300"
                        >
                          <p className="text-blue-200 font-medium">
                            {source.documentName}
                          </p>
                          <p className="text-slate-400 mt-1">
                            Similarity: {source.similarity}
                          </p>
                          <p className="mt-1 line-clamp-4">
                            {source.text}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ))}

            {loading && (
              <div className="text-sm text-blue-300 animate-pulse">
                Searching PDFs and generating answer...
              </div>
            )}
          </div>

          <form
            onSubmit={askQuestion}
            className="p-4 border-t border-slate-800 flex gap-2"
          >
            <input
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="Ask a question about your PDFs..."
              className="flex-1 min-w-0 bg-slate-800 border border-slate-700 rounded-lg px-4 py-3 text-sm outline-none focus:border-blue-500"
            />

            <button
              disabled={loading || !question.trim()}
              className="bg-blue-600 hover:bg-blue-700 disabled:opacity-50 px-5 rounded-lg font-semibold"
            >
              Send
            </button>
          </form>
        </section>
      </main>
    </div>
  );
}
