const assert = require("node:assert/strict");
const { ethers } = require("hardhat");

describe("DegreeNFT", function () {
  async function deployFixture() {
    const [owner, university, student, attacker] = await ethers.getSigners();
    const DegreeNFT = await ethers.getContractFactory("DegreeNFT");
    const contract = await DegreeNFT.deploy();
    await contract.deployed();
    return { contract, owner, university, student, attacker };
  }

  it("mints a degree certificate and stores metadata on-chain", async function () {
    const { contract, student } = await deployFixture();

    await contract.mintDegreeWithURI(
      student.address,
      "abc123sha256",
      "B.Tech CSE",
      "2026",
      "Alliance University",
      "https://gateway.pinata.cloud/ipfs/QmTest"
    );

    assert.equal((await contract.tokenCounter()).toString(), "1");
    assert.equal(await contract.ownerOf(0), student.address);

    const degree = await contract.degrees(0);
    assert.equal(degree.certificateHash, "abc123sha256");
    assert.equal(degree.course, "B.Tech CSE");
    assert.equal(degree.yearOfPassing, "2026");
    assert.equal(degree.universityName, "Alliance University");
    assert.equal(
      await contract.tokenURI(0),
      "https://gateway.pinata.cloud/ipfs/QmTest"
    );
  });

  it("blocks unauthorized accounts from minting", async function () {
    const { contract, student, attacker } = await deployFixture();

    await assert.rejects(
      contract
        .connect(attacker)
        .mintDegree(
          student.address,
          "hash",
          "Course",
          "2026",
          "Fake University"
        ),
      /caller is not authorized/
    );
  });

  it("allows owner to authorize another university minter", async function () {
    const { contract, university, student } = await deployFixture();

    await contract.setMinter(university.address, true);
    await contract
      .connect(university)
      .mintDegree(student.address, "hash2", "MBA", "2026", "Alliance");

    assert.equal(await contract.ownerOf(0), student.address);
  });

  it("enforces soulbound non-transferability", async function () {
    const { contract, student, attacker } = await deployFixture();

    await contract.mintDegree(
      student.address,
      "hash3",
      "B.Tech",
      "2026",
      "Alliance"
    );

    await assert.rejects(
      contract
        .connect(student)
        .transferFrom(student.address, attacker.address, 0),
      /Soulbound token cannot be transferred/
    );
  });

  it("supports revoking an issued certificate", async function () {
    const { contract, student } = await deployFixture();

    await contract.mintDegree(
      student.address,
      "hash4",
      "B.Tech",
      "2026",
      "Alliance"
    );
    assert.equal(await contract.revoked(0), false);

    await contract.revokeDegree(0, "Issued in error");
    assert.equal(await contract.revoked(0), true);

    await assert.rejects(
      contract.revokeDegree(0, "Duplicate"),
      /already revoked/
    );
  });
});
