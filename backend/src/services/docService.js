// src/services/docService.js
const prisma = require("../config/prisma");
const permissionService = require("./permissionService");
const ApiError = require("../utils/apiError");

/**
 * Ambil pohon doc lengkap sebuah workspace (nested). Dipakai untuk render
 * sidebar tree di frontend.
 */
async function listTree(workspaceId, userId, { includeDeleted = false } = {}) {
  await permissionService.requireMembership(userId, workspaceId);

  const docs = await prisma.doc.findMany({
    where: {
      workspaceId,
      ...(includeDeleted ? {} : { deletedAt: null }),
    },
    orderBy: [{ position: "asc" }, { title: "asc" }],
    select: {
      id: true,
      title: true,
      parentId: true,
      position: true,
      deletedAt: true,
      updatedAt: true,
      createdBy: { select: { id: true, name: true, avatarUrl: true } },
    },
  });

  // Bangun struktur pohon
  const byId = Object.fromEntries(
    docs.map((d) => [d.id, { ...d, children: [] }]),
  );
  const roots = [];
  for (const doc of Object.values(byId)) {
    if (doc.parentId && byId[doc.parentId]) {
      byId[doc.parentId].children.push(doc);
    } else {
      roots.push(doc);
    }
  }
  return roots;
}

async function getById(docId, userId) {
  const doc = await prisma.doc.findUnique({
    where: { id: docId },
    include: {
      createdBy: { select: { id: true, name: true, avatarUrl: true } },
      workspace: { select: { id: true, name: true } },
    },
  });
  if (!doc || doc.deletedAt) throw ApiError.notFound("Doc not found");
  await permissionService.requireMembership(userId, doc.workspaceId);
  return doc;
}

async function create(workspaceId, userId, { title, content, parentId }) {
  await permissionService.requireMembership(userId, workspaceId);

  // Validasi parent masih di workspace yang sama
  if (parentId) {
    const parent = await prisma.doc.findUnique({ where: { id: parentId } });
    if (!parent || parent.workspaceId !== workspaceId) {
      throw ApiError.badRequest("Parent doc tidak valid");
    }
  }

  const maxPos = await prisma.doc.aggregate({
    where: { workspaceId, parentId: parentId || null },
    _max: { position: true },
  });

  return prisma.doc.create({
    data: {
      workspaceId,
      title: title || "Untitled",
      content: content || "",
      parentId: parentId || null,
      position: (maxPos._max.position ?? -1) + 1,
      createdById: userId,
    },
  });
}

async function update(docId, userId, data) {
  const doc = await prisma.doc.findUnique({ where: { id: docId } });
  if (!doc || doc.deletedAt) throw ApiError.notFound("Doc not found");
  await permissionService.requireMembership(userId, doc.workspaceId);

  const patch = {};
  if (data.title !== undefined) patch.title = data.title;
  if (data.content !== undefined) patch.content = data.content;

  // Pindah parent (drag-drop di sidebar). Cegah pindah ke descendant sendiri
  // (bikin cycle).
  if (data.parentId !== undefined && data.parentId !== doc.parentId) {
    if (data.parentId === docId) {
      throw ApiError.badRequest("Doc tidak bisa jadi parent dirinya sendiri");
    }
    if (data.parentId) {
      const parent = await prisma.doc.findUnique({
        where: { id: data.parentId },
      });
      if (!parent || parent.workspaceId !== doc.workspaceId) {
        throw ApiError.badRequest("Parent doc tidak valid");
      }
      if (await isDescendant(docId, data.parentId)) {
        throw ApiError.badRequest(
          "Tidak bisa memindahkan doc ke bawah descendant-nya sendiri",
        );
      }
    }
    patch.parentId = data.parentId || null;
  }

  if (data.position !== undefined) patch.position = data.position;

  return prisma.doc.update({ where: { id: docId }, data: patch });
}

/**
 * Cek apakah `candidateId` adalah descendant dari `rootId`.
 */
async function isDescendant(rootId, candidateId) {
  let currentId = candidateId;
  const visited = new Set();
  while (currentId) {
    if (visited.has(currentId)) return false; // safety: cycle yang sudah ada
    visited.add(currentId);
    if (currentId === rootId) return true;
    const parent = await prisma.doc.findUnique({
      where: { id: currentId },
      select: { parentId: true },
    });
    currentId = parent?.parentId || null;
  }
  return false;
}

/**
 * Soft delete: set deletedAt, dan semua descendant-nya juga ikut.
 */
async function remove(docId, userId) {
  const doc = await prisma.doc.findUnique({ where: { id: docId } });
  if (!doc || doc.deletedAt) throw ApiError.notFound("Doc not found");
  await permissionService.requireMembership(userId, doc.workspaceId);

  const descendantIds = await collectDescendantIds(docId);
  const now = new Date();
  await prisma.doc.updateMany({
    where: { id: { in: [docId, ...descendantIds] } },
    data: { deletedAt: now },
  });
}

async function restore(docId, userId) {
  const doc = await prisma.doc.findUnique({ where: { id: docId } });
  if (!doc || !doc.deletedAt)
    throw ApiError.notFound("Doc tidak ditemukan atau tidak terhapus");
  await permissionService.requireMembership(userId, doc.workspaceId);

  const descendantIds = await collectDescendantIds(docId, {
    includeDeleted: true,
  });
  await prisma.doc.updateMany({
    where: { id: { in: [docId, ...descendantIds] } },
    data: { deletedAt: null },
  });
  return prisma.doc.findUnique({ where: { id: docId } });
}

async function collectDescendantIds(rootId, { includeDeleted = false } = {}) {
  const all = await prisma.doc.findMany({
    where: { ...(includeDeleted ? {} : { deletedAt: null }) },
    select: { id: true, parentId: true },
  });
  const byParent = {};
  for (const d of all) {
    if (!d.parentId) continue;
    byParent[d.parentId] = byParent[d.parentId] || [];
    byParent[d.parentId].push(d.id);
  }
  const result = [];
  const stack = [rootId];
  while (stack.length) {
    const current = stack.pop();
    for (const childId of byParent[current] || []) {
      result.push(childId);
      stack.push(childId);
    }
  }
  return result;
}

/**
 * Full-text search sederhana pakai ILIKE. Cukup untuk skala satu workspace.
 * Kalau nanti perlu lebih cepat, ganti ke Postgres tsvector + GIN index.
 */
async function search(workspaceId, userId, query) {
  await permissionService.requireMembership(userId, workspaceId);
  const q = (query || "").trim();
  if (q.length < 2) return [];

  return prisma.doc.findMany({
    where: {
      workspaceId,
      deletedAt: null,
      OR: [
        { title: { contains: q, mode: "insensitive" } },
        { content: { contains: q, mode: "insensitive" } },
      ],
    },
    select: {
      id: true,
      title: true,
      updatedAt: true,
      createdBy: { select: { name: true } },
    },
    take: 20,
    orderBy: { updatedAt: "desc" },
  });
}

module.exports = {
  listTree,
  getById,
  create,
  update,
  remove,
  restore,
  search,
};
