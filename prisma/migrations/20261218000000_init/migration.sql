-- CreateEnum
CREATE TYPE "Phase" AS ENUM ('LOBBY', 'REVEAL', 'DONE');

-- CreateTable
CREATE TABLE "Room" (
    "code" TEXT NOT NULL,
    "hostToken" TEXT NOT NULL,
    "namesPerPlayer" INTEGER NOT NULL DEFAULT 2,
    "phase" "Phase" NOT NULL DEFAULT 'LOBBY',
    "revealList" TEXT[],
    "revealIndex" INTEGER NOT NULL DEFAULT 0,
    "version" INTEGER NOT NULL DEFAULT 0,
    "hostSeenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Room_pkey" PRIMARY KEY ("code")
);

-- CreateTable
CREATE TABLE "Player" (
    "id" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "roomCode" TEXT NOT NULL,
    "nickname" TEXT NOT NULL,
    "names" TEXT[],
    "submitted" BOOLEAN NOT NULL DEFAULT false,
    "typing" BOOLEAN NOT NULL DEFAULT false,
    "seenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "joinedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Player_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Player_roomCode_idx" ON "Player"("roomCode");

-- AddForeignKey
ALTER TABLE "Player" ADD CONSTRAINT "Player_roomCode_fkey" FOREIGN KEY ("roomCode") REFERENCES "Room"("code") ON DELETE CASCADE ON UPDATE CASCADE;
