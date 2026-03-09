#!/usr/bin/env node

/**
 * Create keystores using ethers Wallet format (which is compatible with Geth)
 */

const ethers = require("ethers");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const VALIDATORS = [
  {
    name: "Alice",
    address: "0x19E7E376E7C213B7E7e7e46cc70A5dD086DAff2A",
    privateKey:
      "0x1111111111111111111111111111111111111111111111111111111111111111",
  },
  {
    name: "Bob",
    address: "0x1563915e194D8CfBA1943570603F7606A3115508",
    privateKey:
      "0x2222222222222222222222222222222222222222222222222222222222222222",
  },
];

async function main() {
  const keystorePath = path.join(__dirname, "config", "keystores");

  if (fs.existsSync(keystorePath)) {
    fs.rmSync(keystorePath, { recursive: true });
  }
  fs.mkdirSync(keystorePath, { recursive: true });

  console.log("🔐 Creating keystores using ethers.js...\n");

  for (const validator of VALIDATORS) {
    // Create wallet from private key
    const wallet = new ethers.Wallet(validator.privateKey);

    // Encrypt wallet with empty password
    const password = "";
    const jsonEncrypted = await wallet.encrypt(password);
    const jsonObj = JSON.parse(jsonEncrypted);

    //Rename address field to lowercase without 0x
    jsonObj.address = validator.address.toLowerCase().replace(/^0x/, "");

    // Create UTC filename like Geth expects
    const timestamp = new Date()
      .toISOString()
      .replace(/[:.]/g, "-")
      .slice(0, -5);
    const filename = `UTC--${timestamp}--${jsonObj.address}`;
    const filepath = path.join(keystorePath, filename);

    fs.writeFileSync(filepath, JSON.stringify(jsonObj, null, 2));
    console.log(`✓ ${validator.name}: ${filename}`);
  }

  console.log(`\n✨ Keystores created with ethers.js (compatible with Geth)!`);
  console.log(`📁 Location: ${keystorePath}`);
  console.log(`📝 Password: (empty)`);
}

main().catch(console.error);
