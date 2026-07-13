require("dotenv").config();
const { ethers } = require("ethers");

// 1. provider + wallet
const provider = new ethers.JsonRpcProvider(process.env.SEPOLIA_RPC_URL);
const wallet = new ethers.Wallet(process.env.PRIVATE_KEY, provider);

// 2. load ABIs directly from your Hardhat project
const identityPrefsArtifact = require("../secure-chat-chain/artifacts/contracts/IdentityPrefs.sol/IdentityPrefs.json");
const communityPostsArtifact = require("../secure-chat-chain/artifacts/contracts/CommunityPosts.sol/CommunityPosts.json");

// 3. contract instances
const identityPrefs = new ethers.Contract(
  process.env.IDENTITY_PREFS_ADDRESS,
  identityPrefsArtifact.abi,
  wallet
);

const communityPosts = new ethers.Contract(
  process.env.COMMUNITY_POSTS_ADDRESS,
  communityPostsArtifact.abi,
  wallet
);

module.exports = {
  provider,
  wallet,
  identityPrefs,
  communityPosts,
};

