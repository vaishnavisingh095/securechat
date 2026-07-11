const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("IdentityPrefs", function () {
  it("sets and reads prefs correctly", async function () {
    const [user] = await ethers.getSigners();
    const Factory = await ethers.getContractFactory("IdentityPrefs");
    const contract = await Factory.deploy();
    await contract.waitForDeployment();

    await contract.connect(user).setPrefs(true, false);
    const [allowPersonal, allowAnonymous] = await contract.getPrefs(user.address);

    expect(allowPersonal).to.equal(true);
    expect(allowAnonymous).to.equal(false);
  });
});

