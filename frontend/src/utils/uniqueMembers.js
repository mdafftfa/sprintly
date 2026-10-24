// src/utils/uniqueMembers.js

/**
 * Gabungkan hasil GET /workspaces/:id/members dari beberapa workspace menjadi
 * daftar orang UNIK (dedupe berdasarkan user.id), sambil menyimpan daftar
 * keanggotaan (workspace + peran) tiap orang.
 *
 * @param {Array<{workspaceId: string, workspaceName: string, workspace: object}>} results
 *   Hanya hasil yang berhasil dimuat. Bentuk `workspace` mengikuti respons
 *   endpoint: { owner, members: [{ status, role, user }] }.
 * @returns {{
 *   members: Array<{ user: object, memberships: Array<{workspaceId: string, workspaceName: string, role: string}> }>,
 *   membershipCount: number,
 *   uniqueCount: number,
 * }}
 */
export function uniqueMembers(results = []) {
  const byUser = new Map();
  let membershipCount = 0;

  for (const result of results) {
    const workspace = result?.workspace;
    if (!workspace) continue;

    // Owner dan member bisa saja orang yang sama (kalau data lama menyisakan
    // baris owner di daftar members), jadi hitung unik per workspace dulu.
    const seenInWorkspace = new Set();

    const addMembership = (user, role) => {
      if (!user?.id || seenInWorkspace.has(user.id)) return;
      seenInWorkspace.add(user.id);

      if (!byUser.has(user.id)) {
        byUser.set(user.id, { user, memberships: [] });
      }
      byUser.get(user.id).memberships.push({
        workspaceId: result.workspaceId,
        workspaceName: result.workspaceName,
        role: role || "member",
      });
    };

    addMembership(workspace.owner, "owner");
    for (const member of workspace.members || []) {
      if (member.status !== "accepted") continue;
      addMembership(member.user, member.role || "member");
    }

    membershipCount += seenInWorkspace.size;
  }

  const members = Array.from(byUser.values()).sort((a, b) =>
    (a.user.name || a.user.email || "").localeCompare(
      b.user.name || b.user.email || "",
      "id",
    ),
  );

  return {
    members,
    membershipCount,
    uniqueCount: members.length,
  };
}
