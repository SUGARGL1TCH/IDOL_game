-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "email" TEXT,
    "passwordHash" TEXT,
    "displayName" TEXT NOT NULL,
    "isGuest" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "Session" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "expiresAt" DATETIME NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Session_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "AnalyticsDaily" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "day" TEXT NOT NULL,
    "event" TEXT NOT NULL,
    "count" INTEGER NOT NULL DEFAULT 0
);

-- CreateTable
CREATE TABLE "World" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "inviteCode" TEXT NOT NULL,
    "isPublic" BOOLEAN NOT NULL DEFAULT false,
    "maxCompanies" INTEGER NOT NULL DEFAULT 4,
    "currentWeek" INTEGER NOT NULL DEFAULT 1,
    "season" INTEGER NOT NULL DEFAULT 1,
    "fogOfWar" BOOLEAN NOT NULL DEFAULT true,
    "lastTickAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdById" TEXT
);

-- CreateTable
CREATE TABLE "WorldMembership" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "worldId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "role" TEXT NOT NULL DEFAULT 'owner',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "WorldMembership_worldId_fkey" FOREIGN KEY ("worldId") REFERENCES "World" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "WorldMembership_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Company" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "worldId" TEXT NOT NULL,
    "ownerId" TEXT,
    "name" TEXT NOT NULL,
    "emblem" TEXT NOT NULL,
    "focus" TEXT NOT NULL,
    "genre" TEXT NOT NULL,
    "archetype" TEXT NOT NULL,
    "difficulty" TEXT NOT NULL DEFAULT 'NORMAL',
    "cash" INTEGER NOT NULL,
    "reputation" REAL NOT NULL DEFAULT 10,
    "week" INTEGER NOT NULL DEFAULT 1,
    "bankruptWeeks" INTEGER NOT NULL DEFAULT 0,
    "isAI" BOOLEAN NOT NULL DEFAULT false,
    "aiPersona" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Company_worldId_fkey" FOREIGN KEY ("worldId") REFERENCES "World" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Company_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Member" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "companyId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "vocal" INTEGER NOT NULL,
    "dance" INTEGER NOT NULL,
    "rap" INTEGER NOT NULL,
    "visual" INTEGER NOT NULL,
    "charisma" INTEGER NOT NULL,
    "stamina" INTEGER NOT NULL DEFAULT 100,
    "morale" INTEGER NOT NULL DEFAULT 72,
    "loyalty" INTEGER NOT NULL DEFAULT 50,
    "traits" TEXT NOT NULL DEFAULT '[]',
    "salary" INTEGER NOT NULL,
    "groupId" TEXT,
    "lastTrainedWeek" INTEGER NOT NULL DEFAULT 0,
    "talentKey" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Member_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Member_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES "Group" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Group" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "companyId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "chemistry" INTEGER NOT NULL DEFAULT 50,
    "hype" REAL NOT NULL DEFAULT 8,
    "fandom" REAL NOT NULL DEFAULT 3,
    "image" INTEGER NOT NULL DEFAULT 50,
    "subUnits" TEXT NOT NULL DEFAULT '[]',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Group_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Release" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "companyId" TEXT NOT NULL,
    "groupId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "genre" TEXT NOT NULL,
    "concept" TEXT NOT NULL,
    "quality" INTEGER NOT NULL,
    "budget" INTEGER NOT NULL,
    "releaseWeek" INTEGER NOT NULL,
    "streams" INTEGER NOT NULL DEFAULT 0,
    "revenue" INTEGER NOT NULL DEFAULT 0,
    "status" TEXT NOT NULL DEFAULT 'SCHEDULED',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Release_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Release_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES "Group" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "ScheduleEvent" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "companyId" TEXT NOT NULL,
    "groupId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "startWeek" INTEGER NOT NULL,
    "durationWeeks" INTEGER NOT NULL DEFAULT 1,
    "cost" INTEGER NOT NULL,
    "expectedReward" INTEGER NOT NULL,
    "staminaCost" INTEGER NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'BOOKED',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ScheduleEvent_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "ScheduleEvent_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES "Group" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "BrandDeal" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "companyId" TEXT NOT NULL,
    "groupId" TEXT NOT NULL,
    "brandName" TEXT NOT NULL,
    "value" INTEGER NOT NULL,
    "durationWeeks" INTEGER NOT NULL,
    "imageFit" INTEGER NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "startWeek" INTEGER NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "BrandDeal_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "BrandDeal_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES "Group" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "AwardShow" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "worldId" TEXT NOT NULL,
    "season" INTEGER NOT NULL,
    "week" INTEGER NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'NOMINATED',
    "categories" TEXT NOT NULL DEFAULT '[]',
    "winners" TEXT NOT NULL DEFAULT '[]',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "AwardShow_worldId_fkey" FOREIGN KEY ("worldId") REFERENCES "World" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "MarketTrend" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "worldId" TEXT NOT NULL,
    "week" INTEGER NOT NULL,
    "dominantGenre" TEXT NOT NULL,
    "dominantConcept" TEXT NOT NULL,
    "modifier" REAL NOT NULL,
    CONSTRAINT "MarketTrend_worldId_fkey" FOREIGN KEY ("worldId") REFERENCES "World" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "CompanyAction" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "companyId" TEXT NOT NULL,
    "groupId" TEXT NOT NULL,
    "week" INTEGER NOT NULL,
    "kind" TEXT NOT NULL,
    "count" INTEGER NOT NULL DEFAULT 1,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "EventLog" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "worldId" TEXT NOT NULL,
    "companyId" TEXT,
    "week" INTEGER NOT NULL,
    "kind" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "isPublic" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "EventLog_worldId_fkey" FOREIGN KEY ("worldId") REFERENCES "World" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "EventLog_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE INDEX "Session_userId_idx" ON "Session"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "AnalyticsDaily_day_event_key" ON "AnalyticsDaily"("day", "event");

-- CreateIndex
CREATE UNIQUE INDEX "World_inviteCode_key" ON "World"("inviteCode");

-- CreateIndex
CREATE UNIQUE INDEX "WorldMembership_worldId_userId_key" ON "WorldMembership"("worldId", "userId");

-- CreateIndex
CREATE INDEX "Company_worldId_idx" ON "Company"("worldId");

-- CreateIndex
CREATE UNIQUE INDEX "Company_worldId_name_key" ON "Company"("worldId", "name");

-- CreateIndex
CREATE INDEX "Member_companyId_idx" ON "Member"("companyId");

-- CreateIndex
CREATE INDEX "Member_groupId_idx" ON "Member"("groupId");

-- CreateIndex
CREATE UNIQUE INDEX "Member_companyId_talentKey_key" ON "Member"("companyId", "talentKey");

-- CreateIndex
CREATE INDEX "Group_companyId_idx" ON "Group"("companyId");

-- CreateIndex
CREATE UNIQUE INDEX "Group_companyId_name_key" ON "Group"("companyId", "name");

-- CreateIndex
CREATE INDEX "Release_companyId_idx" ON "Release"("companyId");

-- CreateIndex
CREATE INDEX "Release_groupId_idx" ON "Release"("groupId");

-- CreateIndex
CREATE INDEX "ScheduleEvent_companyId_idx" ON "ScheduleEvent"("companyId");

-- CreateIndex
CREATE INDEX "ScheduleEvent_groupId_idx" ON "ScheduleEvent"("groupId");

-- CreateIndex
CREATE INDEX "BrandDeal_companyId_idx" ON "BrandDeal"("companyId");

-- CreateIndex
CREATE INDEX "BrandDeal_groupId_idx" ON "BrandDeal"("groupId");

-- CreateIndex
CREATE INDEX "AwardShow_worldId_idx" ON "AwardShow"("worldId");

-- CreateIndex
CREATE UNIQUE INDEX "AwardShow_worldId_week_key" ON "AwardShow"("worldId", "week");

-- CreateIndex
CREATE INDEX "MarketTrend_worldId_idx" ON "MarketTrend"("worldId");

-- CreateIndex
CREATE UNIQUE INDEX "MarketTrend_worldId_week_key" ON "MarketTrend"("worldId", "week");

-- CreateIndex
CREATE INDEX "CompanyAction_companyId_idx" ON "CompanyAction"("companyId");

-- CreateIndex
CREATE UNIQUE INDEX "CompanyAction_companyId_groupId_week_kind_key" ON "CompanyAction"("companyId", "groupId", "week", "kind");

-- CreateIndex
CREATE INDEX "EventLog_worldId_createdAt_idx" ON "EventLog"("worldId", "createdAt");

-- CreateIndex
CREATE INDEX "EventLog_companyId_idx" ON "EventLog"("companyId");

