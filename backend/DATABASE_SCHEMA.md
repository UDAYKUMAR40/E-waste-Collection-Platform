# E-WasteEPR Database Schema

Database: **PostgreSQL** managed via **Prisma ORM** (`prisma/schema.prisma`).

## Models Overview (15 Models)

1. **`User`** — Core identity for all 5 roles (`CITIZEN`, `COLLECTION_CENTER`, `RECYCLER`, `ORGANIZATION`, `ADMIN`), storing `passwordHash`, `isActive`, `resetTokenHash`, `resetTokenExpiresAt`, and `lastLoginAt`.
2. **`Organization`** — Producer/brand profile (`1:1` with `User`), tracking `registrationNumber`, `eprTargetKg`, and `approvalStatus`.
3. **`CollectionCenter`** — Licensed collection hub (`1:1` with `User`), tracking `licenseNumber`, `capacityKg`, and `approvalStatus`.
4. **`Recycler`** — Certified recycling facility (`1:1` with `User`), tracking `certificationNumber`, `processingCapacityKg`, `acceptedCategories`, and `approvalStatus`.
5. **`EWasteCategory`** — Configurable e-waste categories (`code`, `name`, `hazardousLevel`, `handlingNotes`).
6. **`PickupRequest`** — E-waste pickup lifecycle (`trackingCode`, `estimatedWeightKg`, `actualWeightKg`, `status`, linked to citizen, optional organization, collection center, and category).
7. **`PickupAssignment`** — Collection staff & vehicle assignments for a `PickupRequest`.
8. **`PickupStatusHistory`** — Immutable audit trail of every `PickupStatus` transition.
9. **`RecyclingRecord`** — Batch processing record (`batchCode`) linking `PickupRequest`, `Recycler`, `CollectionCenter`, and `EWasteCategory`, with `isEligibleForEPR` flag.
10. **`WeightVerification`** — `1:1` verification record for a `RecyclingRecord`, computing `varianceKg` and `variancePercent` and setting `verificationStatus` (`PENDING`, `VERIFIED`, `DISCREPANCY`, `REJECTED`).
11. **`EPRCreditRule`** — Configurable category-based conversion rules (`creditsPerKg`, `minVerifiedWeightKg`, `recoveryBonusFactor`). Clearly marked as configurable platform rules rather than official government mandates.
12. **`EPRCreditTransaction`** — Credit ledger (`ESTIMATED` vs `VERIFIED`, with `status`: `ESTIMATED`, `PENDING_APPROVAL`, `APPROVED`, `REJECTED`, `REVOKED`). Enforces `@@unique([recyclingRecordId, transactionType])` to prevent duplicate credit generation.
13. **`Document`** — Uploaded supporting documents (`PICKUP_PHOTO`, `WEIGHBRIDGE_SLIP`, `RECYCLING_CERTIFICATE`, etc.) linked to pickups, recycling records, or entities.
14. **`Notification`** — In-app notifications for users across pickup, assignment, recycling, credit, and approval events.
15. **`AuditLog`** — Security and administrative audit trail recording actor, role, action, entity type/ID, JSON details, IP address, and user agent.
