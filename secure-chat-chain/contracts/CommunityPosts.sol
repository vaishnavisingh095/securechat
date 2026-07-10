// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

interface ISemaphoreVerifier {
    function verifyProof(
        uint256 merkleRoot,
        uint256 nullifierHash,
        uint256 signalHash,
        uint256 externalNullifier,
        uint256[8] calldata proof
    ) external view;
}

contract CommunityPosts {
    ISemaphoreVerifier public verifier;

    struct Post {
        uint256 id;
        string ipfsCid;
        uint256 timestamp;
        bool isAnon;
        address author; // zero address for anon
        string handle;  // optional pseudonym
    }

    uint256 public lastPostId;
    mapping(uint256 => Post) public posts;
    mapping(uint256 => bool) public usedNullifiers;

    event PostCreated(
        uint256 indexed id,
        bool isAnon,
        address indexed author,
        string handle,
        string ipfsCid,
        uint256 timestamp
    );

    constructor(address _verifier) {
        verifier = ISemaphoreVerifier(_verifier);
    }

    // Pseudonymous post (wallet known, but can show handle)
    function createPseudonymousPost(string calldata _ipfsCid, string calldata _handle) external {
        lastPostId++;
        posts[lastPostId] = Post({
            id: lastPostId,
            ipfsCid: _ipfsCid,
            timestamp: block.timestamp,
            isAnon: false,
            author: msg.sender,
            handle: _handle
        });

        emit PostCreated(lastPostId, false, msg.sender, _handle, _ipfsCid, block.timestamp);
    }

    // Anonymous post (using Semaphore proof)
    function createAnonPost(
        uint256 merkleRoot,
        uint256 nullifierHash,
        uint256 signalHash,
        uint256 externalNullifier,
        uint256[8] calldata proof,
        string calldata _ipfsCid
    ) external {
        require(!usedNullifiers[nullifierHash], "Nullifier already used");
        verifier.verifyProof(merkleRoot, nullifierHash, signalHash, externalNullifier, proof);
        usedNullifiers[nullifierHash] = true;

        lastPostId++;
        posts[lastPostId] = Post({
            id: lastPostId,
            ipfsCid: _ipfsCid,
            timestamp: block.timestamp,
            isAnon: true,
            author: address(0),
            handle: ""
        });

        emit PostCreated(lastPostId, true, address(0), "", _ipfsCid, block.timestamp);
    }
}

