import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { api } from "./api";
import { LoginForm } from "@/components/login-form";
import { Chat } from "./Chat";
import "./index.css";
import "./style.css";

function App() {
  const [email, setEmail] = useState<string | null | undefined>(undefined);
  useEffect(() => {
    api<{ email: string }>("/me").then((user) => setEmail(user.email), () => setEmail(null));
  }, []);

  if (email === undefined) {
    return (
      <main className="flex min-h-svh items-center justify-center bg-background p-6 font-sans">
        <p role="status">로그인 상태 확인 중…</p>
      </main>
    );
  }
  if (!email) {
    return (
      <main className="flex min-h-svh w-full items-center justify-center bg-background p-6 font-sans md:p-10">
        <div className="w-full max-w-sm">
          <LoginForm onLogin={setEmail} />
        </div>
      </main>
    );
  }
  return <Chat email={email} onLogout={() => setEmail(null)} />;
}

createRoot(document.getElementById("root")!).render(<App />);
