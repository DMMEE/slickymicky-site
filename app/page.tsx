"use client";

import { useEffect, useMemo, useState } from "react";

type AccessState = {
  freeUsed: boolean;
  paidUnlocks: number;
  subscriptionActive: boolean;
};

const HISTORY_KEY = "slicky_message_history";

const LIVE_USERS = [
  "Emily in London just asked Slicky",
  "Jake in New York unlocked more",
  "Mia in Los Angeles got a reading",
  "Sarah in Toronto came back again",
  "Tom in Manchester revealed more",
  "Ava in Dublin is using Slicky",
  "Jess in Sydney just asked again",
  "Liam in Melbourne unlocked a reveal",
  "Sophie in Paris got curious",
  "Noah in Berlin just came back",
  "Isabella in Miami asked Slicky",
  "Lucas in Chicago unlocked more",
  "Ella in Auckland got a reading",
  "Mason in Vancouver came back again",
  "Chloe in Singapore revealed more",
  "Harper in Dubai is using Slicky",
  "Jack in Glasgow just asked again",
  "Amelia in Rome unlocked a reveal",
  "Oliver in Amsterdam got curious",
  "Grace in Cape Town just came back",
];

export default function HomePage() {
  const [name, setName] = useState("");
  const [suburb, setSuburb] = useState("");
  const [message, setMessage] = useState("");
  const [displayedText, setDisplayedText] = useState("");
  const [loading, setLoading] = useState(false);
  const [showPaywall, setShowPaywall] = useState(false);
  const [isHydrated, setIsHydrated] = useState(false);
  const [acceptedTerms, setAcceptedTerms] = useState(false);

  const [access, setAccess] = useState<AccessState>({
    freeUsed: false,
    paidUnlocks: 0,
    subscriptionActive: false,
  });

  const canSubmit = useMemo(() => {
    return name.trim().length > 0 && suburb.trim().length > 0;
  }, [name, suburb]);

  function getMessageHistory(): string[] {
    if (typeof window === "undefined") return [];

    try {
      const saved = localStorage.getItem(HISTORY_KEY);
      const parsed = saved ? JSON.parse(saved) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  function saveMessageHistory(nextMessage: string) {
    if (typeof window === "undefined") return;

    const history = getMessageHistory();
    const updatedHistory = [...history, nextMessage].slice(-10);
    localStorage.setItem(HISTORY_KEY, JSON.stringify(updatedHistory));
  }

  async function refreshAccess() {
    try {
      const res = await fetch("/api/access-status", { cache: "no-store" });
      const data = await res.json();

      setAccess({
        freeUsed: Boolean(data.freeUsed),
        paidUnlocks: Number(data.paidUnlocks || 0),
        subscriptionActive: Boolean(data.subscriptionActive),
      });
    } catch {
      setAccess({
        freeUsed: false,
        paidUnlocks: 0,
        subscriptionActive: false,
      });
    }
  }

  useEffect(() => {
    refreshAccess().finally(() => setIsHydrated(true));
  }, []);

  useEffect(() => {
    setDisplayedText("");

    if (!message) return;

    let index = 0;

    const interval = window.setInterval(() => {
      index += 1;
      setDisplayedText(message.slice(0, index));

      if (index >= message.length) {
        window.clearInterval(interval);
      }
    }, 30);

    return () => window.clearInterval(interval);
  }, [message]);

  const isLocked =
    access.freeUsed &&
    access.paidUnlocks === 0 &&
    !access.subscriptionActive;

  useEffect(() => {
    if (!isHydrated) return;
    setShowPaywall(isLocked);
  }, [isHydrated, isLocked]);

  async function handleGenerate() {
    if (loading) return;

    if (!name.trim() || !suburb.trim()) {
      alert("Enter your name and suburb first.");
      return;
    }

    if (isLocked) {
      setShowPaywall(true);
      return;
    }

    setLoading(true);
    setMessage("");
    setShowPaywall(false);

    try {
      const history = getMessageHistory();

      const res = await fetch("/api/generate", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          name: name.trim(),
          suburb: suburb.trim(),
          history,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || "Failed to generate message.");
      }

      setMessage(data.message);
      saveMessageHistory(data.message);

      if (!access.freeUsed) {
        await fetch("/api/use-free-reading", { method: "POST" });
        setAccess((prev) => ({ ...prev, freeUsed: true }));
      } else if (access.paidUnlocks > 0 && !access.subscriptionActive) {
        await fetch("/api/use-paid-unlock", { method: "POST" });
        setAccess((prev) => ({
          ...prev,
          paidUnlocks: Math.max(0, prev.paidUnlocks - 1),
        }));
      }

      await refreshAccess();
    } catch (error) {
      alert(error instanceof Error ? error.message : "Something went wrong.");
    } finally {
      setLoading(false);
    }
  }

  async function handleCheckout() {
    if (!acceptedTerms) {
      alert("Please accept the Terms & Conditions and Privacy Policy first.");
      return;
    }

    try {
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          type: "single",
          name: name.trim(),
          suburb: suburb.trim(),
          acceptedTerms: true,
        }),
      });

      const data = await res.json();

      if (!res.ok || !data.url) {
        throw new Error(data.error || "Checkout failed.");
      }

      window.location.href = data.url;
    } catch (error) {
      alert(error instanceof Error ? error.message : "Checkout failed.");
    }
  }

  return (
    <main className="page">
      <section className="card">
        <div className="liveBox">
          <div className="liveTitle">Live users worldwide</div>

          <div className="liveWindow">
            <div className="liveScroll">
              {[...LIVE_USERS, ...LIVE_USERS].map((item, index) => (
                <div className="liveItem" key={`${item}-${index}`}>
                  {item}
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="header">
          <div className="eyebrow">Slide into my DMs</div>

          <h1>Slicky Micky</h1>

          <p className="tagline">Slicky knows you, more than you think.</p>

          <p className="subtext">
            Enter your name and suburb. Slicky will tell you who has been
            noticing.
          </p>
        </div>

        <div className="form">
          <input
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Your name"
          />

          <input
            value={suburb}
            onChange={(event) => setSuburb(event.target.value)}
            placeholder="Your suburb"
          />

          <button
            onClick={handleGenerate}
            disabled={loading || !canSubmit || isLocked}
          >
            {loading
              ? "Slicky is looking..."
              : isLocked
              ? "Slicky found more"
              : "Ask Slicky"}
          </button>
        </div>

        {displayedText && (
          <div className="result">
            <div className="message">{displayedText}</div>

            {access.freeUsed &&
              access.paidUnlocks === 0 &&
              !access.subscriptionActive && (
                <div className="lockedBox">
                  <p className="lockedTitle">Slicky found more...</p>

                  <div className="lockedItems">
                    <p>🔒 Why they noticed you</p>
                    <p>🔒 The moment they keep replaying</p>
                    <p>🔒 What they have not said out loud</p>
                  </div>

                  <button onClick={() => setShowPaywall(true)}>
                    Reveal what Slicky found — $2.50
                  </button>
                </div>
              )}
          </div>
        )}

        {isHydrated &&
          !displayedText &&
          access.freeUsed &&
          !access.subscriptionActive &&
          access.paidUnlocks > 0 && (
            <div className="notice">
              Slicky has unlocked something else. Ask again.
            </div>
          )}

        {showPaywall &&
          isHydrated &&
          !access.subscriptionActive &&
          access.paidUnlocks === 0 && (
            <div className="paywall">
              <h2>Slicky stopped there for a reason.</h2>

              <p>Reveal the part Slicky held back.</p>

              <label className="terms">
                <input
                  type="checkbox"
                  checked={acceptedTerms}
                  onChange={(event) => setAcceptedTerms(event.target.checked)}
                />

                <span>
                  I agree to the{" "}
                  <a href="/terms" target="_blank">
                    Terms & Conditions
                  </a>{" "}
                  and{" "}
                  <a href="/privacy" target="_blank">
                    Privacy Policy
                  </a>
                  .
                </span>
              </label>

              <button onClick={handleCheckout} disabled={!acceptedTerms}>
                Reveal what Slicky found — $2.50
              </button>
            </div>
          )}

        <footer>
          <p>This website is for entertainment purposes only.</p>

          <div className="footerLinks">
            <a href="/terms">Terms & Conditions</a>
            <a href="/privacy">Privacy Policy</a>
            <a href="mailto:support@slickymicky.com">Contact</a>
          </div>
        </footer>
      </section>

      <style jsx>{`
        .page {
          min-height: 100vh;
          background: radial-gradient(
            circle at top,
            #1a1a1a 0%,
            #0d0d0d 45%,
            #050505 100%
          );
          color: #f5f5f5;
          padding: 40px 20px;
          display: flex;
          align-items: center;
          justify-content: center;
          position: relative;
          overflow: hidden;
        }

        .card {
          width: 100%;
          max-width: 760px;
          border: 1px solid rgba(255, 255, 255, 0.12);
          background: rgba(255, 255, 255, 0.04);
          border-radius: 22px;
          padding: 36px;
          box-shadow: 0 20px 60px rgba(0, 0, 0, 0.45);
          position: relative;
          z-index: 5;
        }

        .liveBox {
          width: 100%;
          max-width: 520px;
          height: 78px;
          margin: 0 auto 22px;
          border: 1px solid rgba(255, 255, 255, 0.14);
          background: rgba(0, 0, 0, 0.35);
          border-radius: 16px;
          padding: 10px 14px;
          overflow: hidden;
        }

        .liveTitle {
          font-size: 11px;
          font-weight: 800;
          letter-spacing: 0.08em;
          text-transform: uppercase;
          margin-bottom: 6px;
          text-align: center;
        }

        .liveWindow {
          height: 38px;
          overflow: hidden;
          text-align: center;
        }

        .liveScroll {
          animation: slickyScroll 18s linear infinite;
        }

        .liveItem {
          font-size: 13px;
          color: rgba(255, 255, 255, 0.72);
          margin-bottom: 6px;
          white-space: nowrap;
        }

        .header {
          text-align: center;
          margin-bottom: 28px;
        }

        .eyebrow {
          font-size: 13px;
          opacity: 0.65;
          letter-spacing: 0.14em;
          text-transform: uppercase;
          margin-bottom: 12px;
        }

        h1 {
          font-size: 48px;
          margin: 0 0 10px;
        }

        .tagline {
          opacity: 0.82;
          font-size: 18px;
          line-height: 1.5;
          margin: 0;
        }

        .subtext {
          opacity: 0.55;
          margin-top: 10px;
          font-size: 14px;
        }

        .form {
          display: grid;
          gap: 12px;
        }

        input {
          padding: 14px;
          border-radius: 10px;
          border: 1px solid rgba(255, 255, 255, 0.2);
          background: transparent;
          color: #fff;
          font-size: 16px;
          outline: none;
        }

        button {
          padding: 15px;
          border-radius: 10px;
          border: none;
          cursor: pointer;
          background: #ffffff;
          color: #000;
          font-weight: 800;
          font-size: 16px;
        }

        button:disabled {
          cursor: not-allowed;
          opacity: 0.45;
        }

        .result {
          margin-top: 30px;
          text-align: center;
        }

        .message {
          font-size: 26px;
          line-height: 1.35;
          min-height: 80px;
        }

        .lockedBox,
        .paywall,
        .notice {
          margin-top: 28px;
          border: 1px solid rgba(255, 255, 255, 0.13);
          background: rgba(255, 255, 255, 0.06);
          border-radius: 18px;
          padding: 22px;
        }

        .lockedBox {
          text-align: left;
        }

        .lockedTitle {
          font-weight: 800;
          font-size: 18px;
          margin-bottom: 12px;
        }

        .lockedItems {
          display: grid;
          gap: 8px;
          color: rgba(255, 255, 255, 0.78);
          font-size: 15px;
        }

        .lockedBox button,
        .paywall button {
          margin-top: 18px;
          width: 100%;
        }

        .paywall {
          text-align: center;
          background: rgba(0, 0, 0, 0.22);
        }

        .paywall h2 {
          font-size: 20px;
          margin: 0 0 8px;
        }

        .paywall p {
          opacity: 0.72;
          font-size: 14px;
          line-height: 1.5;
        }

        .terms {
          display: flex;
          align-items: flex-start;
          justify-content: center;
          gap: 8px;
          font-size: 12px;
          opacity: 0.75;
          margin-bottom: 14px;
          cursor: pointer;
        }

        .terms input {
          width: auto;
          margin-top: 2px;
        }

        a {
          color: #fff;
          text-decoration: underline;
        }

        footer {
          margin-top: 40px;
          font-size: 12px;
          opacity: 0.55;
          text-align: center;
        }

        .footerLinks {
          margin-top: 10px;
          display: flex;
          justify-content: center;
          gap: 14px;
          flex-wrap: wrap;
        }

        @keyframes slickyScroll {
          0% {
            transform: translateY(0);
          }

          100% {
            transform: translateY(-50%);
          }
        }

        @media (max-width: 700px) {
          .page {
            padding: 24px 14px;
            align-items: flex-start;
          }

          .card {
            padding: 24px 18px;
          }

          .liveBox {
            height: 76px;
            margin-bottom: 20px;
          }

          .liveItem {
            font-size: 12px;
          }

          h1 {
            font-size: 38px;
          }

          .message {
            font-size: 22px;
          }
        }
      `}</style>
    </main>
  );
}