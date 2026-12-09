import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function ensureDonationHistoryRecords(client: PrismaClient) {
  const existingCerts = await client.donationRecord.count({ where: { recordCode: { not: null } } });
  if (existingCerts > 0) return;

  const [donorAsha, bankKims, bankBlr, bankSdm, bankKle] = await Promise.all([
    client.donorProfile.findUnique({ where: { donorCode: "LL-D1001" } }),
    client.bloodBank.findFirst({ where: { name: { contains: "KIMS" } } }),
    client.bloodBank.findFirst({ where: { name: { contains: "Bengaluru Lifeline" } } }),
    client.bloodBank.findFirst({ where: { name: { contains: "SDM" } } }),
    client.bloodBank.findFirst({ where: { name: { contains: "KLE" } } }),
  ]);

  const records = [
    {
      recordCode: "LL-HIST-1001",
      donorId: donorAsha?.id ?? null,
      donorName: "Asha Kulkarni",
      donorEmail: "donor@lifelink.demo",
      bloodGroup: "O-",
      city: "Hubballi",
      district: "Dharwad",
      bloodBankId: bankKims?.id ?? null,
      bloodBankName: "KIMS Regional Blood Bank",
      component: "Whole Blood",
      units: 1,
      donationDate: "2026-07-10",
      donatedAt: new Date("2026-07-10T10:00:00Z"),
      verificationStatus: "VERIFIED",
      donationStatus: "COMPLETED",
      verifiedBy: "KIMS Blood Bank Staff",
      verifiedAt: new Date("2026-07-10T14:30:00Z"),
      verifiedByStaff: true,
      certificateId: "CERT-LL-1001-2026",
      certificateVerificationId: "VER-LL-8A41C9",
      certificateEnabled: true,
      isDemo: false,
    },
    {
      recordCode: "LL-HIST-1002",
      donorId: null,
      donorName: "Imran Shaikh",
      donorEmail: "imran.shaikh@lifelink.health",
      bloodGroup: "O+",
      city: "Belagavi",
      district: "Belagavi",
      bloodBankId: bankKle?.id ?? null,
      bloodBankName: "KLE Dr. Prabhakar Kore Hospital",
      component: "Whole Blood",
      units: 1,
      donationDate: "2026-04-20",
      donatedAt: new Date("2026-04-20T11:30:00Z"),
      verificationStatus: "VERIFIED",
      donationStatus: "COMPLETED",
      verifiedBy: "Dr. Kavita Rao",
      verifiedAt: new Date("2026-04-20T16:15:00Z"),
      verifiedByStaff: true,
      certificateId: "CERT-LL-1002-2026",
      certificateVerificationId: "VER-LL-5B29E1",
      certificateEnabled: true,
      isDemo: false,
    },
    {
      recordCode: "LL-HIST-1003",
      donorId: null,
      donorName: "Priya Nair",
      donorEmail: "priya.nair@lifelink.health",
      bloodGroup: "AB+",
      city: "Bengaluru",
      district: "Bengaluru Urban",
      bloodBankId: bankBlr?.id ?? null,
      bloodBankName: "Bengaluru Lifeline Blood Bank",
      component: "Platelets (RDP/SDP)",
      units: 1,
      donationDate: "2026-05-12",
      donatedAt: new Date("2026-05-12T09:45:00Z"),
      verificationStatus: "VERIFIED",
      donationStatus: "COMPLETED",
      verifiedBy: "Bengaluru Lifeline Blood Bank",
      verifiedAt: new Date("2026-05-12T11:45:00Z"),
      verifiedByStaff: true,
      certificateId: "CERT-LL-1003-2026",
      certificateVerificationId: "VER-LL-7D12F4",
      certificateEnabled: true,
      isDemo: false,
    },
    {
      recordCode: "LL-HIST-1004",
      donorId: null,
      donorName: "Ravi Patil",
      donorEmail: "ravi.patil@lifelink.health",
      bloodGroup: "B+",
      city: "Dharwad",
      district: "Dharwad",
      bloodBankId: bankSdm?.id ?? null,
      bloodBankName: "SDM Medical Centre & Blood Unit",
      component: "Whole Blood",
      units: 1,
      donationDate: "2026-06-02",
      donatedAt: new Date("2026-06-02T12:20:00Z"),
      verificationStatus: "VERIFIED",
      donationStatus: "COMPLETED",
      verifiedBy: "Dr. Kavita Rao",
      verifiedAt: new Date("2026-06-02T17:10:00Z"),
      verifiedByStaff: true,
      certificateId: "CERT-LL-1004-2026",
      certificateVerificationId: "VER-LL-3C90B2",
      certificateEnabled: true,
      isDemo: false,
    },
    {
      recordCode: "LL-HIST-1005",
      donorId: null,
      donorName: "Meera Sharma",
      donorEmail: "meera.sharma@lifelink.health",
      bloodGroup: "A+",
      city: "Hubballi",
      district: "Dharwad",
      bloodBankId: bankKims?.id ?? null,
      bloodBankName: "KIMS Regional Blood Bank",
      component: "Whole Blood",
      units: 1,
      donationDate: "2026-10-15",
      donatedAt: new Date("2026-10-15T12:00:00Z"),
      verificationStatus: "PENDING",
      donationStatus: "COMPLETED",
      verifiedByStaff: false,
      certificateEnabled: false,
      isDemo: false,
    },
  ];

  for (const r of records) {
    await client.donationRecord.create({ data: r });
  }
}

export async function seedDatabase(client: PrismaClient = prisma) {
  const existingUsers = await client.user.count();
  if (existingUsers > 0) {
    await ensureDonationHistoryRecords(client);
    return;
  }

  const demoPasswordHash = await bcrypt.hash("LifeLink@2026", 10);

  // 1. Core Demo Accounts for all 4 roles
  const adminUser = await client.user.create({
    data: {
      email: "admin@lifelink.demo",
      phone: "+91 80000 10001",
      fullName: "Dr. Kavita Rao",
      passwordHash: demoPasswordHash,
      role: "ADMIN",
      verified: true,
      isDemo: true,
    },
  });

  const seekerUser = await client.user.create({
    data: {
      email: "seeker@lifelink.demo",
      phone: "+91 98111 22001",
      fullName: "Rohan Deshmukh",
      passwordHash: demoPasswordHash,
      role: "SEEKER",
      verified: true,
      isDemo: true,
    },
  });

  const bankUser1 = await client.user.create({
    data: {
      email: "bank@lifelink.demo",
      phone: "+91 836 225 4100",
      fullName: "KIMS Blood Bank Staff",
      passwordHash: demoPasswordHash,
      role: "BLOOD_BANK",
      verified: true,
      isDemo: true,
    },
  });

  const bankUser2 = await client.user.create({
    data: {
      email: "apollo.bank@lifelink.demo",
      phone: "+91 80 2630 4050",
      fullName: "Bengaluru Lifeline Blood Bank",
      passwordHash: demoPasswordHash,
      role: "BLOOD_BANK",
      verified: true,
      isDemo: true,
    },
  });

  // 2. Demo Donors across India
  const donorSeeds = [
    {
      email: "donor@lifelink.demo",
      phone: "+91 98450 11210",
      fullName: "Asha Kulkarni",
      donorCode: "LL-D1001",
      dob: new Date("1997-05-14"),
      age: 29,
      bloodGroup: "O-",
      gender: "female",
      state: "Karnataka",
      district: "Dharwad",
      city: "Hubballi",
      lat: 15.3647,
      lng: 75.124,
      lastDonationDate: new Date("2026-07-10"),
      availability: "AVAILABLE",
      verified: true,
      donationsCount: 4,
    },
    {
      email: "ravi.demo@lifelink.demo",
      phone: "+91 97410 22455",
      fullName: "Ravi Patil",
      donorCode: "LL-D1002",
      dob: new Date("1994-09-20"),
      age: 32,
      bloodGroup: "B+",
      gender: "male",
      state: "Karnataka",
      district: "Dharwad",
      city: "Dharwad",
      lat: 15.4589,
      lng: 75.0078,
      lastDonationDate: new Date("2026-06-02"),
      availability: "AVAILABLE",
      verified: true,
      donationsCount: 2,
    },
    {
      email: "meera.demo@lifelink.demo",
      phone: "+91 99001 33302",
      fullName: "Meera Sharma",
      donorCode: "LL-D1003",
      dob: new Date("1999-01-12"),
      age: 27,
      bloodGroup: "A+",
      gender: "female",
      state: "Karnataka",
      district: "Dharwad",
      city: "Hubballi",
      lat: 15.3512,
      lng: 75.1378,
      lastDonationDate: new Date("2026-10-15"),
      availability: "WEEKENDS",
      verified: true,
      donationsCount: 1,
    },
    {
      email: "imran.demo@lifelink.demo",
      phone: "+91 96112 44871",
      fullName: "Imran Shaikh",
      donorCode: "LL-D1004",
      dob: new Date("1992-03-08"),
      age: 34,
      bloodGroup: "O+",
      gender: "male",
      state: "Karnataka",
      district: "Belagavi",
      city: "Belagavi",
      lat: 15.8497,
      lng: 74.4977,
      lastDonationDate: new Date("2026-04-20"),
      availability: "EMERGENCIES",
      verified: true,
      donationsCount: 6,
    },
    {
      email: "priya.demo@lifelink.demo",
      phone: "+91 98802 55764",
      fullName: "Priya Nair",
      donorCode: "LL-D1005",
      dob: new Date("1996-11-30"),
      age: 30,
      bloodGroup: "AB+",
      gender: "female",
      state: "Karnataka",
      district: "Bengaluru Urban",
      city: "Bengaluru",
      lat: 12.9716,
      lng: 77.5946,
      lastDonationDate: new Date("2026-05-12"),
      availability: "AVAILABLE",
      verified: true,
      donationsCount: 3,
    },
    {
      email: "suresh.demo@lifelink.demo",
      phone: "+91 90350 66128",
      fullName: "Suresh Menon",
      donorCode: "LL-D1006",
      dob: new Date("1990-08-22"),
      age: 36,
      bloodGroup: "A-",
      gender: "male",
      state: "Maharashtra",
      district: "Pune",
      city: "Pune",
      lat: 18.5204,
      lng: 73.8567,
      lastDonationDate: new Date("2026-07-01"),
      availability: "AVAILABLE",
      verified: true,
      donationsCount: 2,
    },
    {
      email: "fatima.demo@lifelink.demo",
      phone: "+91 95380 77640",
      fullName: "Fatima Begum",
      donorCode: "LL-D1007",
      dob: new Date("2000-02-18"),
      age: 26,
      bloodGroup: "B-",
      gender: "female",
      state: "Karnataka",
      district: "Dharwad",
      city: "Hubballi",
      lat: 15.3701,
      lng: 75.1185,
      lastDonationDate: null,
      availability: "AVAILABLE",
      verified: false,
      donationsCount: 0,
    },
  ];

  const createdDonors = [];
  for (const d of donorSeeds) {
    const u = await client.user.create({
      data: {
        email: d.email,
        phone: d.phone,
        fullName: d.fullName,
        passwordHash: demoPasswordHash,
        role: "DONOR",
        verified: true,
        isDemo: true,
      },
    });
    const dp = await client.donorProfile.create({
      data: {
        userId: u.id,
        donorCode: d.donorCode,
        fullName: d.fullName,
        dob: d.dob,
        age: d.age,
        bloodGroup: d.bloodGroup,
        gender: d.gender,
        phone: d.phone,
        state: d.state,
        district: d.district,
        city: d.city,
        lat: d.lat,
        lng: d.lng,
        lastDonationDate: d.lastDonationDate,
        availability: d.availability,
        emergencyConsent: true,
        verified: d.verified,
        isDemo: true,
        donationHistory: d.donationsCount > 0 ? `${d.donationsCount} verified voluntary donations` : "New donor",
      },
    });
    createdDonors.push({ profile: dp, count: d.donationsCount, user: u });
  }

  // 3. Verified Blood Banks & Hospitals
  const kimsBank = await client.bloodBank.create({
    data: {
      userId: bankUser1.id,
      name: "KIMS Regional Blood Bank",
      licenseNo: "KA-BB-2026-0101",
      isHospital: false,
      verified: true,
      state: "Karnataka",
      district: "Dharwad",
      city: "Hubballi",
      address: "PB Road, Vidyanagar, Hubballi",
      phone: "+91 836 225 4100",
      lat: 15.3617,
      lng: 75.1282,
      isDemo: true,
    },
  });

  const blrBank = await client.bloodBank.create({
    data: {
      userId: bankUser2.id,
      name: "Bengaluru Lifeline Blood Bank",
      licenseNo: "KA-BB-2026-0204",
      isHospital: false,
      verified: true,
      state: "Karnataka",
      district: "Bengaluru Urban",
      city: "Bengaluru",
      address: "Bannerghatta Main Road, Bengaluru",
      phone: "+91 80 2630 4050",
      lat: 12.9052,
      lng: 77.5994,
      isDemo: true,
    },
  });

  const sdmHospital = await client.bloodBank.create({
    data: {
      name: "SDM Medical Centre & Blood Unit",
      licenseNo: "KA-HS-2026-0309",
      isHospital: true,
      verified: true,
      state: "Karnataka",
      district: "Dharwad",
      city: "Dharwad",
      address: "Sattur Colony, Dharwad",
      phone: "+91 836 247 7000",
      lat: 15.4241,
      lng: 75.0419,
      isDemo: true,
    },
  });

  const kleHospital = await client.bloodBank.create({
    data: {
      name: "KLE Dr. Prabhakar Kore Hospital",
      licenseNo: "KA-HS-2026-0412",
      isHospital: true,
      verified: true,
      state: "Karnataka",
      district: "Belagavi",
      city: "Belagavi",
      address: "Nehru Nagar, Belagavi",
      phone: "+91 831 247 3777",
      lat: 15.8819,
      lng: 74.5187,
      isDemo: true,
    },
  });

  // 4. Inventory items (including low-stock and near-expiry demo cases)
  const in10Days = new Date(Date.now() + 10 * 86400000);
  const in3Days = new Date(Date.now() + 3 * 86400000);
  const in25Days = new Date(Date.now() + 25 * 86400000);

  const inventorySeed = [
    { bloodBankId: kimsBank.id, bloodGroup: "O+", component: "Whole Blood", units: 14, expiresAt: in25Days },
    { bloodBankId: kimsBank.id, bloodGroup: "O-", component: "Whole Blood", units: 2, expiresAt: in3Days },
    { bloodBankId: kimsBank.id, bloodGroup: "A+", component: "Packed Red Blood Cells (PRBC)", units: 11, expiresAt: in25Days },
    { bloodBankId: kimsBank.id, bloodGroup: "B+", component: "Whole Blood", units: 9, expiresAt: in10Days },
    { bloodBankId: kimsBank.id, bloodGroup: "AB-", component: "Fresh Frozen Plasma (FFP)", units: 1, expiresAt: in10Days },
    { bloodBankId: kimsBank.id, bloodGroup: "B-", component: "Platelets (RDP/SDP)", units: 2, expiresAt: in3Days },
    { bloodBankId: blrBank.id, bloodGroup: "O-", component: "Packed Red Blood Cells (PRBC)", units: 7, expiresAt: in25Days },
    { bloodBankId: blrBank.id, bloodGroup: "A+", component: "Whole Blood", units: 16, expiresAt: in25Days },
    { bloodBankId: blrBank.id, bloodGroup: "AB+", component: "Platelets (RDP/SDP)", units: 5, expiresAt: in3Days },
    { bloodBankId: sdmHospital.id, bloodGroup: "O+", component: "Packed Red Blood Cells (PRBC)", units: 8, expiresAt: in25Days },
    { bloodBankId: sdmHospital.id, bloodGroup: "A-", component: "Whole Blood", units: 2, expiresAt: in10Days },
    { bloodBankId: kleHospital.id, bloodGroup: "B+", component: "Whole Blood", units: 12, expiresAt: in25Days },
  ];

  await client.inventoryItem.createMany({ data: inventorySeed });

  // 5. Emergency Requests with 7-stage Rescue Tracker & Donor Circle
  const req1 = await client.bloodRequest.create({
    data: {
      requestCode: "LL-REQ-901",
      requesterId: seekerUser.id,
      patientRef: "Patient Ward-4B",
      bloodGroup: "O-",
      component: "Packed Red Blood Cells (PRBC)",
      units: 2,
      hospitalName: "SDM Medical Centre",
      hospitalAddress: "Sattur Colony, Dharwad",
      city: "Dharwad",
      district: "Dharwad",
      state: "Karnataka",
      lat: 15.4241,
      lng: 75.0419,
      priority: "CRITICAL",
      requiredBy: new Date(Date.now() + 6 * 3600000),
      contactName: "Rohan Deshmukh",
      contactPhone: "+91 98111 22001",
      notes: "Urgent trauma surgery support",
      status: "SOURCE_IDENTIFIED",
      radiusKm: 35,
      notifyLimit: 10,
      verifiedAt: new Date(Date.now() - 45 * 60000),
      isDemo: true,
    },
  });

  await client.requestStageLog.createMany({
    data: [
      { requestId: req1.id, stage: "SUBMITTED", note: "Emergency request submitted", actorName: "Rohan Deshmukh", createdAt: new Date(Date.now() - 60 * 60000) },
      { requestId: req1.id, stage: "VERIFICATION_PENDING", note: "Hospital contact queued for verification", actorName: "LifeLink System", createdAt: new Date(Date.now() - 55 * 60000) },
      { requestId: req1.id, stage: "VERIFIED", note: "Verified by coordinator", actorName: "Dr. Kavita Rao", createdAt: new Date(Date.now() - 45 * 60000) },
      { requestId: req1.id, stage: "SOURCE_IDENTIFIED", note: "Smart Emergency Donor Circle notified & backup blood banks matched", actorName: "LifeLink Matching Engine", createdAt: new Date(Date.now() - 25 * 60000) },
    ],
  });

  const req2 = await client.bloodRequest.create({
    data: {
      requestCode: "LL-REQ-884",
      requesterId: seekerUser.id,
      patientRef: "Patient ICU-12",
      bloodGroup: "B+",
      component: "Whole Blood",
      units: 1,
      hospitalName: "KIMS Hospital",
      hospitalAddress: "Vidyanagar, Hubballi",
      city: "Hubballi",
      district: "Dharwad",
      state: "Karnataka",
      lat: 15.3617,
      lng: 75.1282,
      priority: "HIGH",
      requiredBy: new Date(Date.now() - 24 * 3600000),
      contactName: "Rohan Deshmukh",
      contactPhone: "+91 98111 22001",
      status: "FULFILLED",
      verifiedAt: new Date(Date.now() - 48 * 3600000),
      isDemo: true,
    },
  });

  await client.requestStageLog.createMany({
    data: [
      { requestId: req2.id, stage: "SUBMITTED", note: "Request submitted", actorName: "Rohan Deshmukh", createdAt: new Date(Date.now() - 50 * 3600000) },
      { requestId: req2.id, stage: "VERIFIED", note: "Verified by KIMS Blood Bank", actorName: "KIMS Staff", createdAt: new Date(Date.now() - 48 * 3600000) },
      { requestId: req2.id, stage: "BLOOD_BANK_CONFIRMED", note: "Unit reserved after crossmatch", actorName: "KIMS Staff", createdAt: new Date(Date.now() - 36 * 3600000) },
      { requestId: req2.id, stage: "FULFILLED", note: "Fulfilment confirmed by hospital blood bank", actorName: "KIMS Staff", createdAt: new Date(Date.now() - 28 * 3600000) },
    ],
  });

  // Donor Circle Alerts for req1
  await client.donorCircleAlert.createMany({
    data: [
      { requestId: req1.id, donorId: createdDonors[0].profile.id, response: "AVAILABLE", distanceKm: 13.1, respondedAt: new Date(Date.now() - 15 * 60000), note: "Can reach in 35 mins" },
      { requestId: req1.id, donorId: createdDonors[1].profile.id, response: "PENDING", distanceKm: 5.4 },
      { requestId: req1.id, donorId: createdDonors[3].profile.id, response: "NEED_INFO", distanceKm: 75.2, respondedAt: new Date(Date.now() - 10 * 60000), note: "Please confirm blood bank counter gate" },
    ],
  });

  // 6. Donation Records & HemoHeroes Achievements
  for (const d of createdDonors) {
    if (d.count >= 1) {
      await client.donationRecord.create({
        data: {
          donorId: d.profile.id,
          donorName: d.profile.fullName,
          donorEmail: d.user.email,
          bloodGroup: d.profile.bloodGroup,
          city: d.profile.city,
          district: d.profile.district,
          bloodBankId: kimsBank.id,
          bloodBankName: kimsBank.name,
          component: "Whole Blood",
          units: 1,
          donationDate: (d.profile.lastDonationDate || new Date("2026-07-01")).toISOString().slice(0, 10),
          donatedAt: d.profile.lastDonationDate || new Date("2026-07-01"),
          verificationStatus: "VERIFIED",
          donationStatus: "COMPLETED",
          verifiedBy: "KIMS Blood Bank Staff",
          verifiedAt: new Date(),
          verifiedByStaff: true,
          certificateEnabled: false,
          isDemo: false,
        },
      });
      await client.achievement.create({
        data: {
          donorId: d.profile.id,
          badgeCode: "FIRST_TIME_HERO",
          title: "First-Time Hero",
          certificateCode: `CERT-${d.profile.donorCode}-FTH`,
        },
      });
    }
    if (d.count >= 3) {
      await client.achievement.create({
        data: {
          donorId: d.profile.id,
          badgeCode: "LIFE_SAVER",
          title: "Life Saver",
          certificateCode: `CERT-${d.profile.donorCode}-LS`,
        },
      });
    }
    if (d.count >= 5) {
      await client.achievement.create({
        data: {
          donorId: d.profile.id,
          badgeCode: "COMMUNITY_CHAMPION",
          title: "Community Champion",
          certificateCode: `CERT-${d.profile.donorCode}-CC`,
        },
      });
    }
  }

  // 7. Community Donation Camps
  const camp1 = await client.camp.create({
    data: {
      title: "KLE Tech Campus Annual Blood Drive",
      organizerName: "KLE Technological University NSS",
      organizerType: "COLLEGE",
      venue: "Main Auditorium, Vidyanagar",
      city: "Hubballi",
      district: "Dharwad",
      state: "Karnataka",
      lat: 15.3692,
      lng: 75.1216,
      startAt: new Date(Date.now() + 5 * 86400000),
      endAt: new Date(Date.now() + 5 * 86400000 + 6 * 3600000),
      description: "Voluntary blood donation camp supported by KIMS Blood Bank medical team.",
      verified: true,
      isDemo: true,
    },
  });

  await client.camp.create({
    data: {
      title: "Red Cross Community LifeCamp",
      organizerName: "Indian Red Cross District Chapter",
      organizerType: "NGO",
      venue: "Town Hall Grounds",
      city: "Bengaluru",
      district: "Bengaluru Urban",
      state: "Karnataka",
      lat: 12.9634,
      lng: 77.5855,
      startAt: new Date(Date.now() + 12 * 86400000),
      endAt: new Date(Date.now() + 12 * 86400000 + 7 * 3600000),
      description: "Open community blood drive with free haemoglobin screening by licensed doctors.",
      verified: true,
      isDemo: true,
    },
  });

  await client.campRegistration.create({
    data: {
      campId: camp1.id,
      userId: createdDonors[0].user.id,
      name: createdDonors[0].profile.fullName,
      phone: createdDonors[0].profile.phone,
      role: "VOLUNTEER",
    },
  });

  // 8. Notifications & Audit Logs
  await client.notification.createMany({
    data: [
      {
        userId: createdDonors[0].user.id,
        type: "EMERGENCY",
        title: "Emergency Circle Alert: O- PRBC needed",
        message: "SDM Medical Centre (Dharwad) needs 2 units of O- PRBC.",
      },
      {
        userId: seekerUser.id,
        type: "REQUEST_STATUS",
        title: "Donor responded Available",
        message: "A verified O- donor responded Available for request LL-REQ-901.",
      },
      {
        userId: bankUser1.id,
        type: "LOW_STOCK",
        title: "Low Stock Alert: O- & AB-",
        message: "O- Whole Blood (2 units) and AB- FFP (1 unit) are below threshold.",
      },
    ],
  });

  await ensureDonationHistoryRecords(client);

  await client.auditLog.create({
    data: {
      actorId: adminUser.id,
      actorEmail: adminUser.email,
      action: "SEED_INITIALIZED",
      targetType: "SYSTEM",
      details: "Initialized LifeLink database seed records.",
    },
  });
}

if (process.argv[1]?.endsWith("seed.ts")) {
  seedDatabase()
    .then(() => {
      console.log("Seeded LifeLink database.");
    })
    .finally(() => prisma.$disconnect());
}
