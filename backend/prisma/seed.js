/* eslint-disable @typescript-eslint/no-require-imports */
/**
 * Development & Demo Seed Script for E-WasteEPR Backend
 *
 * WARNING: All accounts created by this script are DEVELOPMENT / DEMO accounts
 * with well-known passwords. Do NOT run this in production.
 */

const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding E-WasteEPR development database...');

  const demoPasswordHash = await bcrypt.hash('Demo@12345!', 12);
  const adminPasswordHash = await bcrypt.hash('Admin@12345!', 12);

  // 1. Admin Account [DEV/DEMO]
  const admin = await prisma.user.upsert({
    where: { email: 'admin@ewaste-epr.dev' },
    update: {},
    create: {
      email: 'admin@ewaste-epr.dev',
      passwordHash: adminPasswordHash,
      fullName: 'Platform Admin [DEMO]',
      phone: '+1-555-0100',
      role: 'ADMIN',
      isActive: true,
      emailVerified: true,
    },
  });

  // 2. Two Citizens [DEV/DEMO]
  const citizen1 = await prisma.user.upsert({
    where: { email: 'citizen1@ewaste-epr.dev' },
    update: {},
    create: {
      email: 'citizen1@ewaste-epr.dev',
      passwordHash: demoPasswordHash,
      fullName: 'Aarav Sharma [DEMO]',
      phone: '+1-555-0101',
      address: '101 Green Park Ave',
      city: 'Bengaluru',
      state: 'Karnataka',
      postalCode: '560001',
      role: 'CITIZEN',
      isActive: true,
      emailVerified: true,
    },
  });

  const citizen2 = await prisma.user.upsert({
    where: { email: 'citizen2@ewaste-epr.dev' },
    update: {},
    create: {
      email: 'citizen2@ewaste-epr.dev',
      passwordHash: demoPasswordHash,
      fullName: 'Maya Patel [DEMO]',
      phone: '+1-555-0102',
      address: '202 Lakeview Road',
      city: 'Pune',
      state: 'Maharashtra',
      postalCode: '411001',
      role: 'CITIZEN',
      isActive: true,
      emailVerified: true,
    },
  });

  // 3. Two Collection Centers [DEV/DEMO]
  const center1User = await prisma.user.upsert({
    where: { email: 'center1@ewaste-epr.dev' },
    update: {},
    create: {
      email: 'center1@ewaste-epr.dev',
      passwordHash: demoPasswordHash,
      fullName: 'EcoDrop Bengaluru Hub [DEMO]',
      phone: '+1-555-0201',
      city: 'Bengaluru',
      state: 'Karnataka',
      postalCode: '560002',
      role: 'COLLECTION_CENTER',
      isActive: true,
      emailVerified: true,
    },
  });

  const center1 = await prisma.collectionCenter.upsert({
    where: { userId: center1User.id },
    update: {},
    create: {
      userId: center1User.id,
      name: 'EcoDrop Bengaluru Collection Center [DEMO]',
      licenseNumber: 'CC-KA-2026-001',
      address: '45 Industrial Estate, Peenya',
      city: 'Bengaluru',
      state: 'Karnataka',
      postalCode: '560058',
      capacityKg: 10000,
      operatingHours: 'Mon-Sat 09:00-18:00',
      contactPhone: '+1-555-0201',
      contactEmail: 'center1@ewaste-epr.dev',
      approvalStatus: 'APPROVED',
      approvedAt: new Date(),
      approvedById: admin.id,
    },
  });

  const center2User = await prisma.user.upsert({
    where: { email: 'center2@ewaste-epr.dev' },
    update: {},
    create: {
      email: 'center2@ewaste-epr.dev',
      passwordHash: demoPasswordHash,
      fullName: 'CleanTech Pune Hub [DEMO]',
      phone: '+1-555-0202',
      city: 'Pune',
      state: 'Maharashtra',
      postalCode: '411002',
      role: 'COLLECTION_CENTER',
      isActive: true,
      emailVerified: true,
    },
  });

  const center2 = await prisma.collectionCenter.upsert({
    where: { userId: center2User.id },
    update: {},
    create: {
      userId: center2User.id,
      name: 'CleanTech Pune Collection Center [DEMO]',
      licenseNumber: 'CC-MH-2026-002',
      address: '88 MIDC Chinchwad',
      city: 'Pune',
      state: 'Maharashtra',
      postalCode: '411019',
      capacityKg: 8000,
      operatingHours: 'Mon-Fri 09:00-17:30',
      contactPhone: '+1-555-0202',
      contactEmail: 'center2@ewaste-epr.dev',
      approvalStatus: 'APPROVED',
      approvedAt: new Date(),
      approvedById: admin.id,
    },
  });

  // 4. Two Recyclers [DEV/DEMO]
  const recycler1User = await prisma.user.upsert({
    where: { email: 'recycler1@ewaste-epr.dev' },
    update: {},
    create: {
      email: 'recycler1@ewaste-epr.dev',
      passwordHash: demoPasswordHash,
      fullName: 'GreenCycle Recovery Facility [DEMO]',
      phone: '+1-555-0301',
      city: 'Bengaluru',
      state: 'Karnataka',
      postalCode: '560099',
      role: 'RECYCLER',
      isActive: true,
      emailVerified: true,
    },
  });

  const recycler1 = await prisma.recycler.upsert({
    where: { userId: recycler1User.id },
    update: {},
    create: {
      userId: recycler1User.id,
      facilityName: 'GreenCycle E-Waste Recovery Pvt Ltd [DEMO]',
      certificationNumber: 'REC-KA-2026-101',
      address: 'Plot 12, Electronic City Phase 2',
      city: 'Bengaluru',
      state: 'Karnataka',
      postalCode: '560100',
      processingCapacityKg: 25000,
      acceptedCategories: ['IT_TELECOM', 'CONSUMER_ELECTRONICS', 'BATTERIES_CELLS'],
      contactPhone: '+1-555-0301',
      contactEmail: 'recycler1@ewaste-epr.dev',
      approvalStatus: 'APPROVED',
      approvedAt: new Date(),
      approvedById: admin.id,
    },
  });

  const recycler2User = await prisma.user.upsert({
    where: { email: 'recycler2@ewaste-epr.dev' },
    update: {},
    create: {
      email: 'recycler2@ewaste-epr.dev',
      passwordHash: demoPasswordHash,
      fullName: 'MetroMetals Recycling [DEMO]',
      phone: '+1-555-0302',
      city: 'Pune',
      state: 'Maharashtra',
      postalCode: '411020',
      role: 'RECYCLER',
      isActive: true,
      emailVerified: true,
    },
  });

  await prisma.recycler.upsert({
    where: { userId: recycler2User.id },
    update: {},
    create: {
      userId: recycler2User.id,
      facilityName: 'MetroMetals E-Waste Plant [DEMO]',
      certificationNumber: 'REC-MH-2026-102',
      address: 'Sector 7, Bhosari MIDC',
      city: 'Pune',
      state: 'Maharashtra',
      postalCode: '411026',
      processingCapacityKg: 15000,
      acceptedCategories: ['IT_TELECOM', 'LARGE_APPLIANCES'],
      contactPhone: '+1-555-0302',
      contactEmail: 'recycler2@ewaste-epr.dev',
      approvalStatus: 'PENDING',
    },
  });

  // 5. Two Organizations [DEV/DEMO]
  const org1User = await prisma.user.upsert({
    where: { email: 'org1@ewaste-epr.dev' },
    update: {},
    create: {
      email: 'org1@ewaste-epr.dev',
      passwordHash: demoPasswordHash,
      fullName: 'NovaTech Electronics Corp [DEMO]',
      phone: '+1-555-0401',
      city: 'Bengaluru',
      state: 'Karnataka',
      postalCode: '560001',
      role: 'ORGANIZATION',
      isActive: true,
      emailVerified: true,
    },
  });

  const org1 = await prisma.organization.upsert({
    where: { userId: org1User.id },
    update: {},
    create: {
      userId: org1User.id,
      companyName: 'NovaTech Electronics Corp [DEMO]',
      registrationNumber: 'ORG-CIN-2026-001',
      taxId: 'TAX-NV-001',
      industryType: 'Consumer Electronics',
      eprTargetKg: 5000,
      contactEmail: 'org1@ewaste-epr.dev',
      contactPhone: '+1-555-0401',
      address: '1Tech Park, Whitefield',
      city: 'Bengaluru',
      state: 'Karnataka',
      postalCode: '560066',
      approvalStatus: 'APPROVED',
      approvedAt: new Date(),
      approvedById: admin.id,
    },
  });

  const org2User = await prisma.user.upsert({
    where: { email: 'org2@ewaste-epr.dev' },
    update: {},
    create: {
      email: 'org2@ewaste-epr.dev',
      passwordHash: demoPasswordHash,
      fullName: 'Apex Appliances Ltd [DEMO]',
      phone: '+1-555-0402',
      city: 'Pune',
      state: 'Maharashtra',
      postalCode: '411001',
      role: 'ORGANIZATION',
      isActive: true,
      emailVerified: true,
    },
  });

  const org2 = await prisma.organization.upsert({
    where: { userId: org2User.id },
    update: {},
    create: {
      userId: org2User.id,
      companyName: 'Apex Appliances Ltd [DEMO]',
      registrationNumber: 'ORG-CIN-2026-002',
      taxId: 'TAX-AP-002',
      industryType: 'Home Appliances',
      eprTargetKg: 3500,
      contactEmail: 'org2@ewaste-epr.dev',
      contactPhone: '+1-555-0402',
      address: '99 Hinjewadi Phase 1',
      city: 'Pune',
      state: 'Maharashtra',
      postalCode: '411057',
      approvalStatus: 'APPROVED',
      approvedAt: new Date(),
      approvedById: admin.id,
    },
  });

  // 6. E-Waste Categories
  const categoriesData = [
    {
      code: 'IT_TELECOM',
      name: 'IT & Telecommunication Equipment',
      description: 'Laptops, desktops, servers, routers, smartphones, and tablets.',
      hazardousLevel: 'MODERATE',
      handlingNotes: 'Remove lithium-ion batteries before shredding.',
    },
    {
      code: 'CONSUMER_ELECTRONICS',
      name: 'Consumer Electronics',
      description: 'Televisions, monitors, audio equipment, and gaming consoles.',
      hazardousLevel: 'HIGH',
      handlingNotes: 'Handle LCD/CRT panels with care.',
    },
    {
      code: 'LARGE_APPLIANCES',
      name: 'Large Household Appliances',
      description: 'Refrigerators, washing machines, air conditioners, and microwaves.',
      hazardousLevel: 'HIGH',
      handlingNotes: 'Recover refrigerants prior to metal dismantling.',
    },
    {
      code: 'BATTERIES_CELLS',
      name: 'Batteries & Power Cells',
      description: 'Lithium-ion, NiMH, and lead-acid battery packs.',
      hazardousLevel: 'CRITICAL',
      handlingNotes: 'Store in fire-resistant, insulated containers.',
    },
  ];

  const categories = {};
  for (const cat of categoriesData) {
    categories[cat.code] = await prisma.eWasteCategory.upsert({
      where: { code: cat.code },
      update: {},
      create: cat,
    });
  }

  // 6b. Categories used by the web frontend's pickup form (names must match the frontend list)
  const webCategories = [
    ['MOBILE_PHONES', 'Mobile phones', 'MODERATE', 1.5],
    ['LAPTOPS_COMPUTERS', 'Laptops & computers', 'MODERATE', 1.5],
    ['TVS_MONITORS', 'Televisions & monitors', 'HIGH', 1.2],
    ['BATTERIES', 'Batteries', 'CRITICAL', 2.0],
    ['PRINTERS_SCANNERS', 'Printers & scanners', 'MODERATE', 1.0],
    ['SMALL_APPLIANCES', 'Small appliances', 'LOW', 1.0],
    ['LARGE_APPLIANCES_WEB', 'Large appliances', 'HIGH', 1.0],
    ['CABLES_ACCESSORIES', 'Cables & accessories', 'LOW', 0.8],
  ];
  for (const [code, name, hazardousLevel, creditsPerKg] of webCategories) {
    const cat = await prisma.eWasteCategory.upsert({
      where: { code },
      update: {},
      create: { code, name, hazardousLevel, description: `${name} (web form category)` },
    });
    const hasRule = await prisma.ePRCreditRule.findFirst({ where: { categoryId: cat.id } });
    if (!hasRule) {
      await prisma.ePRCreditRule.create({
        data: {
          name: `${name} Configurable Demo Rule`,
          categoryId: cat.id,
          creditsPerKg,
          minVerifiedWeightKg: 0.1,
          recoveryBonusFactor: 1.0,
          description: `Demo configurable rule: ${creditsPerKg} credits/kg.`,
          createdById: admin.id,
        },
      });
    }
  }

  // 7. Configurable EPR Credit Rules (Demo values — NOT official government mandates)
  const existingRules = await prisma.ePRCreditRule.findMany();
  let itRule = existingRules.find((r) => r.categoryId === categories.IT_TELECOM.id);
  if (!itRule) {
    itRule = await prisma.ePRCreditRule.create({
      data: {
        name: 'IT & Telecom Configurable Demo Rule',
        categoryId: categories.IT_TELECOM.id,
        creditsPerKg: 1.5,
        minVerifiedWeightKg: 0.5,
        recoveryBonusFactor: 1.1,
        description: 'Demo configurable rule for IT equipment (1.5 credits/kg x 1.1 bonus).',
        createdById: admin.id,
      },
    });
  }

  let batteryRule = existingRules.find((r) => r.categoryId === categories.BATTERIES_CELLS.id);
  if (!batteryRule) {
    batteryRule = await prisma.ePRCreditRule.create({
      data: {
        name: 'Batteries Configurable Demo Rule',
        categoryId: categories.BATTERIES_CELLS.id,
        creditsPerKg: 2.0,
        minVerifiedWeightKg: 0.25,
        recoveryBonusFactor: 1.0,
        description: 'Demo configurable rule for batteries (2.0 credits/kg).',
        createdById: admin.id,
      },
    });
  }

  // 8. Sample Pickup Requests
  const pickup1 = await prisma.pickupRequest.upsert({
    where: { trackingCode: 'PKP-DEMO-0001' },
    update: {},
    create: {
      trackingCode: 'PKP-DEMO-0001',
      citizenId: citizen1.id,
      organizationId: org1.id,
      collectionCenterId: center1.id,
      categoryId: categories.IT_TELECOM.id,
      itemDescription: '5 decommissioned office laptops and 2 network switches',
      estimatedWeightKg: 18.5,
      actualWeightKg: 19.2,
      quantity: 7,
      pickupAddress: '101 Green Park Ave',
      city: 'Bengaluru',
      state: 'Karnataka',
      postalCode: '560001',
      status: 'DELIVERED_TO_RECYCLER',
      collectedAt: new Date(Date.now() - 48 * 3600 * 1000),
      statusHistory: {
        create: [
          {
            fromStatus: null,
            toStatus: 'PENDING',
            changedById: citizen1.id,
            reason: 'Initial pickup request',
          },
          {
            fromStatus: 'PENDING',
            toStatus: 'ACCEPTED',
            changedById: center1User.id,
            reason: 'Accepted by EcoDrop Bengaluru',
          },
          {
            fromStatus: 'ACCEPTED',
            toStatus: 'COLLECTED',
            changedById: center1User.id,
            reason: 'Collected 19.2 kg',
          },
          {
            fromStatus: 'COLLECTED',
            toStatus: 'DELIVERED_TO_RECYCLER',
            changedById: recycler1User.id,
            reason: 'Received at GreenCycle Recovery Facility',
          },
        ],
      },
    },
  });

  await prisma.pickupRequest.upsert({
    where: { trackingCode: 'PKP-DEMO-0002' },
    update: {},
    create: {
      trackingCode: 'PKP-DEMO-0002',
      citizenId: citizen2.id,
      organizationId: org2.id,
      collectionCenterId: center2.id,
      categoryId: categories.BATTERIES_CELLS.id,
      itemDescription: 'UPS battery packs and old smartphone batteries',
      estimatedWeightKg: 12.0,
      quantity: 4,
      pickupAddress: '202 Lakeview Road',
      city: 'Pune',
      state: 'Maharashtra',
      postalCode: '411001',
      scheduledDate: new Date(Date.now() + 24 * 3600 * 1000),
      status: 'SCHEDULED',
      statusHistory: {
        create: [
          {
            fromStatus: null,
            toStatus: 'PENDING',
            changedById: citizen2.id,
            reason: 'Initial pickup request',
          },
          {
            fromStatus: 'PENDING',
            toStatus: 'SCHEDULED',
            changedById: center2User.id,
            reason: 'Scheduled for tomorrow',
          },
        ],
      },
    },
  });

  await prisma.pickupRequest.upsert({
    where: { trackingCode: 'PKP-DEMO-0003' },
    update: {},
    create: {
      trackingCode: 'PKP-DEMO-0003',
      citizenId: citizen1.id,
      categoryId: categories.CONSUMER_ELECTRONICS.id,
      itemDescription: '2 old LCD monitors',
      estimatedWeightKg: 9.0,
      quantity: 2,
      pickupAddress: '101 Green Park Ave',
      city: 'Bengaluru',
      state: 'Karnataka',
      postalCode: '560001',
      status: 'PENDING',
      statusHistory: {
        create: [
          {
            fromStatus: null,
            toStatus: 'PENDING',
            changedById: citizen1.id,
            reason: 'Initial pickup request',
          },
        ],
      },
    },
  });

  // 9. Sample Recycling Record + Weight Verification + EPR Credit Transactions
  const rec1 = await prisma.recyclingRecord.upsert({
    where: { batchCode: 'REC-DEMO-0001' },
    update: {},
    create: {
      batchCode: 'REC-DEMO-0001',
      pickupRequestId: pickup1.id,
      recyclerId: recycler1.id,
      collectionCenterId: center1.id,
      categoryId: categories.IT_TELECOM.id,
      receivedWeightKg: 19.2,
      processedWeightKg: 19.0,
      recoveredMaterialKg: 16.5,
      residueWeightKg: 2.5,
      recyclingMethod: 'Automated dismantling & precious metal recovery',
      status: 'COMPLETED',
      isEligibleForEPR: true,
      completedAt: new Date(Date.now() - 12 * 3600 * 1000),
    },
  });

  await prisma.weightVerification.upsert({
    where: { recyclingRecordId: rec1.id },
    update: {},
    create: {
      recyclingRecordId: rec1.id,
      expectedWeightKg: 19.2,
      verifiedWeightKg: 19.0,
      varianceKg: -0.2,
      variancePercent: -1.04,
      verificationStatus: 'VERIFIED',
      weighbridgeRef: 'WB-GC-2026-881',
      verifiedById: recycler1User.id,
      notes: 'Verified within acceptable moisture/dust tolerance.',
    },
  });

  await prisma.ePRCreditTransaction.upsert({
    where: {
      recyclingRecordId_transactionType: {
        recyclingRecordId: rec1.id,
        transactionType: 'ESTIMATED',
      },
    },
    update: {},
    create: {
      transactionCode: 'EPR-DEMO-EST-0001',
      recyclingRecordId: rec1.id,
      organizationId: org1.id,
      ruleId: itRule.id,
      transactionType: 'ESTIMATED',
      status: 'ESTIMATED',
      eligibleWeightKg: 19.2,
      creditsEarned: 31.68,
      calculationNotes: 'Estimated preview based on received weight (19.2 kg x 1.5 x 1.1).',
    },
  });

  await prisma.ePRCreditTransaction.upsert({
    where: {
      recyclingRecordId_transactionType: {
        recyclingRecordId: rec1.id,
        transactionType: 'VERIFIED',
      },
    },
    update: {},
    create: {
      transactionCode: 'EPR-DEMO-VER-0001',
      recyclingRecordId: rec1.id,
      organizationId: org1.id,
      ruleId: itRule.id,
      transactionType: 'VERIFIED',
      status: 'APPROVED',
      eligibleWeightKg: 19.0,
      creditsEarned: 31.35,
      calculationNotes: 'Verified weight (19.0 kg x 1.5 x 1.1) approved by admin.',
      approvedById: admin.id,
      approvedAt: new Date(),
    },
  });

  console.log('\nSeed completed successfully!');
  console.log('--- Development / Demo Accounts ---');
  console.log('ADMIN:             admin@ewaste-epr.dev / Admin@12345!');
  console.log('CITIZEN 1:         citizen1@ewaste-epr.dev / Demo@12345!');
  console.log('CITIZEN 2:         citizen2@ewaste-epr.dev / Demo@12345!');
  console.log('COLLECTION_CENTER: center1@ewaste-epr.dev / Demo@12345! (APPROVED)');
  console.log('COLLECTION_CENTER: center2@ewaste-epr.dev / Demo@12345! (APPROVED)');
  console.log('RECYCLER 1:        recycler1@ewaste-epr.dev / Demo@12345! (APPROVED)');
  console.log('RECYCLER 2:        recycler2@ewaste-epr.dev / Demo@12345! (PENDING)');
  console.log('ORGANIZATION 1:    org1@ewaste-epr.dev / Demo@12345! (APPROVED)');
  console.log('ORGANIZATION 2:    org2@ewaste-epr.dev / Demo@12345! (APPROVED)');
}

main()
  .catch((err) => {
    console.error('Seed error:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
