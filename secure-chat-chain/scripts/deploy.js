const { ethers } = require("hardhat");

async function main() {
  const [deployer] = await ethers.getSigners();
  console.log("Deploying with:", deployer.address);

  const IdentityPrefs = await ethers.getContractFactory("IdentityPrefs");
  const identityPrefs = await IdentityPrefs.deploy();
  await identityPrefs.waitForDeployment();
  console.log("IdentityPrefs:", await identityPrefs.getAddress());

  // for now pass IdentityPrefs address as dummy verifier
  const CommunityPosts = await ethers.getContractFactory("CommunityPosts");
  const communityPosts = await CommunityPosts.deploy(await identityPrefs.getAddress());
  await communityPosts.waitForDeployment();
  console.log("CommunityPosts:", await communityPosts.getAddress());
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});

