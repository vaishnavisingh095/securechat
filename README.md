# SecureChat

SecureChat is a Web3-powered emotional support and community application combining wallet-based authentication, on-chain user preferences, and pseudonymous community posts backed by IPFS CIDs.

## Architecture

```mermaid
flowchart LR
    FE["React + Vite Frontend<br/>(secure-chat-frontend/)"] -->|"Wallet Nonce + Signature -> JWT"| BE["Express API<br/>(secure-chat-backend/)"]
    BE -->|"ethers v6"| IP["IdentityPrefs.sol<br/>(Sepolia)"]
    BE -->|"ethers v6"| CP["CommunityPosts.sol<br/>(Sepolia)"]
    BE -->|"Content CIDs"| IPFS["IPFS / web3.storage"]
```

## Tech Stack

- **Smart Contracts:** Solidity `0.8.24` + Hardhat (`secure-chat-chain/`)
- **Backend API:** Node.js, Express, Helmet, JWT, `ethers` v6 (`secure-chat-backend/`)
- **Frontend:** React + Vite (`secure-chat-frontend/`)

## Repository Structure

```text
securechat/
├── secure-chat-chain/      # Solidity contracts, Hardhat config, deployment & tests
├── secure-chat-backend/    # Express API (wallet auth, prefs, community posts)
└── secure-chat-frontend/   # React + Vite frontend
```

## Environment Setup

Copy the example environment files and fill in your own values (never commit `.env` files):

```bash
cp secure-chat-chain/.env.example secure-chat-chain/.env
cp secure-chat-backend/.env.example secure-chat-backend/.env
```

## Running Locally

### 1. Smart Contracts & Tests (`secure-chat-chain/`)

```bash
cd secure-chat-chain
npm install
npx hardhat test
```

### 2. Backend (`secure-chat-backend/`)

```bash
cd secure-chat-backend
npm install
npm start
```

### 3. Frontend (`secure-chat-frontend/`)

```bash
cd secure-chat-frontend
npm install
npm run dev
```
