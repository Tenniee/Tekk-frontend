import { useState, useEffect } from "react";
import { AppProvider, useApp } from "./context/AppContext";
import AuthScreen from "./screens/AuthScreen";
import SearchScreen from "./screens/SearchScreen";
import ResultsScreen from "./screens/ResultScreen";
import NavigateScreen from "./screens/NavigateScreen";
import AddRouteScreen from "./screens/AddRouteScreen";
import AdminRoutesScreen from "./screens/AdminRoutesScreen";
import BrowseScreen from "./screens/BrowseScreen";
import { C } from "./components/ui";
 
const NAV_ITEMS = [
  { id: "search", label: "Search", icon: SearchIcon },
  { id: "add",    label: "Add Route", icon: PlusIcon },
  { id: "browse", label: "Browse", icon: GridIcon },
];
 
function Shell() {
  const { state, dispatch } = useApp();
  const { screen } = state;
  const isNavScreen = screen === "navigate";
 
  // Auth state
  const [authed, setAuthed] = useState(true);
  const [user, setUser]     = useState(null);

  // Hidden admin editor: open it by adding #admin to the address (e.g. http://localhost:5173/#admin)
  const [adminOpen, setAdminOpen] = useState(() => window.location.hash === "#admin");
  useEffect(() => {
    const onHash = () => setAdminOpen(window.location.hash === "#admin");
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);
  const closeAdmin = () => { if (window.location.hash === "#admin") window.location.hash = ""; };
 
  useEffect(() => {
    const token = localStorage.getItem("trekkng_token");
    const stored = localStorage.getItem("trekkng_user");
    if (token && stored) {
      setAuthed(true);
      setUser(JSON.parse(stored));
    }
  }, []);
 
  const handleAuthSuccess = (token, userData) => {
    setAuthed(true);
    setUser(userData);
    dispatch({ type: "SET_USER", user: userData });
  };
 
  const handleLogout = () => {
    localStorage.removeItem("trekkng_token");
    localStorage.removeItem("trekkng_user");
    setAuthed(false);
    setUser(null);
  };
 
  // Show auth screen until logged in
  if (!authed) {
    return <AuthScreen onSuccess={handleAuthSuccess} />;
  }
 
  return (
    <div style={{ minHeight: "100vh", background: C.bg, color: C.textPri, display: "flex", justifyContent: "center", fontFamily: "'DM Sans', sans-serif" }}>
      <div style={{ width: "100%", maxWidth: 430, minHeight: "100vh", background: C.bg, display: "flex", flexDirection: "column", position: "relative" }}>
 
        {/* Header */}
        {!isNavScreen && (
          <div style={{ padding: "1rem 1rem 0.8rem", display: "flex", alignItems: "center", gap: 10, borderBottom: `1px solid ${C.border}`, flexShrink: 0 }}>
            <div style={{ width: 32, height: 32, background: C.green, borderRadius: 9, display: "flex", alignItems: "center", justifyContent: "center" }}>
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke={C.bg} strokeWidth="2.5" strokeLinecap="round">
                <path d="M3 12h18M12 3l9 9-9 9" />
              </svg>
            </div>
            <div style={{ fontFamily: "'Space Mono', monospace", fontWeight: 700, fontSize: 17, color: C.textPri }}>
              Trekk<span style={{ color: C.green }}>NG</span>
            </div>
            <div style={{ marginLeft: "auto", display: "flex", alignItems: "center", gap: 10 }}>
              {user?.display_name && (
                <div style={{ fontSize: 12, color: C.textSec }}>
                  {user.display_name}
                </div>
              )}
              <button onClick={handleLogout} style={{
                background: "none", border: `1px solid ${C.border}`,
                borderRadius: 8, padding: "4px 10px",
                fontSize: 11, color: C.textMuted, cursor: "pointer",
                fontFamily: "'Space Mono', monospace",
              }}>
                LOGOUT
              </button>
            </div>
          </div>
        )}
 
        {/* Screen content */}
        <div style={{ flex: 1, overflowY: "auto", paddingBottom: isNavScreen ? 0 : "70px" }}>
          {adminOpen ? (
            <>
              <button onClick={closeAdmin} style={{ background: "none", border: "none", color: C.textSec, fontSize: 12, cursor: "pointer", padding: "0.8rem 1rem 0" }}>
                ← Back to app
              </button>
              <AdminRoutesScreen />
            </>
          ) : (
            <>
            {screen === "search"   && <SearchScreen />}
            {screen === "results"  && <ResultsScreen />}
            {screen === "navigate" && <NavigateScreen />}
            {screen === "add"      && <AddRouteScreen />}
            {screen === "browse"   && <BrowseScreen />}
            </>
          )}
        </div>
 
        {/* Bottom nav */}
        {!isNavScreen && (
          <div style={{
            position: "fixed", bottom: 0, left: "50%", transform: "translateX(-50%)",
            width: "100%", maxWidth: 430,
            background: C.bgDeep, borderTop: `1px solid ${C.border}`,
            display: "flex", zIndex: 50,
          }}>
            {NAV_ITEMS.map(item => {
              const active = !adminOpen && (screen === item.id || (item.id === "search" && screen === "results"));
              return (
                <button key={item.id} onClick={() => { closeAdmin(); dispatch({ type: "SET_SCREEN", screen: item.id }); }} style={{
                  flex: 1, padding: "0.6rem 0 0.8rem", background: "none", border: "none",
                  cursor: "pointer", display: "flex", flexDirection: "column", alignItems: "center", gap: 4,
                }}>
                  <item.icon active={active} />
                  <span style={{ fontSize: 10, fontWeight: 600, color: active ? C.green : C.textMuted, fontFamily: "'Space Mono', monospace", letterSpacing: "0.04em" }}>
                    {item.label.toUpperCase()}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>
 
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Space+Mono:wght@400;700&family=DM+Sans:wght@400;500;600&display=swap');
        * { box-sizing: border-box; margin: 0; padding: 0; }
        body { background: ${C.bg}; }
        input, button { font-family: 'DM Sans', sans-serif; }
        ::-webkit-scrollbar { display: none; }
        input[type=number]::-webkit-inner-spin-button { -webkit-appearance: none; }
      `}</style>
    </div>
  );
}
 
function SearchIcon({ active }) {
  return <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke={active ? C.green : C.textMuted} strokeWidth="2" strokeLinecap="round"><circle cx="11" cy="11" r="8" /><path d="M21 21l-4.35-4.35" /></svg>;
}
function PlusIcon({ active }) {
  return <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke={active ? C.green : C.textMuted} strokeWidth="2" strokeLinecap="round"><circle cx="12" cy="12" r="9" /><path d="M12 8v8M8 12h8" /></svg>;
}
function GridIcon({ active }) {
  return <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke={active ? C.green : C.textMuted} strokeWidth="2" strokeLinecap="round"><rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" /><rect x="14" y="14" width="7" height="7" rx="1" /></svg>;
}
 
export default function App() {
  return <AppProvider><Shell /></AppProvider>;
}