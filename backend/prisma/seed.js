// prisma/seed.js
const { PrismaClient } = require("@prisma/client");
const bcrypt = require("bcryptjs");

const prisma = new PrismaClient();

async function main() {
  console.log("Seeding database...");

  // Clean existing data (order matters due to FKs)
  await prisma.activityLog.deleteMany();
  await prisma.giteaLink.deleteMany();
  await prisma.comment.deleteMany();
  await prisma.cardAssignment.deleteMany();
  await prisma.cardLabel.deleteMany();
  await prisma.card.deleteMany();
  await prisma.list.deleteMany();
  await prisma.label.deleteMany();
  await prisma.board.deleteMany();
  await prisma.workspaceMember.deleteMany();
  await prisma.workspace.deleteMany();
  await prisma.user.deleteMany();

  // Create users
  const passwordHash = await bcrypt.hash("password123", 12);

  const alice = await prisma.user.create({
    data: {
      email: "alice@agsatu.net",
      name: "Alice Wijaya",
      passwordHash,
      giteaUsername: "alice",
    },
  });

  const bob = await prisma.user.create({
    data: {
      email: "bob@agsatu.net",
      name: "Bob Santoso",
      passwordHash,
      giteaUsername: "bob",
    },
  });

  const charlie = await prisma.user.create({
    data: {
      email: "charlie@agsatu.net",
      name: "Charlie Putra",
      passwordHash,
    },
  });

  // Create workspace
  const workspace = await prisma.workspace.create({
    data: {
      name: "AGSATU Development",
      description: "Tim development internal AGSATU",
      ownerId: alice.id,
      members: {
        create: [
          { userId: alice.id, role: "owner" },
          { userId: bob.id, role: "admin" },
          { userId: charlie.id, role: "member" },
        ],
      },
    },
  });

  // Create board
  const board = await prisma.board.create({
    data: {
      title: "Sprint 1 - Task Manager App",
      color: "#3b82f6",
      workspaceId: workspace.id,
    },
  });

  // Create labels
  const labelBug = await prisma.label.create({
    data: { name: "Bug", color: "#ef4444", boardId: board.id },
  });
  const labelFeature = await prisma.label.create({
    data: { name: "Feature", color: "#22c55e", boardId: board.id },
  });
  const labelUrgent = await prisma.label.create({
    data: { name: "Urgent", color: "#f59e0b", boardId: board.id },
  });
  const labelBackend = await prisma.label.create({
    data: { name: "Backend", color: "#8b5cf6", boardId: board.id },
  });

  // Create lists
  const listTodo = await prisma.list.create({
    data: { title: "To Do", boardId: board.id, position: 0 },
  });
  const listInProgress = await prisma.list.create({
    data: { title: "In Progress", boardId: board.id, position: 1 },
  });
  const listReview = await prisma.list.create({
    data: { title: "Review", boardId: board.id, position: 2 },
  });
  const listDone = await prisma.list.create({
    data: { title: "Done", boardId: board.id, position: 3 },
  });

  // Create cards
  const card1 = await prisma.card.create({
    data: {
      title: "Setup project monorepo",
      description: "Buat struktur folder backend dan frontend",
      listId: listDone.id,
      position: 0,
      priority: "high",
    },
  });

  const card2 = await prisma.card.create({
    data: {
      title: "Implementasi autentikasi JWT",
      description: "Register, login, dan middleware auth",
      listId: listDone.id,
      position: 1,
      priority: "high",
    },
  });

  const card3 = await prisma.card.create({
    data: {
      title: "CRUD Board dan List",
      description: "API untuk membuat board dan list/kolom",
      listId: listInProgress.id,
      position: 0,
      priority: "normal",
    },
  });

  const card4 = await prisma.card.create({
    data: {
      title: "Drag-and-drop card antar list",
      description: "Gunakan @dnd-kit untuk reorder card",
      listId: listTodo.id,
      position: 0,
      priority: "normal",
    },
  });

  const card5 = await prisma.card.create({
    data: {
      title: "Integrasi Gitea API",
      description: "Link card ke issue Gitea dan tampilkan status",
      listId: listTodo.id,
      position: 1,
      priority: "urgent",
    },
  });

  // Assign labels
  await prisma.cardLabel.createMany({
    data: [
      { cardId: card1.id, labelId: labelFeature.id },
      { cardId: card2.id, labelId: labelFeature.id },
      { cardId: card2.id, labelId: labelBackend.id },
      { cardId: card3.id, labelId: labelBackend.id },
      { cardId: card5.id, labelId: labelUrgent.id },
    ],
  });

  // Assign users
  await prisma.cardAssignment.createMany({
    data: [
      { cardId: card1.id, userId: alice.id },
      { cardId: card2.id, userId: alice.id },
      { cardId: card3.id, userId: bob.id },
      { cardId: card4.id, userId: charlie.id },
      { cardId: card5.id, userId: bob.id },
    ],
  });

  // Add comments
  await prisma.comment.createMany({
    data: [
      {
        cardId: card1.id,
        userId: alice.id,
        content: "Sudah selesai! Struktur monorepo sudah rapi.",
      },
      { cardId: card1.id, userId: bob.id, content: "Mantap, lanjut ke auth." },
      {
        cardId: card5.id,
        userId: bob.id,
        content: "Perlu cek dokumentasi Gitea API dulu.",
      },
    ],
  });

  // Activity log
  await prisma.activityLog.createMany({
    data: [
      { cardId: card1.id, userId: alice.id, action: "card_created" },
      { cardId: card2.id, userId: alice.id, action: "card_created" },
      { cardId: card3.id, userId: bob.id, action: "card_created" },
    ],
  });

  console.log("Seed completed!");
  console.log(
    "Users: alice@agsatu.net, bob@agsatu.net, charlie@agsatu.net (password: password123)",
  );
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
