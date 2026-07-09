// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

contract IdentityPrefs {
    struct UserPrefs {
        bool allowPersonal;
        bool allowAnonymous;
        bytes32 semaphoreCommit;
    }

    mapping(address => UserPrefs) private prefs;

    event PrefsUpdated(address indexed user, bool allowPersonal, bool allowAnonymous);
    event SemaphoreCommitSet(address indexed user, bytes32 commit);

    function setPrefs(bool _personal, bool _anon) external {
        prefs[msg.sender].allowPersonal = _personal;
        prefs[msg.sender].allowAnonymous = _anon;
        emit PrefsUpdated(msg.sender, _personal, _anon);
    }

    function setSemaphoreCommit(bytes32 _commit) external {
        prefs[msg.sender].semaphoreCommit = _commit;
        emit SemaphoreCommitSet(msg.sender, _commit);
    }

    function getPrefs(address user) external view returns (bool, bool, bytes32) {
        UserPrefs memory p = prefs[user];
        return (p.allowPersonal, p.allowAnonymous, p.semaphoreCommit);
    }
}

