const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("CommunityPosts", function () {
  it("creates pseudonymous post", async function () {
    const [user] = await ethers.getSigners();

    // Just need *an address* for the verifier for now
    const DummyVerifier = await ethers.getContractFactory("IdentityPrefs");
    const dummy = await DummyVerifier.deploy();
    await dummy.waitForDeployment();

    const Factory = await ethers.getContractFactory("CommunityPosts");
    const contract = await Factory.deploy(await dummy.getAddress());
    await contract.waitForDeployment();

    await contract.connect(user).createPseudonymousPost("cid123", "user-handle");
    const post = await contract.posts(1);

    expect(post.ipfsCid).to.equal("cid123");
    expect(post.isAnon).to.equal(false);
    expect(post.handle).to.equal("user-handle");
  });
});

