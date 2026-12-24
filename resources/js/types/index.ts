export type Role = 'owner' | 'admin' | 'member';
export type Priority = 'low' | 'normal' | 'high' | 'urgent';
export type InviteStatus = 'pending' | 'accepted';
export type TaskTab = 'comments' | 'activity' | 'assignees';

export interface User {
    id: string;
    name: string;
    email: string;
    avatarUrl?: string | null;
    giteaUsername?: string | null;
    bio?: string | null;
    location?: string | null;
    website?: string | null;
    followers?: number;
    following?: number;
    joinedAt?: string | null;
    role?: {
        name: string;
        label: string;
        permissions: string[];
    } | null;
    hasGiteaPat?: boolean;
    hasGiteaAccess?: boolean;
    isActive?: boolean;
    createdAt?: string;
}

export interface AuthResponse {
    user: User;
    token: string;
}

export interface WorkspaceMember {
    id: string;
    userId: string;
    role: Role;
    status: InviteStatus;
    user: User;
}

export interface Workspace {
    id: string;
    name: string;
    description?: string | null;
    ownerId: string;
    owner?: User | null;
    role?: Role;
    matchedBoardsOnly?: boolean;
    giteaRepoOwner?: string | null;
    giteaRepoName?: string | null;
    giteaDefaultBranch?: string | null;
    giteaRepoCreatedAt?: string | null;
    giteaRepoUrl?: string | null;
    giteaRepoAvatarUrl?: string | null;
    createdAt?: string | null;
    updatedAt?: string | null;
    members?: WorkspaceMember[];
    boards?: Board[];
    _count?: {
        members?: number;
        boards?: number;
        archivedBoards?: number;
        archivedCards?: number;
    };
}

export interface Label {
    id: string;
    boardId: string;
    name: string;
    color: string;
}

export interface CardLabel {
    cardId?: string;
    labelId: string;
    label?: Label;
}

export interface CardAssignee {
    cardId?: string;
    userId: string;
    user?: User;
}

export interface ChecklistItem {
    id: string;
    cardId: string;
    content: string;
    isDone: boolean;
    position?: number;
    refs?: ChecklistRef[];
}

export interface ChecklistRef {
    id: string;
    refKey: string;
    message?: string | null;
    url?: string | null;
    author?: string | null;
    branch?: string | null;
    createdAt?: string;
}

export interface Comment {
    id: string;
    cardId: string;
    content: string;
    createdAt: string;
    user?: User;
}

export interface CardAttachment {
    id: string;
    cardId: string;
    userId: string;
    fileName: string;
    mimeType?: string | null;
    fileSize: number;
    createdAt: string;
    user?: User;
}

export interface GiteaLink {
    id: string;
    cardId: string;
    giteaRepoOwner: string;
    giteaRepoName: string;
    giteaIssueId: number;
    giteaIssueTitle?: string | null;
    giteaIssueState: string;
}

export interface ActivityMetadata {
    repo?: string;
    issueId?: number;
    ref?: string;
    commits?: unknown[];
    issueState?: string;
    [key: string]: unknown;
}

export interface ActivityCard {
    id: string;
    title: string;
    boardId: string;
    boardTitle: string;
    workspaceId: string;
    workspaceName: string;
}

export interface ActivityLog {
    id: string;
    action: string;
    metadata?: ActivityMetadata | null;
    createdAt: string;
    user?: User | null;
    card?: ActivityCard | null;
}

export interface Card {
    id: string;
    statusId: string;
    title: string;
    description?: string | null;
    priority: Priority;
    dueDate?: string | null;
    isDone?: boolean;
    completedAt?: string | null;
    archivedAt?: string | null;
    position?: number;
    status?: { id: string; title: string; boardId?: string };
    source?: "manual" | "gitea" | string;
    creatorRole?: "owner" | "admin" | "member" | null;
    createdBy?: User | null;
    labels?: CardLabel[];
    assignees?: CardAssignee[];
    comments?: Comment[];
    attachments?: CardAttachment[];
    checklistItems?: ChecklistItem[];
    giteaLinks?: GiteaLink[];
    _count?: {
        comments?: number;
        giteaLinks?: number;
    };
}

export interface BoardStatus {
    id: string;
    boardId: string;
    title: string;
    position: number;
    cards: Card[];
}

export interface Board {
    id: string;
    workspaceId: string;
    title: string;
    color: string;
    archivedAt?: string | null;
    statuses: BoardStatus[];
    labels: Label[];
    _count?: {
        statuses?: number;
    };
}

export interface GiteaCommit {
    id: string;
    message: string;
    author: string;
}

export interface GiteaPushEvent {
    id: string;
    repoOwner: string;
    repoName: string;
    branch: string;
    pusherName?: string | null;
    createdAt: string;
    commits?: GiteaCommit[];
}

export interface GiteaRepo {
    fullName: string;
    private?: boolean;
    description?: string | null;
}

export interface GiteaIssue {
    number: number;
    title: string;
    state?: string;
}

export interface GiteaCommitItem {
    sha: string;
    shortSha: string;
    message: string;
    author?: string | null;
    date?: string | null;
    url?: string | null;
    branch?: string | null;
}

export interface CardApprovalVoter {
    userId: string;
    name?: string | null;
    avatarUrl?: string | null;
    vote?: "approve" | "reject" | null;
    note?: string | null;
}

export interface CardApproval {
    hasAssignees: boolean;
    total: number;
    approved: number;
    rejected: number;
    pending: number;
    allApproved: boolean;
    anyRejected: boolean;
    canVote: boolean;
    myVote?: "approve" | "reject" | null;
    voters: CardApprovalVoter[];
}

export interface ArchivedBoard {
    id: string;
    title: string;
    color: string;
    archivedAt?: string | null;
    _count?: { statuses?: number };
}

export interface ArchivedCard {
    id: string;
    title: string;
    archivedAt?: string | null;
    canDelete?: boolean;
    status?: {
        title?: string | null;
        board?: { id?: string | null; title?: string | null } | null;
    } | null;
}

export interface TimeEntry {
    id: string;
    cardId: string;
    userId: string;
    startedAt: string;
    endedAt?: string | null;
    duration?: number;
    note?: string | null;
    billable?: boolean;
    user?: Pick<User, 'id' | 'name' | 'avatarUrl'> | null;
}
