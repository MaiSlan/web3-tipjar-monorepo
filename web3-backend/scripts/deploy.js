import hre from "hardhat";

async function main() {
  console.log("Deploying TipJar Smart Contract...");

  // Grab the contract factory
  const TipJar = await hre.ethers.getContractFactory("TipJar");
  
  // Deploy it
  const tipJar = await TipJar.deploy();

  // Wait for it to finish deploying
  await tipJar.waitForDeployment();

  console.log(`✅ TipJar successfully deployed to: ${tipJar.target}`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});