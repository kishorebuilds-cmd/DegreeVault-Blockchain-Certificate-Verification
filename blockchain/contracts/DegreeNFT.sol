// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC721/ERC721.sol";
import "@openzeppelin/contracts/token/ERC721/extensions/ERC721URIStorage.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

contract DegreeNFT is ERC721, ERC721URIStorage, Ownable {
    uint256 public tokenCounter;

    struct Degree {
        string certificateHash;
        string course;
        string yearOfPassing;
        string universityName;
    }

    mapping(uint256 => Degree) public degrees;
    mapping(uint256 => bool) public revoked;
    mapping(address => bool) public authorizedMinters;

    event DegreeMinted(
        uint256 indexed tokenId,
        address indexed studentWallet,
        string certificateHash,
        string universityName
    );
    event DegreeRevoked(
        uint256 indexed tokenId,
        address indexed revokedBy,
        string reason
    );
    event MinterUpdated(address indexed minter, bool allowed);

    modifier onlyAuthorized() {
        require(
            msg.sender == owner() || authorizedMinters[msg.sender],
            "DegreeNFT: caller is not authorized"
        );
        _;
    }

    constructor() ERC721("DegreeVault Certificate", "DVC") Ownable(msg.sender) {
        tokenCounter = 0;
    }

    function setMinter(address minter, bool allowed) external onlyOwner {
        require(minter != address(0), "DegreeNFT: zero address");
        authorizedMinters[minter] = allowed;
        emit MinterUpdated(minter, allowed);
    }

    function mintDegree(
        address studentWallet,
        string memory certificateHash,
        string memory course,
        string memory yearOfPassing,
        string memory universityName
    ) public onlyAuthorized returns (uint256) {
        return
            _mintDegreeInternal(
                studentWallet,
                certificateHash,
                course,
                yearOfPassing,
                universityName,
                ""
            );
    }

    function mintDegreeWithURI(
        address studentWallet,
        string memory certificateHash,
        string memory course,
        string memory yearOfPassing,
        string memory universityName,
        string memory uri
    ) public onlyAuthorized returns (uint256) {
        return
            _mintDegreeInternal(
                studentWallet,
                certificateHash,
                course,
                yearOfPassing,
                universityName,
                uri
            );
    }

    function _mintDegreeInternal(
        address studentWallet,
        string memory certificateHash,
        string memory course,
        string memory yearOfPassing,
        string memory universityName,
        string memory uri
    ) internal returns (uint256) {
        uint256 tokenId = tokenCounter;
        _safeMint(studentWallet, tokenId);

        degrees[tokenId] = Degree(
            certificateHash,
            course,
            yearOfPassing,
            universityName
        );

        if (bytes(uri).length > 0) {
            _setTokenURI(tokenId, uri);
        }

        tokenCounter++;

        emit DegreeMinted(tokenId, studentWallet, certificateHash, universityName);
        return tokenId;
    }

    function revokeDegree(uint256 tokenId, string memory reason)
        external
        onlyAuthorized
    {
        require(_ownerOf(tokenId) != address(0), "DegreeNFT: nonexistent token");
        require(!revoked[tokenId], "DegreeNFT: already revoked");
        revoked[tokenId] = true;
        emit DegreeRevoked(tokenId, msg.sender, reason);
    }

    // Soulbound enforcement: allow minting (from == 0) and burning (to == 0), block transfers
    function _update(address to, uint256 tokenId, address auth)
        internal
        override(ERC721)
        returns (address)
    {
        address from = _ownerOf(tokenId);
        if (from != address(0) && to != address(0)) {
            revert("DegreeNFT: Soulbound token cannot be transferred");
        }
        return super._update(to, tokenId, auth);
    }

    function tokenURI(uint256 tokenId)
        public
        view
        override(ERC721, ERC721URIStorage)
        returns (string memory)
    {
        return super.tokenURI(tokenId);
    }

    function supportsInterface(bytes4 interfaceId)
        public
        view
        override(ERC721, ERC721URIStorage)
        returns (bool)
    {
        return super.supportsInterface(interfaceId);
    }
}
