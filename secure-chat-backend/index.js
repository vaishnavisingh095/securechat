require("dotenv").config();
const crypto = require("crypto");
const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const jwt = require("jsonwebtoken");
const { verifyMessage } = require("ethers"); // ethers v6
const { identityPrefs, communityPosts } = require("./contracts");

const app = express();
app.use(cors());
app.use(helmet());
app.use(express.json());

const NONCES = new Map(); // address -> { nonce, expiresAt }; move to Redis/DB for multi-instance prod
const IPFS_STORE = new Map(); // cid -> json payload (local fallback when WEB3_STORAGE_TOKEN is unset)
const NONCE_TTL_MS = 5 * 60 * 1000;
const JWT_SECRET = process.env.JWT_SECRET || (
  process.env.NODE_ENV === "production"
    ? (() => { throw new Error("JWT_SECRET must be set in production"); })()
    : "dev-secret"
);

// ---------- JWT AUTH MIDDLEWARE ----------
function authMiddleware(req, res, next) {
  const auth = req.headers.authorization;
  if (!auth || !auth.startsWith("Bearer ")) {
    return res.status(401).json({ error: "no token" });
  }

  const token = auth.slice(7); // remove "Bearer "
  try {
    const payload = jwt.verify(token, JWT_SECRET);
    req.user = { address: payload.address };
    next();
  } catch (err) {
    console.error("jwt error:", err.message);
    return res.status(401).json({ error: "invalid token" });
  }
}

// ---------- AUTH ROUTES ----------

// 1. get nonce
app.get("/auth/nonce", (req, res) => {
  const { address } = req.query;
  if (!address) return res.status(400).json({ error: "address required" });

  const key = address.toLowerCase();
  const nonce = `Login to SecureChat: ${crypto.randomBytes(16).toString("hex")}`;
  NONCES.set(key, { nonce, expiresAt: Date.now() + NONCE_TTL_MS });

  res.json({ nonce });
});

// 2. verify signature and issue JWT
app.post("/auth/verify", async (req, res) => {
  const { address, signature } = req.body;
  if (!address || !signature) {
    return res.status(400).json({ error: "missing fields" });
  }

  const key = address.toLowerCase();
  const entry = NONCES.get(key);
  if (!entry) return res.status(400).json({ error: "no nonce" });
  if (Date.now() > entry.expiresAt) {
    NONCES.delete(key);
    return res.status(401).json({ error: "nonce expired" });
  }

  let recovered;
  try {
    recovered = verifyMessage(entry.nonce, signature);
  } catch (err) {
    console.error("verify error:", err);
    return res.status(400).json({ error: "invalid signature" });
  }

  if (recovered.toLowerCase() !== key) {
    return res.status(401).json({ error: "address mismatch" });
  }

  NONCES.delete(key);

  const token = jwt.sign(
    { address: key },
    JWT_SECRET,
    { expiresIn: "1h" }
  );

  res.json({ token });
});

// ---------- PREFS ROUTES (IdentityPrefs) ----------

// GET /prefs - read preferences from IdentityPrefs contract
app.get("/prefs", authMiddleware, async (req, res) => {
  try {
    const user = req.user.address;
    const [allowPersonal, allowAnonymous, semaphoreCommit] =
      await identityPrefs.getPrefs(user);

    res.json({
      address: user,
      allowPersonal,
      allowAnonymous,
      semaphoreCommit,
    });
  } catch (err) {
    console.error("get /prefs error:", err);
    res.status(500).json({ error: "failed to fetch prefs" });
  }
});

// POST /prefs - update preferences onchain
app.post("/prefs", authMiddleware, async (req, res) => {
  try {
    const user = req.user.address;
    const { allowPersonal, allowAnonymous } = req.body;

    if (typeof allowPersonal !== "boolean" || typeof allowAnonymous !== "boolean") {
      return res
        .status(400)
        .json({ error: "allowPersonal and allowAnonymous must be boolean" });
    }

    const tx = await identityPrefs.setPrefs(allowPersonal, allowAnonymous);
    await tx.wait();

    res.json({ ok: true, txHash: tx.hash, address: user });
  } catch (err) {
    console.error("post /prefs error:", err);
    res.status(500).json({ error: "failed to set prefs" });
  }
});

// ---------- IPFS UPLOAD (local content-addressed fallback) ----------

app.post("/ipfs/upload", authMiddleware, (req, res) => {
  const { content } = req.body;
  if (!content) {
    return res.status(400).json({ error: "content is required" });
  }
  const serialized = JSON.stringify(content);
  const digest = crypto.createHash("sha256").update(serialized).digest("hex");
  const cid = `bafy${digest.slice(0, 40)}`;
  IPFS_STORE.set(cid, content);
  return res.json({ cid });
});

// ---------- POSTS ROUTES (CommunityPosts) ----------

// GET /posts - list all posts from CommunityPosts
app.get("/posts", authMiddleware, async (req, res) => {
  try {
    const lastIdBig = await communityPosts.lastPostId();
    const lastId = Number(lastIdBig);

    const posts = [];

    for (let i = 1; i <= lastId; i++) {
      const p = await communityPosts.posts(i);
      const cached = IPFS_STORE.get(p.ipfsCid);
      posts.push({
        id: Number(p.id),
        ipfsCid: p.ipfsCid,
        message: cached?.message || null,
        timestamp: Number(p.timestamp),
        isAnon: p.isAnon,
        author: p.author,
        handle: p.handle,
      });
    }

    res.json({ posts });
  } catch (err) {
    console.error("get /posts error:", err);
    res.status(500).json({ error: "failed to fetch posts" });
  }
});

// POST /posts - create pseudonymous post
app.post("/posts", authMiddleware, async (req, res) => {
  try {
    const user = req.user.address;
    const { cid, handle } = req.body;

    if (!cid || typeof cid !== "string") {
      return res.status(400).json({ error: "cid (IPFS CID) is required" });
    }

    const tx = await communityPosts.createPseudonymousPost(
      cid,
      handle || ""
    );

    await tx.wait();

    res.json({ ok: true, txHash: tx.hash, address: user });
  } catch (err) {
    console.error("post /posts error:", err);
    res.status(500).json({ error: "failed to create post" });
  }
});

const PORT = process.env.PORT || 4000;
app.listen(PORT, () => {
  console.log(`Auth backend running on http://localhost:${PORT}`);
});

