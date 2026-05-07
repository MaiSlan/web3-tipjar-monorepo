// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

contract TipJar {
    // 1. State Variables (Think of this as our database)
    address payable public owner;

    struct Tip {
        address tipper;
        uint256 timestamp;
        string name;
        string message;
        uint256 amount;
    }

    Tip[] public tips;

    // 2. Events (This lets our React frontend listen for real-time updates)
    event NewTip(
        address indexed from,
        uint256 timestamp,
        string name,
        string message,
        uint256 amount
    );

    // 3. Constructor (Runs exactly once when we deploy the contract)
    constructor() {
        // The person who deploys the contract becomes the owner
        owner = payable(msg.sender); 
    }

    // 4. The Main Function: Receiving the Tip
    // The "payable" keyword is magic—it allows this function to securely receive ETH.
    function sendTip(string memory _name, string memory _message) public payable {
        // Require that they actually sent some ETH
        require(msg.value > 0, "You must send some ETH to tip!");

        // Save the tip to our array (database)
        tips.push(Tip(msg.sender, block.timestamp, _name, _message, msg.value));

        // Broadcast the event to the frontend
        emit NewTip(msg.sender, block.timestamp, _name, _message, msg.value);
    }

    // 5. Read Function: Get all tips
    function getTips() public view returns (Tip[] memory) {
        return tips;
    }

    // 6. Withdraw Function: Let the owner take the money out
    function withdraw() public {
        require(msg.sender == owner, "Only the owner can withdraw these funds!");
        owner.transfer(address(this).balance);
    }
}