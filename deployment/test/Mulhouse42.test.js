// Run with: npx hardhat test   (uses a local in-memory blockchain, no test ETH needed)
const { expect } = require("chai");
const { ethers } = require("hardhat");

const toUnits = (amount) => ethers.parseUnits(amount.toString(), 18);

describe("Mulhouse42 token", function () {
  let token, owner, alice, bob;

  beforeEach(async function () {
    [owner, alice, bob] = await ethers.getSigners();
    token = await ethers.deployContract("Mulhouse42", [owner.address]);
  });

  it("has the right metadata and initial supply", async function () {
    expect(await token.name()).to.equal("Mulhouse42");
    expect(await token.symbol()).to.equal("M42");
    expect(await token.decimals()).to.equal(18);
    expect(await token.totalSupply()).to.equal(toUnits(4_200_000));
    expect(await token.balanceOf(owner.address)).to.equal(toUnits(4_200_000));
    expect(await token.cap()).to.equal(toUnits(42_000_000));
  });

  it("transfers, approves and transferFrom (ERC-20 / BEP-20 standard)", async function () {
    await expect(token.transfer(alice.address, toUnits(100)))
      .to.emit(token, "Transfer").withArgs(owner.address, alice.address, toUnits(100));

    await token.connect(alice).approve(bob.address, toUnits(40));
    expect(await token.allowance(alice.address, bob.address)).to.equal(toUnits(40));

    await token.connect(bob).transferFrom(alice.address, bob.address, toUnits(40));
    expect(await token.balanceOf(bob.address)).to.equal(toUnits(40));
    await expect(token.connect(bob).transferFrom(alice.address, bob.address, 1))
      .to.be.revertedWithCustomError(token, "ERC20InsufficientAllowance");
  });

  it("only the owner can mint, and never above the cap", async function () {
    await expect(token.connect(alice).mint(alice.address, 1))
      .to.be.revertedWithCustomError(token, "OwnableUnauthorizedAccount");

    await token.mint(alice.address, toUnits(1000));
    expect(await token.balanceOf(alice.address)).to.equal(toUnits(1000));

    const remaining = (await token.cap()) - (await token.totalSupply());
    await token.mint(alice.address, remaining);
    await expect(token.mint(alice.address, 1))
      .to.be.revertedWithCustomError(token, "ERC20ExceededCap");
  });

  it("holders can burn their own tokens", async function () {
    await token.burn(toUnits(200_000));
    expect(await token.totalSupply()).to.equal(toUnits(4_000_000));
  });

  it("pause blocks transfers, only owner can pause/unpause", async function () {
    await expect(token.connect(alice).pause())
      .to.be.revertedWithCustomError(token, "OwnableUnauthorizedAccount");
    await token.pause();
    await expect(token.transfer(alice.address, 1))
      .to.be.revertedWithCustomError(token, "EnforcedPause");
    await token.unpause();
    await token.transfer(alice.address, 1);
  });

  it("ownership transfer is two-step and renounce is disabled", async function () {
    await token.transferOwnership(alice.address);
    expect(await token.owner()).to.equal(owner.address); // not yet
    await expect(token.connect(bob).acceptOwnership())
      .to.be.revertedWithCustomError(token, "OwnableUnauthorizedAccount");
    await token.connect(alice).acceptOwnership();
    expect(await token.owner()).to.equal(alice.address);

    await expect(token.connect(alice).renounceOwnership())
      .to.be.revertedWith("Mulhouse42: renouncing ownership is disabled");
  });
});

describe("MultiSig42 (bonus) controlling the token", function () {
  let token, multisig, s1, s2, s3, outsider;

  beforeEach(async function () {
    [s1, s2, s3, outsider] = await ethers.getSigners();
    token = await ethers.deployContract("Mulhouse42", [s1.address]);
    multisig = await ethers.deployContract("MultiSig42", [[s1.address, s2.address, s3.address], 2]);

    // Hand ownership to the multisig: step 1 by current owner, step 2 by the multisig itself.
    await token.transferOwnership(await multisig.getAddress());
    const data = token.interface.encodeFunctionData("acceptOwnership");
    await multisig.connect(s1).submit(await token.getAddress(), 0, data);
    await multisig.connect(s2).confirm(0);
    await multisig.connect(s1).execute(0);
  });

  it("is now the token owner", async function () {
    expect(await token.owner()).to.equal(await multisig.getAddress());
    await expect(token.connect(s1).mint(s1.address, 1))
      .to.be.revertedWithCustomError(token, "OwnableUnauthorizedAccount");
  });

  it("needs 2 of 3 confirmations to mint", async function () {
    const data = token.interface.encodeFunctionData("mint", [outsider.address, toUnits(42)]);
    await multisig.connect(s1).submit(await token.getAddress(), 0, data); // txId 1, 1 confirmation
    await expect(multisig.connect(s1).execute(1)).to.be.revertedWith("MultiSig42: not enough confirmations");

    await multisig.connect(s3).confirm(1);
    await expect(multisig.connect(s3).execute(1)).to.emit(multisig, "Executed").withArgs(1, s3.address);
    expect(await token.balanceOf(outsider.address)).to.equal(toUnits(42));

    await expect(multisig.connect(s2).execute(1)).to.be.revertedWith("MultiSig42: already executed");
  });

  it("rejects outsiders, double confirmations, and handles revoke", async function () {
    const data = token.interface.encodeFunctionData("pause");
    await expect(multisig.connect(outsider).submit(await token.getAddress(), 0, data))
      .to.be.revertedWith("MultiSig42: not a signer");

    await multisig.connect(s1).submit(await token.getAddress(), 0, data); // txId 1
    await expect(multisig.connect(s1).confirm(1)).to.be.revertedWith("MultiSig42: already confirmed");
    await multisig.connect(s2).confirm(1);
    await multisig.connect(s2).revoke(1);
    await expect(multisig.connect(s2).execute(1)).to.be.revertedWith("MultiSig42: not enough confirmations");
  });

  it("bubbles up the token's revert reason", async function () {
    const data = token.interface.encodeFunctionData("mint", [outsider.address, toUnits(100_000_000)]);
    await multisig.connect(s1).submit(await token.getAddress(), 0, data);
    await multisig.connect(s2).confirm(1);
    await expect(multisig.connect(s1).execute(1)).to.be.revertedWithCustomError(token, "ERC20ExceededCap");
  });

  it("validates constructor parameters", async function () {
    const factory = await ethers.getContractFactory("MultiSig42");
    await expect(factory.deploy([s1.address], 2)).to.be.revertedWith("MultiSig42: invalid threshold");
    await expect(factory.deploy([s1.address, s1.address], 1)).to.be.revertedWith("MultiSig42: duplicate signer");
  });
});
