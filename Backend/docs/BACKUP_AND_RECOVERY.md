# Backup, Recovery, and Secret Rotation Procedures

## 1. PostgreSQL Backup & Restore

### Daily Logical Backup
```bash
pg_dump --format=custom --no-owner --no-acl "$DATABASE_URL" > "backup_$(date +%Y%m%d_%H%M%S).dump"
```

### Restore Verification
```bash
pg_restore --clean --if-exists --no-owner --dbname="$TARGET_DATABASE_URL" backup_file.dump
```

## 2. Private Document Storage Backup

- When `STORAGE_DRIVER="local_private"`, back up `STORAGE_LOCAL_ROOT` (`./storage/private`) together with PostgreSQL snapshots so `DocumentMetadata.storageKey` and `sha256Hash` remain consistent.
- When `STORAGE_DRIVER="s3"`, enable bucket versioning and cross-region replication.

## 3. Secret Rotation

1. `JWT_ACCESS_SECRET` / `JWT_REFRESH_SECRET`: Rotating `JWT_REFRESH_SECRET` invalidates active refresh tokens and requires re-login.
2. `DOCUMENT_SIGNING_SECRET`: Affects only 2-minute download URLs; safe to rotate anytime.
3. `QR_TOKEN_PEPPER`: Rotating invalidates existing hashed QR tokens and staff invitation codes; regenerate active QRs afterward.
