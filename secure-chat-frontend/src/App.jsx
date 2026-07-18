import { useState, useEffect } from "react";
import { ethers } from "ethers";
import "./App.css";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:4000";

const LISTENER_REPLIES = [
  "I hear you. Take a slow breath — you're in a private, judgment-free space. What's weighing on you most right now?",
  "That sounds genuinely heavy to carry alone. Thank you for sharing it here. How has it been affecting your day?",
  "Your feelings are completely valid. Would it help to break down one small thing you can focus on tonight?",
  "I'm here with you. Whenever you're ready, tell me a bit more about what triggered that feeling.",
];

function ChatBubbleIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
    </svg>
  );
}

function LockIcon({ size = 28 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
      <path d="M7 11V7a5 5 0 0 1 10 0v4" />
    </svg>
  );
}

function SendIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <line x1="22" y1="2" x2="11" y2="13" />
      <polygon points="22 2 15 22 11 13 2 9 22 2" />
    </svg>
  );
}

function WalletIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 12V7H5a2 2 0 0 1 0-4h14v4" />
      <path d="M3 5v14a2 2 0 0 0 2 2h16v-5" />
      <path d="M18 12a2 2 0 0 0 0 4h4v-4Z" />
    </svg>
  );
}

function shortAddr(addr) {
  if (!addr) return "";
  return `${addr.slice(0, 6)}...${addr.slice(-4)}`;
}

export default function App() {
  const [activeSlide, setActiveSlide] = useState("welcome"); // welcome | personal | community | prefs
  const [address, setAddress] = useState(null);
  const [token, setToken] = useState(null);
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);

  // Preferences
  const [allowPersonal, setAllowPersonal] = useState(true);
  const [allowAnonymous, setAllowAnonymous] = useState(true);
  const [txHash, setTxHash] = useState("");

  // Personal AI Chat
  const [input, setInput] = useState("");
  const [personalMessages, setPersonalMessages] = useState([
    {
      id: "intro",
      role: "assistant",
      content: "Hi there. I'm your private AI listener. Nothing here is posted on-chain — share whatever is on your mind.",
      time: "Now",
    },
  ]);

  // Community Feed
  const [communityPosts, setCommunityPosts] = useState([]);
  const [communityHandle, setCommunityHandle] = useState("");
  const [postAsAnon, setPostAsAnon] = useState(true);

  useEffect(() => {
    const savedToken = localStorage.getItem("securechat_token");
    const savedAddress = localStorage.getItem("securechat_address");
    if (savedToken && savedAddress) {
      setToken(savedToken);
      setAddress(savedAddress);
    }
  }, []);

  async function completeWalletAuth(signer) {
    const addr = await signer.getAddress();
    const nonceRes = await fetch(`${API_URL}/auth/nonce?address=${addr}`);
    const { nonce } = await nonceRes.json();
    const signature = await signer.signMessage(nonce);

    const verifyRes = await fetch(`${API_URL}/auth/verify`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ address: addr, signature }),
    });
    const data = await verifyRes.json();
    if (!verifyRes.ok || !data.token) {
      throw new Error(data.error || "Verification failed");
    }

    setAddress(addr);
    setToken(data.token);
    localStorage.setItem("securechat_token", data.token);
    localStorage.setItem("securechat_address", addr);
    setStatus("Wallet authenticated via ECDSA + JWT");
    setActiveSlide("personal");
  }

  async function loginWithMetaMask() {
    setBusy(true);
    setStatus("");
    try {
      if (!window.ethereum) {
        const demoWallet = ethers.Wallet.createRandom();
        await completeWalletAuth(demoWallet);
        return;
      }
      const provider = new ethers.BrowserProvider(window.ethereum);
      await provider.send("eth_requestAccounts", []);
      const signer = await provider.getSigner();
      await completeWalletAuth(signer);
    } catch (err) {
      setStatus(err.message || "Wallet login failed");
    } finally {
      setBusy(false);
    }
  }

  function disconnect() {
    localStorage.removeItem("securechat_token");
    localStorage.removeItem("securechat_address");
    setToken(null);
    setAddress(null);
    setActiveSlide("welcome");
    setStatus("Disconnected");
  }

  async function loadPrefs() {
    if (!token) return setStatus("Connect your wallet first");
    setBusy(true);
    try {
      const res = await fetch(`${API_URL}/prefs`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to load preferences");
      setAllowPersonal(Boolean(data.allowPersonal));
      setAllowAnonymous(Boolean(data.allowAnonymous));
      setStatus("Loaded preferences from IdentityPrefs.sol");
    } catch (err) {
      setStatus(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function savePrefs() {
    if (!token) return setStatus("Connect your wallet first");
    setBusy(true);
    try {
      const res = await fetch(`${API_URL}/prefs`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ allowPersonal, allowAnonymous }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to save preferences");
      setTxHash(data.txHash || "");
      setStatus("Preferences saved on-chain!");
    } catch (err) {
      setStatus(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function loadCommunityPosts() {
    if (!token) return setStatus("Connect your wallet first");
    setBusy(true);
    try {
      const res = await fetch(`${API_URL}/posts`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to load posts");
      setCommunityPosts((data.posts || []).slice().reverse());
      setStatus("Synced posts from CommunityPosts.sol");
    } catch (err) {
      setStatus(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleComposerSubmit(e) {
    e.preventDefault();
    if (!input.trim()) return;

    if (!token) {
      setStatus("Connect your wallet first to send a message");
      return;
    }

    if (activeSlide === "community") {
      setBusy(true);
      try {
        const handleToUse = postAsAnon ? "" : communityHandle.trim();
        const uploadRes = await fetch(`${API_URL}/ipfs/upload`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            content: {
              message: input.trim(),
              handle: handleToUse || "Anonymous",
              createdAt: Date.now(),
              anon: postAsAnon,
            },
          }),
        });
        const uploadData = await uploadRes.json();
        if (!uploadRes.ok) throw new Error(uploadData.error || "IPFS upload failed");

        const postRes = await fetch(`${API_URL}/posts`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ cid: uploadData.cid, handle: handleToUse }),
        });
        const postData = await postRes.json();
        if (!postRes.ok) throw new Error(postData.error || "On-chain post failed");

        setCommunityPosts((prev) => [
          {
            id: Date.now(),
            ipfsCid: uploadData.cid,
            message: input.trim(),
            handle: handleToUse || "Anonymous",
            isAnon: postAsAnon,
            timestamp: Math.floor(Date.now() / 1000),
          },
          ...prev,
        ]);
        setInput("");
        setStatus(`Published on-chain (${postData.txHash?.slice(0, 10)}...)`);
      } catch (err) {
        setStatus(err.message);
      } finally {
        setBusy(false);
      }
      return;
    }

    // Personal AI Listener Chat
    if (activeSlide === "welcome") setActiveSlide("personal");
    const userMsg = {
      id: Date.now(),
      role: "user",
      content: input.trim(),
      time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    };
    const reply = LISTENER_REPLIES[personalMessages.length % LISTENER_REPLIES.length];
    const aiMsg = {
      id: Date.now() + 1,
      role: "assistant",
      content: reply,
      time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    };
    setPersonalMessages((prev) => [...prev, userMsg, aiMsg]);
    setInput("");
  }

  const slideTitles = {
    welcome: { title: "Welcome", badge: "Web3 Private Space" },
    personal: { title: "Personal AI Listener", badge: "Off-Chain • Private" },
    community: { title: "Anonymous Community", badge: "CommunityPosts.sol + IPFS" },
    prefs: { title: "On-Chain Privacy Preferences", badge: "IdentityPrefs.sol" },
  };

  return (
    <div className="sc-layout">
      <aside className="sc-sidebar">
        <div className="sc-brand">
          <div className="sc-brand-icon">
            <ChatBubbleIcon />
          </div>
          <span className="sc-brand-title">SecureChat</span>
        </div>

        <p className="sc-tagline">
          Private emotional chat + anonymous community, powered by Web3.
        </p>

        {!token ? (
          <button
            className="sc-btn-primary"
            onClick={loginWithMetaMask}
            disabled={busy}
          >
            <WalletIcon />
            {busy ? "Signing in..." : "Connect Wallet & Sign In"}
          </button>
        ) : (
          <button className="sc-btn-secondary" onClick={disconnect}>
            Disconnect Wallet
          </button>
        )}

        <div className="sc-status-box">
          <span className="sc-status-label">Status:</span>
          <div className="sc-status-row">
            <span className={`sc-dot ${token ? "online" : ""}`} />
            <span style={{ color: token ? "#4ade80" : "#94a3b8" }}>
              {token ? "Connected" : "Not Connected"}
            </span>
          </div>
          {address && (
            <div className="sc-address-pill">
              <span>{shortAddr(address)}</span>
              <span>JWT</span>
            </div>
          )}
        </div>

        <nav className="sc-nav">
          <button
            className={`sc-nav-item ${activeSlide === "welcome" ? "active" : ""}`}
            onClick={() => setActiveSlide("welcome")}
          >
            Welcome
          </button>
          <button
            className={`sc-nav-item ${activeSlide === "personal" ? "active" : ""}`}
            onClick={() => setActiveSlide("personal")}
          >
            Personal AI Chat
          </button>
          <button
            className={`sc-nav-item ${activeSlide === "community" ? "active" : ""}`}
            onClick={() => {
              setActiveSlide("community");
              if (token && communityPosts.length === 0) loadCommunityPosts();
            }}
          >
            Community Feed
          </button>
          <button
            className={`sc-nav-item ${activeSlide === "prefs" ? "active" : ""}`}
            onClick={() => setActiveSlide("prefs")}
          >
            Privacy Preferences
          </button>
        </nav>

        <div className="sc-sidebar-footer">
          {status && <div className="sc-toast">{status}</div>}
          <span>Sepolia / Local Hardhat Ready</span>
        </div>
      </aside>

      <main className="sc-main">
        {activeSlide !== "welcome" && (
          <header className="sc-topbar">
            <span className="sc-topbar-title">{slideTitles[activeSlide].title}</span>
            <span className="sc-badge">{slideTitles[activeSlide].badge}</span>
          </header>
        )}

        <div className="sc-stage">
          {activeSlide === "welcome" && (
            <div className="sc-welcome">
              <div className="sc-lock-badge">
                <LockIcon size={28} />
              </div>
              <h1>Welcome to SecureChat</h1>
              <p>
                Connect your wallet to start chatting anonymously and securely.
              </p>
              <div className="sc-quick-cards">
                <button className="sc-quick-card" onClick={() => setActiveSlide("personal")}>
                  <h4>Personal AI Chat</h4>
                  <span>Private emotional support off-chain</span>
                </button>
                <button className="sc-quick-card" onClick={() => setActiveSlide("community")}>
                  <h4>Anonymous Feed</h4>
                  <span>IPFS posts anchored on-chain</span>
                </button>
                <button className="sc-quick-card" onClick={() => setActiveSlide("prefs")}>
                  <h4>Privacy Controls</h4>
                  <span>Manage IdentityPrefs.sol flags</span>
                </button>
              </div>
            </div>
          )}

          {activeSlide === "personal" && (
            <div className="sc-messages">
              {personalMessages.map((msg) => (
                <div key={msg.id} className={`sc-msg-row ${msg.role}`}>
                  <div className="sc-bubble">{msg.content}</div>
                  <span className="sc-msg-meta">
                    {msg.role === "user" ? "You" : "AI Listener"} • {msg.time}
                  </span>
                </div>
              ))}
            </div>
          )}

          {activeSlide === "community" && (
            <div className="sc-feed">
              <div className="sc-feed-controls">
                <span style={{ color: "var(--text-secondary)", fontSize: "0.88rem" }}>
                  Pseudonymous posts stored on-chain via IPFS CIDs
                </span>
                <button className="sc-btn-secondary" style={{ width: "auto" }} onClick={loadCommunityPosts} disabled={busy}>
                  Refresh Feed
                </button>
              </div>

              {communityPosts.length === 0 ? (
                <div className="sc-post-card">
                  <p className="sc-post-body" style={{ color: "var(--text-secondary)" }}>
                    No community posts loaded yet. Share an anonymous thought below or click Refresh Feed.
                  </p>
                </div>
              ) : (
                communityPosts.map((post) => (
                  <div key={post.id} className="sc-post-card">
                    <div className="sc-post-header">
                      <span className="sc-post-author">
                        {post.isAnon || !post.handle ? "Anonymous" : `@${post.handle}`}
                      </span>
                      <span className="sc-post-cid">{post.ipfsCid}</span>
                    </div>
                    <p className="sc-post-body">
                      {post.message || `On-chain IPFS reference: ${post.ipfsCid}`}
                    </p>
                  </div>
                ))
              )}
            </div>
          )}

          {activeSlide === "prefs" && (
            <div className="sc-prefs-card">
              <div>
                <h2>On-Chain Privacy Preferences</h2>
                <p style={{ color: "var(--text-secondary)", fontSize: "0.85rem", marginTop: "4px" }}>
                  Stored directly in IdentityPrefs.sol for your connected wallet.
                </p>
              </div>

              <div className="sc-pref-row">
                <div>
                  <div className="sc-pref-title">Allow Personal AI Chat</div>
                  <div className="sc-pref-desc">Enable private emotional support sessions</div>
                </div>
                <button
                  type="button"
                  className={`sc-toggle ${allowPersonal ? "on" : ""}`}
                  onClick={() => setAllowPersonal((v) => !v)}
                  aria-label="Toggle personal chat"
                >
                  <span className="sc-toggle-knob" />
                </button>
              </div>

              <div className="sc-pref-row">
                <div>
                  <div className="sc-pref-title">Allow Anonymous Community</div>
                  <div className="sc-pref-desc">Permit pseudonymous on-chain community posts</div>
                </div>
                <button
                  type="button"
                  className={`sc-toggle ${allowAnonymous ? "on" : ""}`}
                  onClick={() => setAllowAnonymous((v) => !v)}
                  aria-label="Toggle anonymous community"
                >
                  <span className="sc-toggle-knob" />
                </button>
              </div>

              <div className="sc-prefs-actions">
                <button className="sc-btn-secondary" onClick={loadPrefs} disabled={busy}>
                  Load from Chain
                </button>
                <button className="sc-btn-primary" onClick={savePrefs} disabled={busy}>
                  Save On-Chain
                </button>
              </div>

              {txHash && (
                <div className="sc-post-cid" style={{ wordBreak: "break-all" }}>
                  Tx: {txHash}
                </div>
              )}
            </div>
          )}
        </div>

        {(activeSlide === "welcome" || activeSlide === "personal" || activeSlide === "community") && (
          <div className="sc-composer-wrap">
            {activeSlide === "community" && (
              <div className="sc-composer-options">
                <label style={{ display: "flex", alignItems: "center", gap: "6px", cursor: "pointer" }}>
                  <input
                    type="checkbox"
                    checked={postAsAnon}
                    onChange={(e) => setPostAsAnon(e.target.checked)}
                  />
                  Post anonymously
                </label>
                {!postAsAnon && (
                  <input
                    className="sc-inline-input"
                    type="text"
                    placeholder="Optional handle..."
                    value={communityHandle}
                    onChange={(e) => setCommunityHandle(e.target.value)}
                  />
                )}
              </div>
            )}
            <form className="sc-composer" onSubmit={handleComposerSubmit}>
              <input
                type="text"
                placeholder={
                  activeSlide === "community"
                    ? "Share anonymously with the community..."
                    : "Type a message..."
                }
                value={input}
                onChange={(e) => setInput(e.target.value)}
              />
              <button
                type="submit"
                className="sc-send-btn"
                disabled={busy || !input.trim()}
                aria-label="Send message"
              >
                <SendIcon />
              </button>
            </form>
          </div>
        )}
      </main>
    </div>
  );
}
