// src/components/SlowTrailsWidget.jsx
import { useEffect, useRef, useState } from "react";

const QUICK_PROMPTS = [
  "Explore the 8-day Bundelkhand trail",
  "Best months to visit Orchha & Chanderi",
  "What makes slow travel different?"
];

const MAX_CHARS = 500;

export default function SlowTrailsWidget() {
  const [open, setOpen] = useState(false);
  const [showLeadForm, setShowLeadForm] = useState(false);
  const [messages, setMessages] = useState([
    {
      role: "assistant",
      content:
        "Namaste! Welcome to Slow Trails India. Ask me about our Bundelkhand heritage circuit, best seasons to visit, or boutique stays."
    }
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [userTurns, setUserTurns] = useState(0);

  const [lead, setLead] = useState({
    name: "",
    email: "",
    travelMonths: "",
    groupSize: "",
    notes: "",
    website: ""
  });
  const [leadStatus, setLeadStatus] = useState({ sending: false, message: "", isError: false });
  const endRef = useRef(null);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading, showLeadForm]);

  async function sendMessage(overrideText) {
    const text = (typeof overrideText === "string" ? overrideText : input).trim();
    if (!text || loading || text.length > MAX_CHARS) return;

    const updated = [...messages, { role: "user", content: text }];
    setMessages(updated);
    setInput("");
    setLoading(true);
    setUserTurns((n) => n + 1);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: updated.slice(-6) })
      });
      const data = await res.json();
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: res.ok
            ? data.reply
            : data.error || "Something went wrong. Please try again shortly."
        }
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: "Unable to connect right now. Please try again or use 'Plan My Custom Trail'."
        }
      ]);
    } finally {
      setLoading(false);
    }
  }

  async function submitLead(e) {
    e.preventDefault();
    setLeadStatus({ sending: true, message: "", isError: false });
    try {
      const res = await fetch("/api/lead", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(lead)
      });
      const data = await res.json();
      if (!res.ok) {
        setLeadStatus({
          sending: false,
          message: data.error || "Please check your details and try again.",
          isError: true
        });
        return;
      }
      setLeadStatus({
        sending: false,
        message: data.message || "Inquiry sent! We will be in touch soon.",
        isError: false
      });
      setLead({ name: "", email: "", travelMonths: "", groupSize: "", notes: "", website: "" });
    } catch {
      setLeadStatus({
        sending: false,
        message: "Connection error. Please try again shortly.",
        isError: true
      });
    }
  }

  return (
    <>
      <style>{`
        .st-launcher {
          position: fixed; right: 20px; bottom: 20px; z-index: 9998;
          background: #1F3A30; color: #FAF6F0; border: 1px solid #C59B6D;
          border-radius: 999px; padding: 12px 20px; font-family: Georgia, serif;
          font-size: 15px; cursor: pointer; box-shadow: 0 8px 24px rgba(0,0,0,0.22);
        }
        .st-launcher:hover { background: #9E472A; }
        .st-drawer {
          position: fixed; right: 20px; bottom: 76px; z-index: 9999;
          width: 380px; max-width: calc(100vw - 24px); height: 560px; max-height: 82vh;
          background: #FAF6F0; color: #2B241E; border: 1px solid #DFD3C3;
          border-radius: 16px; box-shadow: 0 18px 48px rgba(31,58,48,0.24);
          display: flex; flex-direction: column; overflow: hidden;
          font-family: system-ui, -apple-system, sans-serif;
        }
        .st-header {
          background: #1F3A30; color: #FAF6F0; padding: 14px 16px;
          display: flex; justify-content: space-between; align-items: center;
        }
        .st-title { font-family: Georgia, serif; font-size: 17px; margin: 0; }
        .st-sub { font-size: 11px; color: #DFD3C3; margin: 2px 0 0; }
        .st-close {
          background: transparent; border: none; color: #FAF6F0;
          font-size: 20px; cursor: pointer; line-height: 1;
        }
        .st-body {
          flex: 1; overflow-y: auto; padding: 14px; display: flex; flex-direction: column; gap: 10px;
        }
        .st-msg {
          max-width: 86%; padding: 10px 13px; border-radius: 12px;
          font-size: 13.5px; line-height: 1.5; white-space: pre-wrap;
        }
        .st-assistant { background: #EFE7DA; align-self: flex-start; border-bottom-left-radius: 3px; }
        .st-user { background: #9E472A; color: #FAF6F0; align-self: flex-end; border-bottom-right-radius: 3px; }
        .st-chips { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 4px; }
        .st-chip {
          background: #FFFDF9; border: 1px solid #C59B6D; color: #1F3A30;
          border-radius: 999px; padding: 6px 11px; font-size: 12px; cursor: pointer;
        }
        .st-chip:hover { background: #EFE7DA; }
        .st-cta-card {
          background: #FFFDF9; border: 1px solid #C59B6D; border-radius: 10px;
          padding: 10px 12px; font-size: 12.5px; display: flex;
          justify-content: space-between; align-items: center; gap: 8px;
        }
        .st-btn {
          background: #9E472A; color: #FAF6F0; border: none; border-radius: 8px;
          padding: 8px 12px; font-size: 12.5px; cursor: pointer; font-weight: 600;
        }
        .st-btn-outline {
          background: transparent; color: #1F3A30; border: 1px solid #1F3A30;
          border-radius: 8px; padding: 6px 10px; font-size: 12px; cursor: pointer;
        }
        .st-footer {
          border-top: 1px solid #DFD3C3; padding: 10px 12px; background: #FFFDF9;
        }
        .st-form-row { display: flex; gap: 8px; }
        .st-input {
          flex: 1; border: 1px solid #D3C4B1; border-radius: 8px;
          padding: 8px 10px; font-size: 13px; background: #FAF6F0; color: #2B241E;
        }
        .st-meta {
          display: flex; justify-content: space-between; align-items: center;
          margin-top: 6px; font-size: 11px; color: #7A6E62;
        }
        .st-lead-form { display: flex; flex-direction: column; gap: 9px; padding: 4px 0; }
        .st-lead-form input, .st-lead-form textarea {
          width: 100%; box-sizing: border-box; border: 1px solid #D3C4B1;
          border-radius: 8px; padding: 8px 10px; font-size: 13px; background: #FFFDF9;
        }
        @media (max-width: 520px) {
          .st-drawer { right: 0; bottom: 0; width: 100vw; max-width: 100vw; height: 100vh; max-height: 100vh; border-radius: 0; }
        }
      `}</style>

      <button
        type="button"
        className="st-launcher"
        onClick={() => setOpen((o) => !o)}
        aria-label="Open Slow Trails India Concierge"
      >
        {open ? "Close Concierge" : "Ask Slow Trails"}
      </button>

      {open && (
        <div className="st-drawer" role="dialog" aria-label="Slow Trails India Concierge">
          <div className="st-header">
            <div>
              <h3 className="st-title">Slow Trails Concierge</h3>
              <p className="st-sub">Curated Heritage &amp; Bundelkhand Slow Travel</p>
            </div>
            <button type="button" className="st-close" onClick={() => setOpen(false)} aria-label="Close">
              ×
            </button>
          </div>

          <div className="st-body">
            {showLeadForm ? (
              <form className="st-lead-form" onSubmit={submitLead}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <strong style={{ fontFamily: "Georgia, serif", fontSize: "15px" }}>
                    Plan My Custom Trail
                  </strong>
                  <button
                    type="button"
                    className="st-btn-outline"
                    onClick={() => setShowLeadForm(false)}
                  >
                    Back to Chat
                  </button>
                </div>
                <p style={{ margin: 0, fontSize: "12px", color: "#5E5348" }}>
                  Sent directly to our travel curators—never shared with AI services.
                </p>
                {/* Hidden honeypot field */}
                <input
                  type="text"
                  name="website"
                  value={lead.website}
                  onChange={(e) => setLead({ ...lead, website: e.target.value })}
                  style={{ display: "none" }}
                  tabIndex={-1}
                  autoComplete="off"
                />
                <input
                  required
                  placeholder="Your Name *"
                  value={lead.name}
                  onChange={(e) => setLead({ ...lead, name: e.target.value })}
                />
                <input
                  required
                  type="email"
                  placeholder="Email Address *"
                  value={lead.email}
                  onChange={(e) => setLead({ ...lead, email: e.target.value })}
                />
                <input
                  placeholder="Preferred Travel Months (e.g., Nov 2026)"
                  value={lead.travelMonths}
                  onChange={(e) => setLead({ ...lead, travelMonths: e.target.value })}
                />
                <input
                  placeholder="Group Size (e.g., 2 adults)"
                  value={lead.groupSize}
                  onChange={(e) => setLead({ ...lead, groupSize: e.target.value })}
                />
                <textarea
                  rows={3}
                  placeholder="Interests, pace, or heritage stops you'd love..."
                  value={lead.notes}
                  onChange={(e) => setLead({ ...lead, notes: e.target.value })}
                />
                <button type="submit" className="st-btn" disabled={leadStatus.sending}>
                  {leadStatus.sending ? "Sending..." : "Request Custom Itinerary"}
                </button>
                {leadStatus.message && (
                  <p style={{ margin: 0, fontSize: "12.5px", color: leadStatus.isError ? "#9E2A2B" : "#1F3A30" }}>
                    {leadStatus.message}
                  </p>
                )}
              </form>
            ) : (
              <>
                {messages.map((m, i) => (
                  <div
                    key={i}
                    className={`st-msg ${m.role === "user" ? "st-user" : "st-assistant"}`}
                  >
                    {m.content}
                  </div>
                ))}

                {messages.length === 1 && (
                  <div className="st-chips">
                    {QUICK_PROMPTS.map((q) => (
                      <button
                        key={q}
                        type="button"
                        className="st-chip"
                        onClick={() => sendMessage(q)}
                      >
                        {q}
                      </button>
                    ))}
                  </div>
                )}

                {userTurns >= 3 && (
                  <div className="st-cta-card">
                    <span>Ready for a tailored itinerary &amp; dates?</span>
                    <button
                      type="button"
                      className="st-btn"
                      onClick={() => setShowLeadForm(true)}
                    >
                      Plan Trail
                    </button>
                  </div>
                )}

                {loading && <div className="st-msg st-assistant">Thinking...</div>}
                <div ref={endRef} />
              </>
            )}
          </div>

          {!showLeadForm && (
            <div className="st-footer">
              <div className="st-form-row">
                <input
                  className="st-input"
                  value={input}
                  maxLength={MAX_CHARS}
                  placeholder="Ask about Bundelkhand trails, seasons..."
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      sendMessage();
                    }
                  }}
                />
                <button
                  type="button"
                  className="st-btn"
                  disabled={loading || !input.trim()}
                  onClick={() => sendMessage()}
                >
                  Send
                </button>
              </div>
              <div className="st-meta">
                <span>AI concierge · Verify dates &amp; tariffs with our team</span>
                <button
                  type="button"
                  onClick={() => setShowLeadForm(true)}
                  style={{
                    background: "none", border: "none", color: "#9E472A",
                    cursor: "pointer", fontWeight: 600, fontSize: "11px", padding: 0
                  }}
                >
                  Plan My Custom Trail ({input.length}/{MAX_CHARS})
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </>
  );
}
