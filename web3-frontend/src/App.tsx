import { useState, useEffect } from 'react';
import { ethers } from 'ethers';
import './App.css';

declare global {
  interface Window {
    ethereum?: any;
  }
}

export default function App() {
  const [count, setCount] = useState(0);
  const CONTRACT_ADDRESS = "0xCE875E0736Af27eDFE66797e32bfD269539aDBe6";
  const contractABI = [
    "function sendTip(string memory _name, string memory _message) public payable",
    "function getTips() public view returns (tuple(address tipper, uint256 timestamp, string name, string message, uint256 amount)[])",
    "function withdraw() public",
    "function owner() public view returns (address)"
  ];
  const [name, setName] = useState("");
  const [message, setMessage] = useState("");
  const [walletAddress, setWalletAddress] = useState("");
  const [isMining, setIsMining] = useState(false);
  const [tips, setTips] = useState<any[]>([]);
  const [isOwner, setIsOwner] = useState(false);
  const [contractBalance, setContractBalance] = useState("0");

  // Ask the browser to pop open MetaMask and request connection
  const connectWallet = async () => {
    try {
      if (!window.ethereum) {
        alert("Please install MetaMask!");
        return;
      }
      
      const accounts = await window.ethereum.request({ method: 'eth_requestAccounts' });
      setWalletAddress(accounts[0]);
      console.log("Connected:", accounts[0]);
    } catch (error) {
      console.error("Error connecting:", error);
    }
  };

  const fetchTips = async () => {
    try {
      if (window.ethereum) {
        // We only need a Provider to read data (no Signer needed because it's free!)
        const provider = new ethers.BrowserProvider(window.ethereum);
        const tipJarContract = new ethers.Contract(CONTRACT_ADDRESS, contractABI, provider);

        console.log("Fetching tips from the blockchain...");
        const tipsData = await tipJarContract.getTips();

        // The blockchain returns raw data. We need to clean it up for our UI.
        const cleanTips = tipsData.map((tip: any) => {
          return {
            address: tip.tipper,
            timestamp: new Date(Number(tip.timestamp) * 1000).toLocaleString(), // Convert Unix time to human date
            name: tip.name,
            message: tip.message,
            amount: ethers.formatEther(tip.amount) // Convert Wei back to ETH
          };
        });

        // Reverse the array so the newest tips show up first at the top
        setTips(cleanTips.reverse());
      }
    } catch (error) {
      console.error("Error fetching tips:", error);
    }
  };

  const checkOwnerAndBalance = async () => {
    try {
      if (window.ethereum && walletAddress) {
        const provider = new ethers.BrowserProvider(window.ethereum);
        const tipJarContract = new ethers.Contract(CONTRACT_ADDRESS, contractABI, provider);

        // 1. Get the owner's address from the contract
        const contractOwner = await tipJarContract.owner();
        
        // 2. Check if the connected wallet matches the owner
        // (We convert both to lowercase because Web3 addresses are case-insensitive)
        if (walletAddress.toLowerCase() === contractOwner.toLowerCase()) {
          setIsOwner(true);
        } else {
          setIsOwner(false);
        }

        // 3. Check how much money is inside the contract
        const balance = await provider.getBalance(CONTRACT_ADDRESS);
        setContractBalance(ethers.formatEther(balance));
      }
    } catch (error) {
      console.error("Error checking owner:", error);
    }
  };

  const withdrawFunds = async () => {
    try {
      if (!window.ethereum) return;
      setIsMining(true);
      
      const provider = new ethers.BrowserProvider(window.ethereum);
      const signer = await provider.getSigner(); // We need a signer to approve the withdrawal
      const tipJarContract = new ethers.Contract(CONTRACT_ADDRESS, contractABI, signer);

      console.log("Withdrawing funds...");
      const tx = await tipJarContract.withdraw();
      await tx.wait(); // Wait for the network to process it
      
      setIsMining(false);
      alert("Withdrawal successful! The ETH is in your wallet.");
      checkOwnerAndBalance(); // Refresh the balance to show 0
    } catch (error: any) {
      console.error("Error withdrawing:", error);
      setIsMining(false);
      alert(error.reason || "Error withdrawing funds.");
    }
  };

  useEffect(() => {
    if (walletAddress) {
      checkOwnerAndBalance();
    }
  }, [walletAddress]);

  useEffect(() => {
    fetchTips();
  }, []);

  // Build the transaction and send it to the blockchain
  const sendTip = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!window.ethereum) return;

    try {
      setIsMining(true);
      
      // Connect to the network via MetaMask
      const provider = new ethers.BrowserProvider(window.ethereum);
      // Get the specific user who is logged in
      const signer = await provider.getSigner();
      // Create a connection to our specific smart contract
      const tipJarContract = new ethers.Contract(CONTRACT_ADDRESS, contractABI, signer);

      console.log("Sending transaction...");
      
      // Call the sendTip function from our Solidity code!
      // We pass the name, message, and an object defining how much ETH to send
      const tx = await tipJarContract.sendTip(
        name ? name : "Anonymous", 
        message ? message : "Have a coffee!", 
        { value: ethers.parseEther("0.01") } // Converts 0.01 to Wei (blockchain math)
      );

      console.log("Mining transaction... Hash:", tx.hash);
      
      // Wait for the blockchain to permanently record the transaction
      await tx.wait();
      
      console.log("Mined! Tip successful.");
      setName("");
      setMessage("");
      setIsMining(false);
      fetchTips(); 
      alert("Tip successful! Thank you!");

    } catch (error) {
      console.error("Error sending tip:", error);
      setIsMining(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-900 text-white flex flex-col items-center py-20 font-sans px-4">
      
      {/* NEW: THE OWNER's VAULT (Only shows if isOwner is true) */}
      {isOwner && (
        <div className="max-w-md w-full bg-amber-500/10 border border-amber-500/50 p-6 rounded-2xl mb-8 flex justify-between items-center shadow-lg shadow-amber-500/5">
          <div>
            <h2 className="text-amber-500 font-bold text-sm uppercase tracking-wider mb-1">Owner Vault</h2>
            <p className="text-2xl font-mono text-white">{contractBalance} <span className="text-amber-500/70 text-lg">ETH</span></p>
          </div>
          <button 
            onClick={withdrawFunds}
            disabled={isMining || contractBalance === "0.0"}
            className={`font-bold py-2 px-6 rounded-xl transition-all ${
              isMining || contractBalance === "0.0"
              ? "bg-slate-700 text-slate-500 cursor-not-allowed" 
              : "bg-amber-500 hover:bg-amber-400 text-slate-900 shadow-md hover:shadow-amber-500/20"
            }`}
          >
            {isMining ? "Mining..." : "Withdraw"}
          </button>
        </div>
      )}

      {/* TIPPING CARD */}
      <div className="max-w-md w-full bg-slate-800 p-8 rounded-2xl shadow-xl border border-slate-700 mb-8">
        <h1 className="text-3xl font-bold text-center mb-2 text-transparent bg-clip-text bg-gradient-to-r from-blue-400 to-purple-500">
          Web3 Tip Jar
        </h1>
        <p className="text-slate-400 text-center mb-8">Send a message and some test ETH!</p>

        {!walletAddress ? (
          <button 
            onClick={connectWallet}
            className="w-full bg-blue-600 hover:bg-blue-500 text-white font-bold py-3 px-4 rounded-xl transition-colors"
          >
            Connect MetaMask
          </button>
        ) : (
          <form onSubmit={sendTip} className="space-y-4">
            <div className="bg-slate-900/50 p-3 rounded-lg border border-slate-700 mb-4 text-center flex flex-col items-center">
              <span className="text-xs text-slate-400 block mb-1">Connected Wallet:</span>
              <span className="text-sm font-mono text-blue-400 bg-blue-500/10 px-3 py-1 rounded-full">
                {walletAddress.slice(0, 6)}...{walletAddress.slice(-4)}
              </span>
              {isOwner && <span className="mt-2 text-[10px] uppercase font-bold text-amber-500 bg-amber-500/10 px-2 py-0.5 rounded">Admin Mode</span>}
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1">Your Name</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full bg-slate-900 border border-slate-700 rounded-lg px-4 py-2 focus:ring-2 focus:ring-blue-500 outline-none"
                placeholder="Anonymous"
              />
            </div>
            
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1">Message</label>
              <textarea
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                className="w-full bg-slate-900 border border-slate-700 rounded-lg px-4 py-2 focus:ring-2 focus:ring-blue-500 outline-none"
                placeholder="Great project!"
                rows={3}
              />
            </div>

            <button 
              type="submit"
              disabled={isMining}
              className={`w-full text-white font-bold py-3 px-4 rounded-xl transition-all ${
                isMining 
                ? "bg-slate-600 cursor-not-allowed" 
                : "bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-500 hover:to-purple-500 shadow-lg hover:shadow-blue-500/20"
              }`}
            >
              {isMining ? "Mining Transaction..." : "Send Tip (0.01 ETH)"}
            </button>
          </form>
        )}
      </div>

      {/* WALL OF FAME */}
      {tips.length > 0 && (
        <div className="max-w-md w-full">
          <h2 className="text-xl font-bold mb-4 text-slate-300 flex items-center gap-2">
            Wall of Fame 
            <span className="bg-blue-500/20 text-blue-400 text-xs px-2 py-0.5 rounded-full">{tips.length}</span>
          </h2>
          <div className="space-y-4">
            {tips.map((tip, index) => (
              <div key={index} className="bg-slate-800 p-4 rounded-xl border border-slate-700 shadow-sm hover:border-slate-600 transition-colors">
                <div className="flex justify-between items-start mb-2">
                  <span className="font-bold text-blue-400">{tip.name}</span>
                  <span className="text-xs text-slate-400 bg-slate-900 px-2 py-1 rounded-md border border-slate-700">
                    {tip.amount} ETH
                  </span>
                </div>
                <p className="text-slate-300 text-sm mb-3">"{tip.message}"</p>
                <div className="flex justify-between items-center text-xs text-slate-500 border-t border-slate-700 pt-2 mt-2">
                  <span>{tip.timestamp}</span>
                  <span className="font-mono">{tip.address.slice(0, 6)}...{tip.address.slice(-4)}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}