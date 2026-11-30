import { AuthProvider, useAuth } from "../context/AuthContext";
import AuthPage from "./AuthPage";
import App from "../App";

function AppContent() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div
        style={{
          minHeight: "100vh",
          display: "grid",
          placeItems: "center",
          background: "#080a0f",
          color: "#f7b538",
          fontSize: "14px",
        }}
      >
        Loading Qelvaris...
      </div>
    );
  }

  if (!user) {
    return <AuthPage />;
  }

  return <App />;
}

export default function RootApp() {
  return (
    <AuthProvider>
      <AppContent />
    </AuthProvider>
  );
}