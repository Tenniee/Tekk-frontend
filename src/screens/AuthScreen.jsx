import { useState, useRef, useEffect } from "react";
import { requestOTP, verifyOTP } from "../api/auth";
import { C, GreenButton, ErrorBanner, Spinner } from "../components/ui";
 
/**
 * AuthScreen
 * Two-step auth flow:
 * 1. Enter phone number
 * 2. Enter 6-digit OTP
 *
 * onSuccess(token, user) — called when auth is complete
 */
export default function AuthScreen({ onSuccess }) {
  const [step, setStep]             = useState("phone"); // phone | otp | name
  const [phone, setPhone]           = useState("");
  const [displayName, setName]      = useState("");
  const [otp, setOtp]               = useState(["", "", "", "", "", ""]);
  const [loading, setLoading]       = useState(false);
  const [error, setError]           = useState(null);
  const [resendTimer, setResendTimer] = useState(0);
  const inputRefs                   = useRef([]);
  const timerRef                    = useRef(null);
 
  // Countdown timer for resend
  useEffect(() => {
    if (resendTimer > 0) {
      timerRef.current = setTimeout(() => setResendTimer(t => t - 1), 1000);
    }
    return () => clearTimeout(timerRef.current);
  }, [resendTimer]);
 
  const handleRequestOTP = async () => {
    setError(null);
    if (!phone.trim()) { setError("Enter your phone number"); return; }
    setLoading(true);
    try {
      await requestOTP(phone.trim());
      setStep("otp");
      setResendTimer(60);
      setTimeout(() => inputRefs.current[0]?.focus(), 100);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };
 
  const handleOtpChange = (i, val) => {
    // Only allow digits
    const digit = val.replace(/\D/g, "").slice(-1);
    const next = [...otp];
    next[i] = digit;
    setOtp(next);
    // Auto advance to next box
    if (digit && i < 5) inputRefs.current[i + 1]?.focus();
    // Auto submit when all filled
    if (digit && i === 5 && next.every(d => d)) {
      handleVerifyOTP(next.join(""));
    }
  };
 
  const handleOtpKeyDown = (i, e) => {
    if (e.key === "Backspace" && !otp[i] && i > 0) {
      inputRefs.current[i - 1]?.focus();
    }
  };
 
  // Handle paste into OTP boxes
  const handleOtpPaste = (e) => {
    e.preventDefault();
    const pasted = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6);
    if (pasted.length === 6) {
      setOtp(pasted.split(""));
      handleVerifyOTP(pasted);
    }
  };
 
  const handleVerifyOTP = async (code) => {
    setError(null);
    setLoading(true);
    try {
      const data = await verifyOTP(phone.trim(), code, displayName || null);
      // Store token
      localStorage.setItem("trekkng_token", data.access_token);
      localStorage.setItem("trekkng_user", JSON.stringify({
        id: data.user_id,
        phone: data.phone,
        display_name: data.display_name,
      }));
      onSuccess(data.access_token, data);
    } catch (err) {
      setError(err.message);
      setOtp(["", "", "", "", "", ""]);
      setTimeout(() => inputRefs.current[0]?.focus(), 100);
    } finally {
      setLoading(false);
    }
  };
 
  const handleResend = async () => {
    if (resendTimer > 0) return;
    setError(null);
    setOtp(["", "", "", "", "", ""]);
    setLoading(true);
    try {
      await requestOTP(phone.trim());
      setResendTimer(60);
      setTimeout(() => inputRefs.current[0]?.focus(), 100);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };
 
  return (
    <div style={{
      minHeight: "100vh", background: C.bg,
      display: "flex", flexDirection: "column",
      alignItems: "center", justifyContent: "center",
      padding: "2rem 1.5rem",
      fontFamily: "'DM Sans', sans-serif",
    }}>
      <style>{`@import url('https://fonts.googleapis.com/css2?family=Space+Mono:wght@400;700&family=DM+Sans:wght@400;500;600&display=swap');`}</style>
 
      {/* Logo */}
      <div style={{ marginBottom: "2rem", textAlign: "center" }}>
        <div style={{
          width: 52, height: 52, background: C.green,
          borderRadius: 14, display: "flex", alignItems: "center",
          justifyContent: "center", margin: "0 auto 1rem",
          boxShadow: `0 0 24px ${C.green}40`,
        }}>
          <svg width="26" height="26" viewBox="0 0 24 24" fill="none"
            stroke={C.bg} strokeWidth="2.5" strokeLinecap="round">
            <path d="M3 12h18M12 3l9 9-9 9" />
          </svg>
        </div>
        <div style={{ fontFamily: "'Space Mono', monospace", fontWeight: 700, fontSize: 22, color: C.textPri }}>
          Trekk<span style={{ color: C.green }}>NG</span>
        </div>
        <div style={{ fontSize: 13, color: C.textSec, marginTop: 4 }}>
          Lagos public transit guide
        </div>
      </div>
 
      {/* Card */}
      <div style={{
        width: "100%", maxWidth: 360,
        background: C.bgCard,
        border: `1px solid ${C.border}`,
        borderRadius: 18, padding: "1.5rem",
      }}>
 
        {/* ── Step 1: Phone number ── */}
        {step === "phone" && (
          <>
            <div style={{ fontFamily: "'Space Mono', monospace", fontSize: 15, fontWeight: 700, color: C.textPri, marginBottom: 6 }}>
              Enter your number
            </div>
            <div style={{ fontSize: 13, color: C.textSec, marginBottom: "1.25rem" }}>
              We'll send a verification code via SMS
            </div>
 
            {/* Optional display name */}
            <div style={{ marginBottom: "0.75rem" }}>
              <label style={{ fontSize: 12, color: C.textMuted, display: "block", marginBottom: 4, fontFamily: "'Space Mono', monospace", letterSpacing: "0.06em", textTransform: "uppercase" }}>
                Your name (optional)
              </label>
              <input
                value={displayName}
                onChange={e => setName(e.target.value)}
                placeholder="e.g. Tunde"
                style={{
                  width: "100%", padding: "10px 12px",
                  background: C.bg, border: `1px solid ${C.border}`,
                  borderRadius: 10, fontSize: 14, color: C.textPri,
                  outline: "none", fontFamily: "'DM Sans', sans-serif",
                }}
              />
            </div>
 
            <div style={{ marginBottom: "1rem" }}>
              <label style={{ fontSize: 12, color: C.textMuted, display: "block", marginBottom: 4, fontFamily: "'Space Mono', monospace", letterSpacing: "0.06em", textTransform: "uppercase" }}>
                Phone number
              </label>
              <div style={{
                display: "flex", alignItems: "center",
                background: C.bg, border: `1px solid ${C.border}`,
                borderRadius: 10, overflow: "hidden",
              }}>
                <div style={{
                  padding: "10px 12px", fontSize: 14,
                  color: C.textSec, borderRight: `1px solid ${C.border}`,
                  fontWeight: 500, flexShrink: 0,
                }}>
                  🇳🇬 +234
                </div>
                <input
                  value={phone.replace(/^\+?234/, "").replace(/^0/, "")}
                  onChange={e => {
                    const raw = e.target.value.replace(/\D/g, "");
                    setPhone(raw ? `0${raw}` : "");
                  }}
                  placeholder="8012345678"
                  type="tel"
                  maxLength={10}
                  onKeyDown={e => e.key === "Enter" && handleRequestOTP()}
                  style={{
                    flex: 1, padding: "10px 12px",
                    border: "none", outline: "none",
                    background: "transparent", fontSize: 14,
                    color: C.textPri, fontFamily: "'DM Sans', sans-serif",
                    letterSpacing: "0.05em",
                  }}
                />
              </div>
            </div>
 
            <ErrorBanner message={error} onDismiss={() => setError(null)} />
 
            {loading ? <Spinner /> : (
              <GreenButton onClick={handleRequestOTP} style={{ width: "100%" }}>
                SEND CODE →
              </GreenButton>
            )}
          </>
        )}
 
        {/* ── Step 2: OTP entry ── */}
        {step === "otp" && (
          <>
            <div style={{ fontFamily: "'Space Mono', monospace", fontSize: 15, fontWeight: 700, color: C.textPri, marginBottom: 6 }}>
              Enter the code
            </div>
            <div style={{ fontSize: 13, color: C.textSec, marginBottom: "1.5rem" }}>
              Sent to <span style={{ color: C.green }}>+234 {phone.replace(/^0/, "")}</span>
            </div>
 
            {/* 6 OTP boxes */}
            <div style={{ display: "flex", gap: 8, justifyContent: "center", marginBottom: "1.5rem" }}
              onPaste={handleOtpPaste}
            >
              {otp.map((digit, i) => (
                <input
                  key={i}
                  ref={el => inputRefs.current[i] = el}
                  value={digit}
                  onChange={e => handleOtpChange(i, e.target.value)}
                  onKeyDown={e => handleOtpKeyDown(i, e)}
                  type="tel"
                  maxLength={1}
                  style={{
                    width: 44, height: 52,
                    textAlign: "center",
                    fontSize: 22, fontWeight: 700,
                    fontFamily: "'Space Mono', monospace",
                    background: digit ? `${C.green}12` : C.bg,
                    border: `1.5px solid ${digit ? C.green : C.border}`,
                    borderRadius: 10,
                    color: digit ? C.green : C.textPri,
                    outline: "none",
                    transition: "border-color 0.15s, background 0.15s",
                    caretColor: C.green,
                  }}
                />
              ))}
            </div>
 
            <ErrorBanner message={error} onDismiss={() => setError(null)} />
 
            {loading ? <Spinner /> : (
              <>
                <GreenButton
                  onClick={() => handleVerifyOTP(otp.join(""))}
                  disabled={otp.some(d => !d)}
                  style={{ width: "100%", marginBottom: "0.75rem" }}
                >
                  VERIFY →
                </GreenButton>
 
                <div style={{ textAlign: "center" }}>
                  <button
                    onClick={handleResend}
                    disabled={resendTimer > 0}
                    style={{
                      background: "none", border: "none",
                      fontSize: 13, cursor: resendTimer > 0 ? "default" : "pointer",
                      color: resendTimer > 0 ? C.textMuted : C.green,
                      fontFamily: "'DM Sans', sans-serif",
                    }}
                  >
                    {resendTimer > 0 ? `Resend in ${resendTimer}s` : "Resend code"}
                  </button>
                  <span style={{ color: C.textMuted, margin: "0 8px", fontSize: 13 }}>·</span>
                  <button
                    onClick={() => { setStep("phone"); setOtp(["","","","","",""]); setError(null); }}
                    style={{
                      background: "none", border: "none",
                      fontSize: 13, cursor: "pointer",
                      color: C.textSec, fontFamily: "'DM Sans', sans-serif",
                    }}
                  >
                    Change number
                  </button>
                </div>
              </>
            )}
          </>
        )}
      </div>
 
      <div style={{ marginTop: "1.5rem", fontSize: 11, color: C.textMuted, textAlign: "center", maxWidth: 300 }}>
        By continuing you agree to our terms. We'll never share your number.
      </div>
    </div>
  );
}
 