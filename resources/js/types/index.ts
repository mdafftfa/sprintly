export type Role = 'owner' | 'admin' | 'member';
export type Priority = 'low' | 'normal' | 'high' | 'urgent';
export type InviteStatus = 'pending' | 'accepted';
export type TaskTab = 'comments' | 'gitea' | 'activity';

export interface User {
    id: string;
    name: string;
    email: string;
    avatarUrl?: string | null;
    giteaUsername?: string | null;
    role?: {
        name: string;
        label: string;
        permissions: string[];
    } | null;
    hasGiteaPat?: boolean;
    hasGiteaAccess?: boolean;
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
    giteaRepoOwner?: string | null;
    giteaRepoName?: string | null;
    giteaRepoUrl?: string | null;
    giteaRepoAvatarUrl?: string | null;
    members?: WorkspaceMember[];
    boards?: Board[];
    _count?: {
        members?: number;
        boards?: number;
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
}

export interface Comment {
    id: string;
    cardId: string;
    content: string;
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

export interface ActivityLog {
    id: string;
    action: string;
    metadata?: ActivityMetadata | null;
    createdAt: string;
    user?: User | null;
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
    status?: { id: string; title: string };
    labels?: CardLabel[];
    assignees?: CardAssignee[];
    comments?: Comment[];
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

export interface PendingInvite {
    id: string;
    role: Role;
    workspace: {
        name: string;
        description?: string | null;
        owner?: User | null;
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
