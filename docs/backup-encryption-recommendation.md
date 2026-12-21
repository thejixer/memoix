# Backup encryption recommendation

## Recommendation

Encrypt exported Memoix backups, while leaving on-device database encryption as a separate future decision. This protects backup files if they are misplaced or exposed; it does not protect the live database file on the device.

Use a maintained cryptography library with authenticated encryption. Generate a random data-encryption key for each backup. Protect that key with both:

- A key derived from a user-chosen passphrase using a recognized, deliberately slow key-derivation function and a random salt.
- A separate, randomly generated recovery key that the user stores outside the backup, such as in a password manager or a safe physical location.

Either secret can then unlock the same backup. Do not hard-code a key in the app or store the recovery key unprotected in the backup. Keep the encryption format versioned and include the parameters needed to derive and verify keys, but never the secrets themselves.

## Restore reliability

Absolute recovery cannot be guaranteed: if both secrets are lost or every backup copy is damaged, the data cannot be recovered. Reduce that risk by preserving the original backup, decrypting and validating a staged copy before replacing live data, checking database integrity and supported schema version, and periodically testing a full restore. Keep old backups until the restored data has been checked.

Use authenticated encryption so restore detects tampering or a wrong key before accepting the data. Keep the current database intact if decryption, validation, or restore fails. A versioned backup format should allow future app versions to identify and migrate older supported backups.

## Scope and tradeoffs

- Encrypted exports protect copies of the backup, not the live SQLite database. The app lock is a UI gate and does not encrypt that database.
- A strong passphrase helps resist offline guessing. The separate random recovery key provides another recovery path, but it must be kept separately and safely.
- Open-source code is compatible with strong encryption: the encryption method can be public while the key remains secret. Anyone who gets the backup and neither secret should not be able to decrypt it merely by reading the app source.
- Prefer established cryptographic libraries and formats; do not implement encryption primitives or invent a backup cipher in Memoix.

## References

- [OWASP Cryptographic Storage Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Cryptographic_Storage_Cheat_Sheet.html)
- [OWASP Key Management Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Key_Management_Cheat_Sheet.html)
- [NIST SP 800-132: Password-Based Key Derivation for Storage Applications](https://csrc.nist.gov/pubs/sp/800/132/final)
